import { readFileSync } from "node:fs";
import pg from "pg";

// 1. Connect to the database
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

// 2. Make two "notebooks" (tables)
await db.query(`
  CREATE TABLE IF NOT EXISTS restaurants (
    id text PRIMARY KEY, name text, city text, cuisine text, description text,
    lat float, lng float, rating float, open_hours text,
    is_open boolean, price_band int
  )`);
await db.query(`
  CREATE TABLE IF NOT EXISTS dishes (
    id text PRIMARY KEY, restaurant_id text REFERENCES restaurants(id),
    name text, veg_type text, jain_friendly boolean, spice_level int,
    allergens text[], price int, prep_minutes int, rating float
  )`);

// 3. Read a data file and copy all its rows into a table
async function load(table: string) {
  const rows = readFileSync(`data/${table}.json`, "utf8");
  await db.query(
    `INSERT INTO ${table}
     SELECT * FROM json_populate_recordset(NULL::${table}, $1)
     ON CONFLICT (id) DO NOTHING`, // running twice makes no duplicates
    [rows]
  );
  const count = await db.query(`SELECT count(*) FROM ${table}`);
  console.log(table, count.rows[0].count);
}

await load("restaurants"); // first, because dishes belong to restaurants
await load("dishes");
await db.end();
