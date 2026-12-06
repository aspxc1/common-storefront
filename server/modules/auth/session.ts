import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import type { Response } from "express";
import type { Db } from "../../db/index.js";
import { sessions, users } from "../../db/schema.js";

export const SESSION_COOKIE_NAME = "common_session";
export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_REFRESH_WINDOW_MS = 15 * 24 * 60 * 60 * 1000;

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  role: "customer" | "admin";
}

export interface ActiveSession {
  user: SessionUser;
  sessionId: string;
  expiresAt: Date;
  refreshed: boolean;
}

/** Hash a raw cookie token with SHA-256 so raw secrets are never stored in Postgres. */
export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

/** Read the session token from an incoming HTTP Cookie header. */
export function readSessionCookie(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) {
    return null;
  }

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const equalsIndex = pair.indexOf("=");
    if (equalsIndex === -1) {
      continue;
    }

    const name = pair.slice(0, equalsIndex).trim();
    if (name !== SESSION_COOKIE_NAME) {
      continue;
    }

    const rawValue = pair.slice(equalsIndex + 1).trim();
    if (!rawValue) {
      return null;
    }
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }

  return null;
}

/** Attach the HttpOnly session cookie to an HTTP response. */
export function setSessionCookie(
  res: Response,
  rawToken: string,
  expiresAt: Date,
): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/** Remove the session cookie from the browser. */
export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

/** Create a new 30-day database session and return the raw cookie token once. */
export async function createSession(
  db: Db,
  userId: string,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

/** Look up an active session by its raw cookie token, extending expiry if needed. */
export async function findSessionUser(
  db: Db,
  rawToken: string,
): Promise<ActiveSession | null> {
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      name: users.name,
      username: users.username,
      role: users.role,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return null;
  }

  let expiresAt = row.expiresAt;
  let refreshed = false;
  const remainingMs = row.expiresAt.getTime() - now.getTime();
  if (remainingMs < SESSION_REFRESH_WINDOW_MS) {
    expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);
    await db
      .update(sessions)
      .set({ expiresAt })
      .where(eq(sessions.id, row.sessionId));
    refreshed = true;
  }

  const role: "customer" | "admin" =
    row.role === "admin" ? "admin" : "customer";

  return {
    user: {
      id: row.userId,
      name: row.name,
      username: row.username,
      role,
    },
    sessionId: row.sessionId,
    expiresAt,
    refreshed,
  };
}

/** Delete a single session (used on sign-out). */
export async function deleteSessionByToken(
  db: Db,
  rawToken: string,
): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

/** Delete every session belonging to a user (used on password change). */
export async function deleteAllUserSessions(
  db: Db,
  userId: string,
): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}
