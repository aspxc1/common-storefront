import "dotenv/config";
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { createApp } from "../../server/app.ts";
import { createDb, type Db } from "../../server/db/index.ts";
import { users } from "../../server/db/schema.ts";
import { hashPassword } from "../../server/modules/auth/password.ts";

function getCookiePair(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  assert.ok(setCookie, "Expected Set-Cookie header");
  const semicolonIndex = setCookie.indexOf(";");
  if (semicolonIndex === -1) {
    return setCookie;
  }
  return setCookie.slice(0, semicolonIndex);
}

const testDbUrl = process.env.TEST_DATABASE_URL;

if (!testDbUrl) {
  test("auth integration tests skipped without TEST_DATABASE_URL", (t) => {
    t.skip("TEST_DATABASE_URL is not configured");
  });
} else {
  const { pool, db } = createDb(testDbUrl);
  let baseUrl = "";
  let closeServer: () => Promise<void> = async () => {};

  before(async () => {
    const migrationsFolder = path.resolve(
      import.meta.dirname,
      "../../server/db/migrations",
    );
    await migrate(db, { migrationsFolder });

    const app = createApp(db as Db, { appUrl: "http://127.0.0.1:4173" });
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
    closeServer = () =>
      new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE TABLE sessions, users CASCADE`);
  });

  after(async () => {
    await closeServer();
    await pool.end();
  });

  test("register creates customer, sets HttpOnly cookie, and logout revokes session", async () => {
    const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Avery Morgan",
        email: "Avery@Example.Test",
        password: "password123",
        role: "admin",
      }),
    });

    assert.equal(registerRes.status, 201);
    const setCookieHeader = registerRes.headers.get("set-cookie") ?? "";
    assert.ok(setCookieHeader.includes("HttpOnly"));
    assert.ok(setCookieHeader.includes("SameSite=Lax"));

    const registerBody = (await registerRes.json()) as {
      user: { id: string; name: string; email: string; role: string };
    };
    assert.equal(registerBody.user.email, "avery@example.test");
    assert.equal(registerBody.user.role, "customer");

    const cookie = getCookiePair(registerRes);

    const meRes = await fetch(`${baseUrl}/api/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as {
      user: { id: string; email: string; role: string } | null;
    };
    assert.equal(meBody.user?.id, registerBody.user.id);
    assert.equal(meBody.user?.role, "customer");

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookie },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await fetch(`${baseUrl}/api/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(afterLogoutRes.status, 200);
    const afterLogoutBody = (await afterLogoutRes.json()) as { user: null };
    assert.equal(afterLogoutBody.user, null);
  });

  test("duplicate registration ignores email case and returns 409 CONFLICT", async () => {
    const firstRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alex",
        email: "Alex@Example.Test",
        password: "password123",
      }),
    });
    assert.equal(firstRes.status, 201);

    const secondRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alex Two",
        email: "alex@example.test",
        password: "password456",
      }),
    });
    assert.equal(secondRes.status, 409);
    const body = (await secondRes.json()) as { error: { code: string } };
    assert.equal(body.error.code, "CONFLICT");
  });

  test("login returns generic 401 on wrong email or password and 200 when valid", async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Sam",
        email: "sam@example.test",
        password: "correct-password",
      }),
    });

    const wrongEmailRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "nobody@example.test",
        password: "correct-password",
      }),
    });
    assert.equal(wrongEmailRes.status, 401);
    const wrongEmailBody = (await wrongEmailRes.json()) as {
      error: { code: string; message: string };
    };

    const wrongPassRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "sam@example.test",
        password: "wrong-password",
      }),
    });
    assert.equal(wrongPassRes.status, 401);
    const wrongPassBody = (await wrongPassRes.json()) as {
      error: { code: string; message: string };
    };

    assert.equal(wrongEmailBody.error.code, "UNAUTHENTICATED");
    assert.equal(wrongEmailBody.error.message, wrongPassBody.error.message);

    const okRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "SAM@example.test",
        password: "correct-password",
      }),
    });
    assert.equal(okRes.status, 200);
    const cookie = getCookiePair(okRes);

    const meRes = await fetch(`${baseUrl}/api/me`, {
      headers: { Cookie: cookie },
    });
    const meBody = (await meRes.json()) as { user: { email: string } | null };
    assert.equal(meBody.user?.email, "sam@example.test");
  });

  test("GET /api/admin/ping denies anonymous (401), denies customer (403), and allows admin (200)", async () => {
    const anonRes = await fetch(`${baseUrl}/api/admin/ping`);
    assert.equal(anonRes.status, 401);

    const customerRegister = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Customer",
        email: "customer@example.test",
        password: "password123",
      }),
    });
    const customerCookie = getCookiePair(customerRegister);

    const customerRes = await fetch(`${baseUrl}/api/admin/ping`, {
      headers: { Cookie: customerCookie },
    });
    assert.equal(customerRes.status, 403);

    const adminHash = await hashPassword("admin-secret-123");
    await db.insert(users).values({
      name: "Store Admin",
      email: "admin@example.test",
      passwordHash: adminHash,
      role: "admin",
    });

    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "admin@example.test",
        password: "admin-secret-123",
      }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = getCookiePair(adminLogin);

    const adminRes = await fetch(`${baseUrl}/api/admin/ping`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminRes.status, 200);
    const adminBody = (await adminRes.json()) as {
      ok: boolean;
      admin: { role: string };
    };
    assert.equal(adminBody.ok, true);
    assert.equal(adminBody.admin.role, "admin");
  });

  test("originCheck blocks cross-site POST (403) and allows matching APP_URL origin", async () => {
    const blockedRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    });
    assert.equal(blockedRes.status, 403);
    const blockedBody = (await blockedRes.json()) as {
      error: { code: string };
    };
    assert.equal(blockedBody.error.code, "FORBIDDEN");

    const allowedRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Origin: "http://127.0.0.1:4173" },
    });
    assert.equal(allowedRes.status, 200);
  });
}
