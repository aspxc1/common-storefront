import type { NextFunction, Request, Response } from "express";
import type { Db } from "../db/index.js";
import { AppError } from "../errors.js";
import {
  clearSessionCookie,
  findSessionUser,
  readSessionCookie,
  setSessionCookie,
  type SessionUser,
} from "../modules/auth/session.js";

declare global {
  namespace Express {
    interface Request {
      user: SessionUser | null;
    }
  }
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Load the signed-in user (if any) from the session cookie on every request. */
export function attachSession(db: Db) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    req.user = null;

    const rawToken = readSessionCookie(req.headers.cookie);
    if (!rawToken) {
      next();
      return;
    }

    const active = await findSessionUser(db, rawToken);
    if (!active) {
      clearSessionCookie(res);
      next();
      return;
    }

    req.user = active.user;
    if (active.refreshed) {
      setSessionCookie(res, rawToken, active.expiresAt);
    }
    next();
  };
}

/** Reject unauthenticated requests with 401 UNAUTHENTICATED. */
export function requireUser(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new AppError(401, "UNAUTHENTICATED", "Please sign in to continue."));
    return;
  }
  next();
}

/** Reject unauthenticated (401) or non-admin (403) requests. */
export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new AppError(401, "UNAUTHENTICATED", "Please sign in to continue."));
    return;
  }
  if (req.user.role !== "admin") {
    next(new AppError(403, "FORBIDDEN", "Administrator access is required."));
    return;
  }
  next();
}

/** Block cross-site mutating requests whose Origin header does not match APP_URL. */
export function originCheck(allowedOrigin: string) {
  const expectedOrigin = new URL(allowedOrigin).origin;

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    if (req.path === "/api/webhooks/payment") {
      next();
      return;
    }

    const requestOrigin = req.headers.origin;
    if (requestOrigin && requestOrigin !== expectedOrigin) {
      next(new AppError(403, "FORBIDDEN", "Cross-site request blocked."));
      return;
    }

    next();
  };
}
