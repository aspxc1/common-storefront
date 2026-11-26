import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "PRICE_CHANGED"
  | "OUT_OF_STOCK"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL";

/** Application error carrying an HTTP status, canonical error code, and optional field errors. */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>,
) {
  res.status(status).json({
    error: {
      code,
      message,
      ...(fieldErrors && Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
    },
  });
}

/** Express error-handling middleware emitting the canonical error envelope. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message, err.fieldErrors);
  }

  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_root";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return sendError(res, 400, "VALIDATION", "Please check the highlighted fields.", fieldErrors);
  }

  if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400) {
    return sendError(res, 400, "VALIDATION", "Invalid JSON request body.");
  }

  console.error("Unhandled API error:", err);
  return sendError(res, 500, "INTERNAL", "An unexpected error occurred.");
}
