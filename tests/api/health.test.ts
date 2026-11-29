import "dotenv/config";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import request from "supertest";
import { expect, test } from "vitest";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";

test("unknown /api route returns canonical 404 error envelope", async () => {
  const stubDb = { execute: async () => ({ rows: [] }) } as unknown as Db;
  const app = createApp(stubDb);

  const res = await request(app).get("/api/does-not-exist");
  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe("NOT_FOUND");
  expect(typeof res.body.error.message).toBe("string");
});

test("GET /api/health returns 503 error envelope when database fails", async () => {
  const failingDb = {
    execute: async () => {
      throw new Error("connection refused");
    },
  } as unknown as Db;
  const app = createApp(failingDb);

  const res = await request(app).get("/api/health");
  expect(res.status).toBe(503);
  expect(res.body.error.code).toBe("INTERNAL");
  expect(res.body.error.message).toBe("Database unavailable.");
});

test.skipIf(!process.env.TEST_DATABASE_URL)(
  "GET /api/health executes SELECT 1 against real Postgres",
  async () => {
    const testDbUrl = process.env.TEST_DATABASE_URL!;
    const { pool, db } = createDb(testDbUrl);
    try {
      const migrationsFolder = path.resolve(
        import.meta.dirname,
        "../../server/db/migrations",
      );
      await migrate(db, { migrationsFolder });

      const app = createApp(db);
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok", database: "up" });
    } finally {
      await pool.end();
    }
  },
);
