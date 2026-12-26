import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/db.ts";
import { previewOrder } from "../src/commerce.ts";

const user = { diet: "veg", allergens: [], lat: 18.52, lng: 73.85, budget: null };
const dish = {
  id: "d1", name: "Paneer", qty: 1, price: 200, prep_minutes: 20, veg_type: "veg", allergens: [],
  is_open: true, open_hours: "00:00-24:00", lat: 18.52, lng: 73.85,
};

// Fake database, so no real connection is needed
function useDish(extra: object) {
  (db as any).query = async (sql: string) => {
    if (sql.includes("FROM users")) return { rows: [user] };
    if (sql.includes("INSERT INTO confirmations")) return { rows: [{ id: "c1" }] };
    return { rows: [{ ...dish, ...extra }] };
  };
}

test("ETA is only the prep time at zero distance", async () => {
  useDish({});
  assert.equal((await previewOrder("u1", {})).etaMinutes, 20);
});

test("ETA adds travel time at 20 km/h", async () => {
  useDish({ lat: 18.52 + 0.09 }); // about 10 km north
  assert.equal((await previewOrder("u1", {})).etaMinutes, 51);
});
