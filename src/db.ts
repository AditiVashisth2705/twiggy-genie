import pg from "pg";

// Database connection, shared by the whole app
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// Neon closes idle connections; log it instead of crashing the server
db.on("error", (err) => console.error("Database connection lost:", err.message));
