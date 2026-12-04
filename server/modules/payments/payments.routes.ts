import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import express, { Router } from "express";
import { z } from "zod";
import type { Db } from "../../db/index.ts";
import { paymentSessions } from "../../db/schema.ts";
import { AppError } from "../../errors.ts";
import { readActor, readParamId } from "../../http.ts";
import { requireUser } from "../../middleware/auth.ts";
import { releaseExpiredReservations } from "../orders/orders.service.ts";
import {
  cancelUnpaidOrder,
  handlePaymentWebhook,
  startPaymentSession,
} from "./payments.service.ts";
import {
  FakeProvider,
  renderFakePayPage,
  type PaymentProvider,
} from "./provider.ts";

const simulateOutcomeSchema = z.object({
  outcome: z.enum(["succeeded", "failed", "delayed", "late_capture"]),
});

/**
 * Webhook router mounted BEFORE `express.json()` and `originCheck`
 * so HMAC verification inspects the untouched raw request body.
 */
export function createPaymentWebhookRouter(
  db: Db,
  provider: PaymentProvider,
): Router {
  const router = Router();

  router.post(
    "/api/webhooks/payment",
    express.raw({ type: "application/json" }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body)) {
        throw new AppError(
          400,
          "VALIDATION",
          "Expected raw JSON webhook body.",
        );
      }
      const signature = req.header("x-payment-signature");
      const result = await handlePaymentWebhook(db, provider, req.body, signature);
      res.status(200).json(result);
    },
  );

  return router;
}

/** Authenticated customer payment routes mounted under `/api`. */
export function createPaymentsRouter(
  db: Db,
  provider: PaymentProvider,
): Router {
  const router = Router();

  router.post("/orders/:id/payment-session", requireUser, async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const session = await startPaymentSession(db, provider, actor, orderId);
    res.status(200).json({ session });
  });

  router.post("/orders/:id/cancel", requireUser, async (req, res) => {
    const actor = readActor(req);
    const orderId = readParamId(req.params.id);
    const order = await cancelUnpaidOrder(db, provider, actor, orderId);
    res.status(200).json({ order });
  });

  return router;
}

/** Built-in FakeProvider hosted checkout pages at `/fake-pay/:sessionId`. */
export function createFakePayRouter(db: Db, provider: FakeProvider): Router {
  const router = Router();

  router.get("/fake-pay/:sessionId", async (req, res) => {
    const sessionId = readParamId(req.params.sessionId);
    const rows = await db
      .select()
      .from(paymentSessions)
      .where(eq(paymentSessions.providerSessionId, sessionId))
      .limit(1);

    const session = rows[0];
    if (!session) {
      throw new AppError(404, "NOT_FOUND", "Payment session not found.");
    }

    res.status(200).type("text/html; charset=utf-8").send(renderFakePayPage(session));
  });

  router.post("/fake-pay/:sessionId/simulate", async (req, res) => {
    const sessionId = readParamId(req.params.sessionId);
    const { outcome } = simulateOutcomeSchema.parse(req.body);

    const rows = await db
      .select()
      .from(paymentSessions)
      .where(eq(paymentSessions.providerSessionId, sessionId))
      .limit(1);

    const session = rows[0];
    if (!session) {
      throw new AppError(404, "NOT_FOUND", "Payment session not found.");
    }

    const eventType =
      outcome === "failed" ? "payment_failed" : "payment_succeeded";
    const eventPayload = {
      eventId: `evt_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
      type: eventType,
      orderId: session.orderId,
      sessionId: session.providerSessionId,
      amountCents: session.amountCents,
      currency: session.currency,
    };
    const rawBody = Buffer.from(JSON.stringify(eventPayload), "utf8");
    const signature = provider.signWebhook(rawBody);

    if (outcome === "delayed") {
      if (process.env.VERCEL === "1") {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await handlePaymentWebhook(db, provider, rawBody, signature);
      } else {
        const timer = setTimeout(() => {
          void handlePaymentWebhook(db, provider, rawBody, signature).catch(
            (err) => {
              console.error("Delayed fake webhook failed:", err);
            },
          );
        }, 3000);
        timer.unref();
      }
      res.status(200).json({
        ok: true,
        redirectUrl: `/#/confirmation/${session.orderId}`,
      });
      return;
    }

    if (outcome === "late_capture") {
      await releaseExpiredReservations(
        db,
        new Date(Date.now() + 31 * 60 * 1000),
      );
    }

    await handlePaymentWebhook(db, provider, rawBody, signature);

    const redirectUrl =
      outcome === "failed"
        ? `/#/payment/${session.orderId}`
        : `/#/confirmation/${session.orderId}`;
    res.status(200).json({ ok: true, redirectUrl });
  });

  return router;
}
