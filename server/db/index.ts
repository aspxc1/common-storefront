import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";

/** Create a PostgreSQL connection pool and Drizzle ORM client. */
export function createDb(connectionString: string) {
  const pool = new Pool({
    connectionString,
    max: process.env.VERCEL ? 5 : 10,
  });
  const db = drizzle(pool, { schema });
  return { pool, db };
}

export type Db = ReturnType<typeof createDb>["db"];
