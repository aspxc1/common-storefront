import { sql } from "drizzle-orm";
import express from "express";
import type { Db } from "./db/index.ts";
import { AppError, errorHandler } from "./errors.ts";
import { createCatalogueRouter } from "./modules/catalogue/catalogue.routes.ts";

/** Build the Express 5 application without binding a port so tests can manage lifecycle. */
export function createApp(db: Db) {
  const app = express();

  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const ms = Date.now() - start;
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
    });
    next();
  });

  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    try {
      await db.execute(sql`SELECT 1`);
      res.status(200).json({ status: "ok", database: "up" });
    } catch (err) {
      console.error("Health check failed:", err);
      res.status(503).json({
        error: {
          code: "INTERNAL",
          message: "Database unavailable.",
        },
      });
    }
  });

  app.use("/api", createCatalogueRouter(db));

  app.all("/api/{*splat}", (_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "API endpoint not found."));
  });

  app.use(errorHandler);
  return app;
}
