import type { Request } from "express";
import { AppError } from "./errors.ts";
import type { SessionUser } from "./modules/auth/session.ts";

/** Return the authenticated session user from `req.user` or throw 401 UNAUTHENTICATED. */
export function readActor(req: Request): SessionUser {
  if (!req.user) {
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  }
  return req.user;
}

/** Normalize an Express route parameter into a single string. */
export function readParamId(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  if (typeof value === "string") {
    return value;
  }
  return "";
}
