import { createHash, randomBytes } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { db } from "./db.ts";

export async function createTables() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text UNIQUE NOT NULL,
      password_hash text NOT NULL,
      diet text NOT NULL CHECK (diet IN ('veg','jain','eggetarian','nonveg')),
      allergens text[] NOT NULL DEFAULT '{}',
      city text NOT NULL,
      address text,
      lat float NOT NULL,
      lng float NOT NULL,
      budget int
    );
    CREATE TABLE IF NOT EXISTS tokens (
      token_hash text PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id),
      expires_at timestamptz NOT NULL
    )`);
}

// The database stores only the hash, never the real token
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createToken(userId: string) {
  const token = randomBytes(32).toString("hex");
  await db.query(
    "INSERT INTO tokens VALUES ($1, $2, now() + interval '30 days')",
    [hash(token), userId]
  );
  return token;
}

// Guard: finds the user from "Authorization: Bearer <token>"
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  const found = token
    ? await db.query(
        "SELECT user_id FROM tokens WHERE token_hash = $1 AND expires_at > now()",
        [hash(token)]
      )
    : null;
  if (!found?.rows[0]) return void res.status(401).json({ error: "Please log in" });
  res.locals.userId = found.rows[0].user_id;
  next();
}
