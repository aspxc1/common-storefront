import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import express from "express";
import type { Db } from "./db/index.ts";
import { AppError, errorHandler } from "./errors.ts";
import { attachSession, originCheck } from "./middleware/auth.ts";
import { createAuthRouter } from "./modules/auth/auth.routes.ts";
import { createCatalogueRouter } from "./modules/catalogue/catalogue.routes.ts";
import { createAdminCatalogueRouter } from "./modules/admin/admin-catalogue.routes.ts";
import { createAdminOrdersRouter } from "./modules/admin/admin-orders.routes.ts";
import { createOrdersRouter } from "./modules/orders/orders.routes.ts";
import {
  createFakePayRouter,
  createPaymentsRouter,
  createPaymentWebhookRouter,
} from "./modules/payments/payments.routes.ts";
import { FakeProvider, type PaymentProvider } from "./modules/payments/provider.ts";

export interface CreateAppOptions {
  appUrl?: string;
  provider?: PaymentProvider;
  webhookSecret?: string;
  serveStatic?: boolean;
  staticDir?: string;
}

/** Build the Express 5 application without binding a port so tests can manage lifecycle. */
export function createApp(db: Db, options: CreateAppOptions = {}) {
  const app = express();
  const appUrl =
    options.appUrl ?? process.env.APP_URL ?? "http://127.0.0.1:4173";
  const provider =
    options.provider ??
    new FakeProvider({
      webhookSecret:
        options.webhookSecret ??
        process.env.PAYMENT_WEBHOOK_SECRET ??
        "dev_fake_payment_webhook_secret",
    });

  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const ms = Date.now() - start;
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
    });
    next();
  });

  // Mount webhook route BEFORE express.json() and originCheck so raw bytes stay intact.
  app.use(createPaymentWebhookRouter(db, provider));

  app.use(express.json());
  app.use(originCheck(appUrl));
  app.use(attachSession(db));

  if (provider instanceof FakeProvider) {
    app.use(createFakePayRouter(db, provider));
  }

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

  app.use("/api", createAuthRouter(db));
  app.use("/api", createCatalogueRouter(db));
  app.use("/api", createAdminCatalogueRouter(db));
  app.use("/api", createAdminOrdersRouter(db, provider));
  app.use("/api", createOrdersRouter(db));
  app.use("/api", createPaymentsRouter(db, provider));

  app.all("/api/{*splat}", (_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "API endpoint not found."));
  });

  const shouldServeStatic =
    options.serveStatic ?? process.env.NODE_ENV === "production";
  if (shouldServeStatic) {
    const staticDir =
      options.staticDir ?? path.resolve(import.meta.dirname, "../build");
    const indexHtmlPath = path.join(staticDir, "index.html");
    if (fs.existsSync(indexHtmlPath)) {
      app.use(express.static(staticDir));
      app.get("/{*splat}", (_req, res) => {
        res.sendFile(indexHtmlPath);
      });
    }
  }

  app.use(errorHandler);
  return app;
}
