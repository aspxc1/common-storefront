import "dotenv/config";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Express } from "express";
import path from "node:path";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";
import { users } from "../../server/db/schema.ts";
import { hashPassword } from "../../server/modules/auth/password.ts";

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDbUrl)("auth and sessions API", () => {
  let pool: ReturnType<typeof createDb>["pool"];
  let db: Db;
  let app: Express;

  beforeAll(async () => {
    const conn = createDb(testDbUrl!);
    pool = conn.pool;
    db = conn.db;

    const migrationsFolder = path.resolve(
      import.meta.dirname,
      "../../server/db/migrations",
    );
    await migrate(db, { migrationsFolder });
    app = createApp(db, { appUrl: "http://127.0.0.1:4173" });
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE TABLE sessions, users CASCADE`);
  });

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
  });

  test("register creates customer, sets HttpOnly cookie, and logout revokes session", async () => {
    const agent = request.agent(app);

    const registerRes = await agent.post("/api/auth/register").send({
      name: "Avery Morgan",
      username: "Avery.Morgan",
      password: "password123",
      role: "admin",
    });

    expect(registerRes.status).toBe(201);
    const rawSetCookie = registerRes.headers["set-cookie"];
    const setCookieHeader = Array.isArray(rawSetCookie)
      ? rawSetCookie.join("; ")
      : (rawSetCookie ?? "");
    expect(setCookieHeader).toContain("HttpOnly");
    expect(setCookieHeader).toContain("SameSite=Lax");
    expect(registerRes.body.user.username).toBe("avery.morgan");
    expect(registerRes.body.user.role).toBe("customer");

    const meRes = await agent.get("/api/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.id).toBe(registerRes.body.user.id);
    expect(meRes.body.user.role).toBe("customer");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    const afterLogoutRes = await agent.get("/api/me");
    expect(afterLogoutRes.status).toBe(200);
    expect(afterLogoutRes.body.user).toBeNull();
  });

  test("duplicate registration ignores username case and returns 409 CONFLICT", async () => {
    const firstRes = await request(app).post("/api/auth/register").send({
      name: "Alex",
      username: "Alex_1",
      password: "password123",
    });
    expect(firstRes.status).toBe(201);

    const secondRes = await request(app).post("/api/auth/register").send({
      name: "Alex Two",
      username: "alex_1",
      password: "password456",
    });
    expect(secondRes.status).toBe(409);
    expect(secondRes.body.error.code).toBe("CONFLICT");
  });

  test("register rejects invalid username length or characters with 400 VALIDATION", async () => {
    const tooShort = await request(app).post("/api/auth/register").send({
      name: "Short",
      username: "ab",
      password: "password123",
    });
    expect(tooShort.status).toBe(400);
    expect(tooShort.body.error.code).toBe("VALIDATION");

    const badChars = await request(app).post("/api/auth/register").send({
      name: "Spaces",
      username: "bad user!",
      password: "password123",
    });
    expect(badChars.status).toBe(400);
    expect(badChars.body.error.code).toBe("VALIDATION");
  });

  test("login returns generic 401 on wrong username or password and 200 when valid", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Sam",
      username: "sam",
      password: "correct-password",
    });

    const wrongUsernameRes = await request(app).post("/api/auth/login").send({
      username: "nobody",
      password: "correct-password",
    });
    expect(wrongUsernameRes.status).toBe(401);

    const wrongPassRes = await request(app).post("/api/auth/login").send({
      username: "sam",
      password: "wrong-password",
    });
    expect(wrongPassRes.status).toBe(401);

    expect(wrongUsernameRes.body.error.code).toBe("UNAUTHENTICATED");
    expect(wrongUsernameRes.body.error.message).toBe(
      wrongPassRes.body.error.message,
    );

    const agent = request.agent(app);
    const okRes = await agent.post("/api/auth/login").send({
      username: "SAM",
      password: "correct-password",
    });
    expect(okRes.status).toBe(200);

    const meRes = await agent.get("/api/me");
    expect(meRes.body.user.username).toBe("sam");
  });

  test("GET /api/admin/ping denies anonymous (401), denies customer (403), and allows admin (200)", async () => {
    const anonRes = await request(app).get("/api/admin/ping");
    expect(anonRes.status).toBe(401);

    const customerAgent = request.agent(app);
    await customerAgent.post("/api/auth/register").send({
      name: "Customer",
      username: "customer",
      password: "password123",
    });
    const customerRes = await customerAgent.get("/api/admin/ping");
    expect(customerRes.status).toBe(403);

    const adminHash = await hashPassword("admin-secret-123");
    await db.insert(users).values({
      name: "Store Admin",
      username: "admin",
      passwordHash: adminHash,
      role: "admin",
    });

    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post("/api/auth/login").send({
      username: "admin",
      password: "admin-secret-123",
    });
    expect(adminLogin.status).toBe(200);

    const adminRes = await adminAgent.get("/api/admin/ping");
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.ok).toBe(true);
    expect(adminRes.body.admin.role).toBe("admin");
  });

  test("originCheck blocks cross-site POST (403) and allows matching APP_URL origin", async () => {
    const blockedRes = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "https://evil.example");
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe("FORBIDDEN");

    const allowedRes = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "http://127.0.0.1:4173");
    expect(allowedRes.status).toBe(200);
  });
});
