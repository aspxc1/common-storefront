import { sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import type { Db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { AppError } from "../../errors.js";
import { requireAdmin } from "../../middleware/auth.js";
import { hashPassword, verifyPassword } from "./password.js";
import {
  clearSessionCookie,
  createSession,
  deleteSessionByToken,
  readSessionCookie,
  setSessionCookie,
  type SessionUser,
} from "./session.js";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100).optional(),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(32, "Username must be at most 32 characters.")
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username can only contain letters, numbers, dots, underscores, and hyphens.",
    ),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
});

const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username.").max(255),
  password: z.string().min(1, "Enter your password.").max(128),
});

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }
  const directCode = (err as { code?: unknown }).code;
  if (directCode === "23505") {
    return true;
  }
  const cause = (err as { cause?: unknown }).cause;
  if (cause && typeof cause === "object") {
    return (cause as { code?: unknown }).code === "23505";
  }
  return false;
}

/** Authentication routes and admin-guard check endpoint. */
export function createAuthRouter(db: Db): Router {
  const router = Router();

  router.post("/auth/register", async (req, res) => {
    const input = registerSchema.parse(req.body);
    const normalizedUsername = input.username.toLowerCase();
    const displayName = input.name ?? normalizedUsername;

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.username}) = ${normalizedUsername}`)
      .limit(1);

    if (existing.length > 0) {
      throw new AppError(
        409,
        "CONFLICT",
        "That username is already taken.",
      );
    }

    const passwordHash = await hashPassword(input.password);

    let insertedUser: SessionUser | undefined;
    try {
      const rows = await db
        .insert(users)
        .values({
          name: displayName,
          username: normalizedUsername,
          passwordHash,
          role: "customer",
        })
        .returning({
          id: users.id,
          name: users.name,
          username: users.username,
        });

      const row = rows[0];
      if (row) {
        insertedUser = {
          id: row.id,
          name: row.name,
          username: row.username,
          role: "customer",
        };
      }
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new AppError(
          409,
          "CONFLICT",
          "That username is already taken.",
        );
      }
      throw err;
    }

    if (!insertedUser) {
      throw new AppError(500, "INTERNAL", "Could not create account.");
    }

    const session = await createSession(db, insertedUser.id);
    setSessionCookie(res, session.rawToken, session.expiresAt);
    res.status(201).json({ user: insertedUser });
  });

  router.post("/auth/login", async (req, res) => {
    const input = loginSchema.parse(req.body);
    const normalizedUsername = input.username.toLowerCase();

    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        passwordHash: users.passwordHash,
        role: users.role,
      })
      .from(users)
      .where(sql`lower(${users.username}) = ${normalizedUsername}`)
      .limit(1);

    const found = rows[0];
    if (!found) {
      throw new AppError(401, "UNAUTHENTICATED", "Invalid username or password.");
    }

    const passwordMatches = await verifyPassword(
      input.password,
      found.passwordHash,
    );
    if (!passwordMatches) {
      throw new AppError(401, "UNAUTHENTICATED", "Invalid username or password.");
    }

    const role: "customer" | "admin" =
      found.role === "admin" ? "admin" : "customer";
    const user: SessionUser = {
      id: found.id,
      name: found.name,
      username: found.username,
      role,
    };

    const session = await createSession(db, user.id);
    setSessionCookie(res, session.rawToken, session.expiresAt);
    res.status(200).json({ user });
  });

  router.post("/auth/logout", async (req, res) => {
    const rawToken = readSessionCookie(req.headers.cookie);
    if (rawToken) {
      await deleteSessionByToken(db, rawToken);
    }
    clearSessionCookie(res);
    res.status(200).json({ ok: true });
  });

  router.get("/me", (req, res) => {
    res.status(200).json({ user: req.user });
  });

  router.get("/admin/ping", requireAdmin, (req, res) => {
    res.status(200).json({ ok: true, admin: req.user });
  });

  return router;
}
