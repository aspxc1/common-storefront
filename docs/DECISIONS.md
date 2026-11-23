# Common — Locked Architecture & Policy Decisions

This document locks the Gate 0, stack, seam, and commerce-policy decisions for the Common backend so implementation can proceed slice-by-slice without ambiguity. It supersedes earlier planning drafts.

## 1. Runtime & Tooling

- **Node.js:** Pin to **Node 24** (matching local runtime and CI).
- **Language:** TypeScript in `strict` mode across frontend and backend.
- **Repository layout:** Keep the existing React + Vite frontend at the repository root (`src/`, `public/`, `tests/`) and add `server/` alongside it (`server/app.ts`, `server/db/`, `server/modules/`, `server/middleware/`, `server/scripts/`). Do **not** restructure into `apps/web/`, `apps/api/`, or `packages/contracts/`.
- **Build & dev scripts:** Single root `package.json` with `tsconfig.server.json`. Use `concurrently` for `npm run dev` and configure Vite to proxy `/api` and `/fake-pay` to `http://127.0.0.1:3000`. Standardize scripts: `dev`, `db:migrate`, `db:seed`, `db:reset`, `admin:create`, `test`, and `test:api`. (On Windows PowerShell, invoke `npm.cmd` if `npm.ps1` is blocked by execution policy.)
- **Test runner:** Keep `node:test` + `tsx` + native `fetch` against a real listening Express server — no Vitest, Supertest, or Playwright prerequisites for Core. Use a separate `common_test` database, migrate once before the suite, `TRUNCATE ... CASCADE` between tests, and run DB test suites with `--test-concurrency=1`.

## 2. Backend Stack & PostgreSQL on Windows

- **HTTP framework:** **Express 5**, REST/JSON. Remember Express 5's named wildcard syntax (`/{*splat}` for any eventual SPA fallback) and native async error propagation to the error-envelope middleware.
- **Database & ORM:** **PostgreSQL 17** with **Drizzle ORM + `pg`**. Always use `drizzle-kit generate` with committed SQL migrations and explicit `CHECK` constraints (`on_hand >= 0`, `price_cents > 0`); never rely on blind schema `push`.
- **Validation:** **Zod** at all API request and environment-configuration boundaries.
- **PostgreSQL on Windows (recommended setup order):**
  1. Native Windows install via `winget install PostgreSQL.PostgreSQL.17` (runs as an auto-start Windows service and includes `psql` / pgAdmin).
  2. PostgreSQL inside WSL2 (`apt install postgresql`, listening on TCP `127.0.0.1:5432`).
  3. Optional `compose.yaml` if Docker Desktop is installed later.
  - CI runs `services: postgres:17`.

## 3. Authentication & Security

- **Session mechanism:** Hand-rolled database sessions (~150 LOC) as the Core learning path:
  - Password hashing with built-in `crypto.scrypt` (zero native C++ build friction on Windows).
  - 32-byte random session tokens stored hashed (`sha256(token)`) in `sessions`.
  - Cookie flags: `HttpOnly; SameSite=Lax; Path=/` (plus `Secure` in production).
  - Secret/hash comparisons via `crypto.timingSafeEqual`.
  - Sliding 30-day session expiry (refresh when older than 15 days); revoke all sessions for a user on password change.
  - Unique functional index on `lower(email)` and generic login failure messages (no account enumeration).
  - `requireUser` and `requireAdmin` middleware deriving identity/role exclusively from the server session (`GET /api/me`), never from client-supplied `role`.
  - `Origin` check middleware on mutating routes (`POST`/`PUT`/`PATCH`/`DELETE`), **explicitly excluding** `/api/webhooks/payment`.
  - *(Optional footnote: Better Auth with its Express + Drizzle adapters remains a valid drop-in alternative if you prefer to skip auth mechanics, mounted before `express.json()`.)*
- **Webhook raw body:** Mount `/api/webhooks/payment` with `express.raw({ type: "application/json" })` **before** `express.json()` so HMAC/Stripe signature verification inspects the exact raw payload bytes.

## 4. Frontend Routing & Data-Mode Seam

- **Routing:** Keep **`HashRouter`** (`src/App.tsx`) for Core so existing routes and static preview builds require zero churn. Construct payment redirect and recovery URLs explicitly with the hash prefix, e.g.:
  `${APP_URL}/#/confirmation/${order.id}?session_id={CHECKOUT_SESSION_ID}`
  (React Router's `useSearchParams()` reads query parameters inside the hash cleanly).
- **Data mode (`VITE_DATA_MODE=demo|api`):**
  - `demo` mode remains frozen cleanly on the in-memory reducer (`src/lib/engine.ts`) for the standalone static preview.
  - In `api` mode, state hydrates **only** from the HTTP API via `src/lib/api.ts` (same-origin cookies, throws `ApiError { code, message, fieldErrors }`).
  - `useCommerce().run()` returns structured `Promise<CommandResult>` results (e.g., created order ID, checkout redirect URL, conflict/validation payloads) and refreshes affected slices.
  - `StateBoundary` accepts real async `status` / `error` props rather than relying solely on `?state=` query strings.
  - `Catalog` uses a dedicated `useProducts(params)` hook backed by server search, filtering, sorting, pagination, and category counts.
  - **P1/P2 gating in `api` mode:** Unbuilt extension arrays (`returns`, `reviews`, `promotions`, `mail`, `collections`) initialize to `[]` (`Home` already falls back to the first 4 published products when `collections` is empty). `src/lib/features.ts` (`isLive(...)`) hides unbuilt Admin/Account tabs as well as Checkout's guest-checkout button and promo-code input until their extensions are implemented—preventing any fake/real split-brain state.

## 5. Commerce Policy Defaults (Settled)

| Policy | Locked Value | Notes |
|---|---|---|
| Store model | Single retailer, multi-category | Portfolio/learning scope; sandbox only |
| Currency & money | **USD**, integer minor units (cents) | All prices, shipping, totals, and refunds stored/computed in integer cents |
| Region & shipping | **US-only**, \$5.00 flat shipping (`500`), free at \$100.00+ (`>= 10000`) | Matches `src/lib/engine.ts` |
| Tax | Explicit `"Demo tax / tax not calculated"` disclosure (`0`) | No live tax calculation |
| Stock hold lifetime | **30 minutes** | Matches `engine.ts`, `Checkout.tsx`, and Stripe Checkout's 30-min minimum `expires_at` |
| Per-variant bag cap | **9 units** | Clamped server-side and during login merge |
| Core checkout identity | **Account required** | Guest checkout deferred to Extensions |
| Fulfillment | **Manual** staff transitions (`pack` -> `ship` -> `deliver`) | No live carrier APIs |

## 6. Core Contracts & Domain Invariants

- **Canonical error envelope:**
  ```json
  {
    "error": {
      "code": "VALIDATION | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | PRICE_CHANGED | OUT_OF_STOCK | CONFLICT | RATE_LIMITED",
      "message": "Human-readable summary",
      "fieldErrors": { "field": "Specific message" }
    }
  }
  ```
- **Stock availability:**
  - `available = on_hand - SUM(active unexpired stock_reservations.qty)`.
  - Public catalogue/storefront APIs project `stock = available`.
  - Admin inventory APIs return `{ onHand, reserved, available }` (with optional `reserved?: number` on `Variant`).
- **Order & reservation state separation:**
  - Persist `payment_status`, `fulfillment_status`, `refund_status`, `refunded_cents`, and `stock_reservations(status: active | consumed | released, expires_at)` as distinct relational columns/rows.
  - Map to the frontend `Order` view model in one server-side `serializeOrder()` helper using precedence:
    `refunded (only when refunded_cents >= total_cents) > delivered > shipped > packing > paid > processing > cancelled > pending`.
- **Bag selection cleanup (`BAG-07`):**
  - Each `cart_items` row has a UUID `id` (`UNIQUE(cart_id, variant_id)`), and `order_items` stores a nullable `source_cart_item_id`.
  - On payment confirmation, subtract only `order_items.qty` from the matching `cart_items.id` (delete if `<= 0`).
  - Adding more of the same variant while payment is pending keeps the extra quantity; removing and re-adding creates a new `cart_items.id` so it stays untouched; expired or compensated orders touch nothing.
- **Concurrency & idempotency:**
  - Use `READ COMMITTED` transactions with `SELECT ... FROM variants WHERE id IN (...) ORDER BY id FOR UPDATE` (deterministic ID ordering prevents deadlocks).
  - Enforce `UNIQUE(user_id, idempotency_key)` on `orders` alongside a stored `request_hash`; replaying the same key with a different payload returns `422`.
- **Restart-safe hold expiry (no `pg-boss` for Core):**
  - Availability queries ignore reservations where `expires_at <= now()` (DB `now()`), making expiration restart-safe by construction.
  - A lightweight `setInterval` sweeper runs an idempotent `UPDATE` to flip expired `active` reservations to `released` and cancel their unpaid `pending` orders.
- **Payment provider boundary:**
  - Abstract checkout sessions, webhook signature verification, and refunds behind a `PaymentProvider` interface.
  - Ship a built-in **`FakeProvider`** (server-rendered HTML page at `/fake-pay/:sessionId` with `Success`, `Decline`, `Delayed (+Ns)`, and `Late Capture` actions that POST real HMAC-signed webhooks back to `/api/webhooks/payment`), plus an optional **Stripe Test** adapter.
