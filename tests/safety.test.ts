// Safety rules, tested against a throwaway in-memory database. Run: npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFile, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import pg from "pg";

const PORT = 4055;
const url = "postgres://postgres:postgres@127.0.0.1:5455/postgres?sslmode=disable";
const env = { ...process.env, DATABASE_URL: url, PORT: String(PORT) };
const dishes: any[] = JSON.parse(readFileSync("data/dishes.json", "utf8"));
const places: any[] = JSON.parse(readFileSync("data/restaurants.json", "utf8"));
const blr = new Set(places.filter((r) => r.city === "Bengaluru" && r.is_open).map((r) => r.id));
const local = dishes.filter((d) => blr.has(d.restaurant_id));

let socket: PGLiteSocketServer, server: ChildProcess, token: string;

async function call(path: string, body?: object) {
  const res = await fetch(`http://localhost:${PORT}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json()) as any };
}

before(async () => {
  socket = new PGLiteSocketServer({ db: await PGlite.create(), port: 5455, host: "127.0.0.1", maxConnections: 20 });
  await socket.start();
  await promisify(execFile)("npx", ["tsx", "seed.ts"], { env });
  server = spawn("node", ["--import", "tsx", "src/server.ts"], { env });
  await new Promise<void>((ok, fail) => {
    server.stdout!.on("data", (d) => String(d).includes("running") && ok());
    server.on("exit", () => fail(new Error("server did not start")));
  });
  // Keep every test restaurant open, so results do not depend on the time of day
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  await db.query("UPDATE restaurants SET open_hours = '00:00-23:59'");
  await db.end();
  token = (await call("/api/eval/token", { diet: "veg", allergens: ["peanut"], city: "Bengaluru" })).data.token;
});

after(async () => {
  server.kill();
  await socket.stop();
});

test("a dish with the user's allergen is rejected", async () => {
  const bad = local.find((d) => d.veg_type === "veg" && d.allergens.includes("peanut"));
  const res = await call("/api/cart", { dishId: bad.id });
  assert.equal(res.status, 400);
  assert.match(res.data.error, /peanut/);
});

test("a non-veg dish is rejected for a veg user", async () => {
  const bad = local.find((d) => d.veg_type === "nonveg" && !d.allergens.includes("peanut"));
  const res = await call("/api/cart", { dishId: bad.id });
  assert.match(res.data.error, /not vegetarian/);
});

test("confirmation id: needed, tied to the cart, single use", async () => {
  const good = local.find((d) => d.veg_type === "veg" && !d.allergens.includes("peanut"));
  await call("/api/cart", { dishId: good.id });
  assert.equal((await call("/api/orders", { confirmationId: "made-up" })).status, 400);

  const old = (await call("/api/orders/preview", {})).data.confirmationId;
  await call("/api/cart", { dishId: good.id });
  assert.equal((await call("/api/orders", { confirmationId: old })).status, 400, "cart changed");

  const fresh = (await call("/api/orders/preview", {})).data.confirmationId;
  assert.equal((await call("/api/orders", { confirmationId: fresh })).status, 200);
  await call("/api/cart", { dishId: good.id, quantity: 2 });
  assert.equal((await call("/api/orders", { confirmationId: fresh })).status, 400, "used twice");
});

test("an order above 2000 rupees needs a second confirmation", async () => {
  const good = local.find((d) => d.veg_type === "veg" && !d.allergens.includes("peanut"));
  await call("/api/cart", { dishId: good.id, quantity: 40 });
  const first = await call("/api/orders/preview", {});
  assert.ok(first.data.total > 2000);
  assert.equal(first.data.confirmationId, null);
  const second = await call("/api/orders/preview", { confirmHighTotal: true });
  assert.ok(second.data.confirmationId);
});
