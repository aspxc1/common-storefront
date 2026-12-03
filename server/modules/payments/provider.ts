import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { AppError } from "../../errors.ts";

export type PaymentWebhookEventType = "payment_succeeded" | "payment_failed";

export interface PaymentWebhookEvent {
  eventId: string;
  type: PaymentWebhookEventType;
  orderId: string;
  sessionId: string;
  amountCents: number;
  currency: string;
}

export const paymentWebhookEventSchema = z.object({
  eventId: z.string().trim().min(1).max(160),
  type: z.enum(["payment_succeeded", "payment_failed"]),
  orderId: z.string().trim().min(1).max(120),
  sessionId: z.string().trim().min(1).max(160),
  amountCents: z.number().int().min(0),
  currency: z.string().trim().toUpperCase().min(3).max(8),
});

export interface PaymentSessionCreateInput {
  orderId: string;
  amountCents: number;
  currency: string;
}

export interface PaymentSessionCreateResult {
  providerSessionId: string;
  checkoutUrl: string;
}

export interface RefundInput {
  orderId: string;
  providerSessionId: string;
  amountCents: number;
  currency: string;
  reason: string;
}

export interface RefundResult {
  refundId: string;
  status: "succeeded";
}

/** Provider boundary separating hosted payment mechanics from order domain rules. */
export interface PaymentProvider {
  readonly name: string;
  createSession(
    input: PaymentSessionCreateInput,
  ): Promise<PaymentSessionCreateResult>;
  cancelSession(providerSessionId: string): Promise<void>;
  refund(input: RefundInput): Promise<RefundResult>;
  verifyWebhook(
    rawBody: Buffer,
    signatureHeader: string | undefined,
    nowSeconds?: number,
  ): PaymentWebhookEvent;
}

export interface FakeProviderOptions {
  webhookSecret: string;
  toleranceSeconds?: number;
}

function parseSignatureHeader(
  header: string | undefined,
): { timestamp: number; signatureHex: string } | null {
  if (!header) {
    return null;
  }

  let timestampText = "";
  let signatureHex = "";
  const parts = header.split(",");
  for (const rawPart of parts) {
    const part = rawPart.trim();
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    const value = part.slice(eqIndex + 1).trim();
    if (key === "t") {
      timestampText = value;
    } else if (key === "v1") {
      signatureHex = value;
    }
  }

  if (!/^\d+$/.test(timestampText) || !/^[0-9a-f]{64}$/i.test(signatureHex)) {
    return null;
  }

  return {
    timestamp: Number(timestampText),
    signatureHex: signatureHex.toLowerCase(),
  };
}

/** Built-in sandbox payment provider with HMAC-SHA256 webhooks and test controls. */
export class FakeProvider implements PaymentProvider {
  readonly name = "fake";
  readonly cancelledSessionIds = new Set<string>();
  failNextRefund = false;

  private readonly webhookSecret: string;
  private readonly toleranceSeconds: number;

  constructor(options: FakeProviderOptions) {
    this.webhookSecret = options.webhookSecret;
    this.toleranceSeconds = options.toleranceSeconds ?? 300;
  }

  async createSession(
    _input: PaymentSessionCreateInput,
  ): Promise<PaymentSessionCreateResult> {
    const providerSessionId = `fps_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      providerSessionId,
      checkoutUrl: `/fake-pay/${providerSessionId}`,
    };
  }

  async cancelSession(providerSessionId: string): Promise<void> {
    this.cancelledSessionIds.add(providerSessionId);
  }

  async refund(_input: RefundInput): Promise<RefundResult> {
    if (this.failNextRefund) {
      this.failNextRefund = false;
      throw new Error("Simulated provider refund failure.");
    }
    const refundId = `fref_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      refundId,
      status: "succeeded",
    };
  }

  /** Sign a raw JSON payload using `t=<unix>,v1=<hmac-sha256>` format. */
  signWebhook(rawBody: string | Buffer, timestampSeconds?: number): string {
    const t = timestampSeconds ?? Math.floor(Date.now() / 1000);
    const bodyText =
      typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
    const signedPayload = `${t}.${bodyText}`;
    const v1 = createHmac("sha256", this.webhookSecret)
      .update(signedPayload)
      .digest("hex");
    return `t=${t},v1=${v1}`;
  }

  /** Verify raw-byte HMAC signature, timestamp tolerance, and JSON schema. */
  verifyWebhook(
    rawBody: Buffer,
    signatureHeader: string | undefined,
    nowSeconds?: number,
  ): PaymentWebhookEvent {
    const parsedHeader = parseSignatureHeader(signatureHeader);
    if (!parsedHeader) {
      throw new AppError(
        400,
        "VALIDATION",
        "Missing or invalid webhook signature.",
      );
    }

    const currentSeconds = nowSeconds ?? Math.floor(Date.now() / 1000);
    if (Math.abs(currentSeconds - parsedHeader.timestamp) > this.toleranceSeconds) {
      throw new AppError(
        400,
        "VALIDATION",
        "Webhook signature timestamp outside tolerance.",
      );
    }

    const bodyText = rawBody.toString("utf8");
    const signedPayload = `${parsedHeader.timestamp}.${bodyText}`;
    const expectedHex = createHmac("sha256", this.webhookSecret)
      .update(signedPayload)
      .digest("hex");

    const expectedBuf = Buffer.from(expectedHex, "hex");
    const receivedBuf = Buffer.from(parsedHeader.signatureHex, "hex");
    if (
      expectedBuf.length !== receivedBuf.length ||
      !timingSafeEqual(expectedBuf, receivedBuf)
    ) {
      throw new AppError(400, "VALIDATION", "Invalid webhook signature.");
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(bodyText);
    } catch {
      throw new AppError(400, "VALIDATION", "Malformed webhook JSON body.");
    }

    return paymentWebhookEventSchema.parse(rawJson);
  }
}

/** Render the self-contained FakeProvider checkout simulator page for `/fake-pay/:sessionId`. */
export function renderFakePayPage(session: {
  providerSessionId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  status: string;
}): string {
  const currency = session.currency.toUpperCase();
  const formattedAmount = `$${(session.amountCents / 100).toFixed(2)}`;
  const isOpen = session.status === "open";
  const disabledAttr = isOpen ? "" : " disabled";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Common Sandbox Checkout — ${session.orderId}</title>
    <style>
      :root {
        --paper: #f6f4ef;
        --card: #ffffff;
        --ink: #171614;
        --muted: #66615a;
        --line: #e2ddd3;
        --accent: #d93829;
        --accent-ink: #ffffff;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
        background: var(--paper);
        color: var(--ink);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      main {
        width: 100%;
        max-width: 480px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 28px;
        box-shadow: 0 12px 30px rgba(23, 22, 20, 0.06);
      }
      .eyebrow {
        font-size: 12px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--muted);
        margin: 0 0 8px;
      }
      h1 {
        margin: 0 0 16px;
        font-size: 24px;
        line-height: 1.2;
      }
      .summary {
        border-top: 1px solid var(--line);
        border-bottom: 1px solid var(--line);
        padding: 14px 0;
        margin-bottom: 20px;
        display: grid;
        gap: 8px;
        font-size: 14px;
      }
      .row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
      }
      .row span { color: var(--muted); }
      .actions {
        display: grid;
        gap: 10px;
      }
      button {
        appearance: none;
        border: 1px solid var(--ink);
        background: transparent;
        color: var(--ink);
        border-radius: 8px;
        padding: 12px 14px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        text-align: left;
      }
      button.primary {
        background: var(--accent);
        border-color: var(--accent);
        color: var(--accent-ink);
      }
      button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .note {
        margin: 14px 0 0;
        font-size: 13px;
        color: var(--muted);
      }
      #error {
        margin-top: 12px;
        color: var(--accent);
        font-size: 13px;
        min-height: 18px;
      }
    </style>
  </head>
  <body>
    <main>
      <p class="eyebrow">FakeProvider · Hosted Sandbox Checkout</p>
      <h1>Complete payment for ${session.orderId}</h1>
      <div class="summary">
        <div class="row"><span>Session</span><strong>${session.providerSessionId}</strong></div>
        <div class="row"><span>Amount</span><strong>${formattedAmount} ${currency}</strong></div>
        <div class="row"><span>Status</span><strong>${session.status}</strong></div>
      </div>
      <div class="actions">
        <button class="primary" data-outcome="succeeded"${disabledAttr}>Success — Pay &amp; confirm order</button>
        <button data-outcome="failed"${disabledAttr}>Decline — Simulate card failure</button>
        <button data-outcome="delayed"${disabledAttr}>Delayed (+3s) — Redirect first, webhook later</button>
        <button data-outcome="late_capture"${disabledAttr}>Late Capture — Simulate expired hold refund</button>
      </div>
      <p id="error" role="alert"></p>
      <p class="note">Each button emits an HMAC-SHA256 signed webhook to <code>/api/webhooks/payment</code>.</p>
    </main>
    <script>
      (function () {
        var sessionId = ${JSON.stringify(session.providerSessionId)};
        var errorEl = document.getElementById("error");
        var buttons = document.querySelectorAll("button[data-outcome]");
        buttons.forEach(function (btn) {
          btn.addEventListener("click", function () {
            var outcome = btn.getAttribute("data-outcome");
            errorEl.textContent = "";
            buttons.forEach(function (b) { b.disabled = true; });
            fetch("/fake-pay/" + encodeURIComponent(sessionId) + "/simulate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ outcome: outcome })
            })
              .then(function (res) {
                return res.json().then(function (data) {
                  if (!res.ok) {
                    throw new Error((data && data.error && data.error.message) || "Simulation failed.");
                  }
                  return data;
                });
              })
              .then(function (data) {
                if (data && data.redirectUrl) {
                  window.location.assign(data.redirectUrl);
                }
              })
              .catch(function (err) {
                errorEl.textContent = err && err.message ? err.message : "Could not simulate payment.";
                buttons.forEach(function (b) { b.disabled = false; });
              });
          });
        });
      })();
    </script>
  </body>
</html>`;
}
