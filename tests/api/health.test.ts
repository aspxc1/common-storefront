import "dotenv/config";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, test } from "node:test";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";

async function startTestServer(db: Db) {
  const app = createApp(db);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test("unknown /api route returns canonical 404 error envelope", async (t) => {
  const stubDb = { execute: async () => ({ rows: [] }) } as unknown as Db;
  const server = await startTestServer(stubDb);
  t.after(server.close);

  const res = await fetch(`${server.baseUrl}/api/does-not-exist`);
  assert.equal(res.status, 404);
  const body = (await res.json()) as { error: { code: string; message: string } };
  assert.equal(body.error.code, "NOT_FOUND");
  assert.equal(typeof body.error.message, "string");
});

test("GET /api/health returns 503 error envelope when database fails", async (t) => {
  const failingDb = {
    execute: async () => {
      throw new Error("connection refused");
    },
  } as unknown as Db;
  const server = await startTestServer(failingDb);
  t.after(server.close);

  const res = await fetch(`${server.baseUrl}/api/health`);
  assert.equal(res.status, 503);
  const body = (await res.json()) as { error: { code: string; message: string } };
  assert.equal(body.error.code, "INTERNAL");
  assert.equal(body.error.message, "Database unavailable.");
});

test("GET /api/health executes SELECT 1 against real Postgres", async (t) => {
  const testDbUrl = process.env.TEST_DATABASE_URL;
  if (!testDbUrl) {
    t.skip("TEST_DATABASE_URL is not configured");
    return;
  }

  const { pool, db } = createDb(testDbUrl);
  after(async () => {
    await pool.end();
  });

  const migrationsFolder = path.resolve(import.meta.dirname, "../../server/db/migrations");
  await migrate(db, { migrationsFolder });

  const server = await startTestServer(db);
  t.after(server.close);

  const res = await fetch(`${server.baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string; database: string };
  assert.deepEqual(body, { status: "ok", database: "up" });
});
