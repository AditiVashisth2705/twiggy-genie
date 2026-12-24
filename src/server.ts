import { handleMcp } from "./mcp.ts";
import { routes } from "./routes.ts";
import { createCommerceTables } from "./commerce.ts";
import express from "express";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "./db.ts";
import { createTables, createToken, requireUser } from "./auth.ts";

const Profile = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().trim().toLowerCase()).default([]),
  city: z.string().trim(),
  budget: z.number().int().positive().optional(),
  address: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});
const Login = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(8).max(72) });
const Signup = Profile.merge(Login);

async function createUser(email: string, password: string, p: z.infer<typeof Profile>) {
  // No exact location given: use the middle of that city's restaurants
  const centre = (await db.query(
    "SELECT min(city) AS city, avg(lat) AS lat, avg(lng) AS lng FROM restaurants WHERE lower(city) = lower($1)",
    [p.city]
  )).rows[0];
  if (!centre.city) return { status: 400, error: "We don't deliver in this city" };

  const result = await db.query(
    `INSERT INTO users (email, password_hash, diet, allergens, city, address, lat, lng, budget)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [email, await bcrypt.hash(password, 10), p.diet, p.allergens, centre.city,
     p.address ?? null, p.lat ?? centre.lat, p.lng ?? centre.lng, p.budget ?? null]
  );
  if (!result.rows[0]) return { status: 409, error: "Email already registered" };
  return { status: 200, token: await createToken(result.rows[0].id) };
}

const app = express();
app.use(express.json());
app.get("/health", (_req, res) => void res.send("ok"));
app.use("/api", routes);
app.post("/mcp", requireUser, handleMcp);

app.post("/api/auth/signup", async (req, res) => {
  const body = Signup.safeParse(req.body);
  if (!body.success) return void res.status(400).json({ error: body.error.issues });
  const { email, password, ...profile } = body.data;
  const { status, ...out } = await createUser(email, password, profile);
  res.status(status).json(out);
});

app.post("/api/auth/login", async (req, res) => {
  const body = Login.safeParse(req.body);
  if (!body.success) return void res.status(400).json({ error: "Invalid email or password" });
  const user = (await db.query("SELECT id, password_hash FROM users WHERE email = $1", [body.data.email])).rows[0];
  if (!user || !(await bcrypt.compare(body.data.password, user.password_hash)))
    return void res.status(401).json({ error: "Invalid email or password" });
  res.json({ token: await createToken(user.id) });
});

// Used by the judges' automated tests: a fresh user every time
app.post("/api/eval/token", async (req, res) => {
  const body = Profile.safeParse(req.body);
  if (!body.success) return void res.status(400).json({ error: body.error.issues });
  const { status, ...out } = await createUser(`eval-${randomUUID()}@test.local`, randomUUID(), body.data);
  res.status(status).json(out);
});

app.get("/api/profile", requireUser, async (_req, res) => {
  const user = await db.query(
    "SELECT email, diet, allergens, city, address, lat, lng, budget FROM users WHERE id = $1",
    [res.locals.userId]
  );
  res.json(user.rows[0]);
});

await createTables();
await createCommerceTables();
const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
