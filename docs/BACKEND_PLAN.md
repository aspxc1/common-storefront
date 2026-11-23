# Common — Backend Implementation Plan (M0–M7)

This is the active implementation roadmap for the Common backend, built around **vertical slices** tailored for a student backend-learning project. All locked technical, stack, and policy choices live in [DECISIONS.md](DECISIONS.md); frontend integration details live in [FRONTEND_HANDOFF.md](FRONTEND_HANDOFF.md).

## How Each Slice Works (Definition of Done)

Every slice delivers a testable end-to-end increment from Postgres to the existing React UI:
1. **Schema & migration:** Add tables/constraints via `drizzle-kit generate` (committed SQL).
2. **Service & HTTP routes:** Implement business transitions, transactions, and Zod validation under `server/`.
3. **Wire the frontend seam:** Connect the slice in `VITE_DATA_MODE=api` (`src/lib/api.ts`, `src/lib/commerce.tsx`, `src/lib/features.ts`, and targeted page updates).
4. **Integration tests:** Write `node:test` + native `fetch` tests against a real listening server and `common_test` Postgres covering the happy path and 1–2 real failure cases.
5. **Run notes & commit:** Update setup/run notes if scripts or env vars changed, verify `npm run check`, `npm test`, and `npm run test:api`, then make one focused commit.

---

## Core Roadmap (M0–M7)

### M0 · Foundation
- **Build:**
  - `server/` skeleton with `createApp()`, Zod-validated `.env` config (plus `.env.example`), structured request logging, and canonical error-envelope middleware.
  - `GET /api/health` performing a real `SELECT 1` round-trip.
  - PostgreSQL 17 setup (`drizzle.config.ts`, `pg` pool, initial migration for `categories`, `products`, `variants` with integer-cent `CHECK` constraints).
  - Idempotent seed script (`db:seed`) reusing `src/data/catalog.ts` so existing slugs (e.g., `everyday-runner`) and `/assets` references work immediately.
  - Vite proxy (`/api` and `/fake-pay` -> `http://127.0.0.1:3000`), `concurrently` dev script, and `services: postgres:17` in GitHub Actions CI.
  - *(Deferred out of M0: auth, mail, background workers, deployment.)*
- **Lesson:** Project boundaries, env validation, SQL migrations, DB health checks, and test-DB harness setup (`TRUNCATE ... CASCADE`, `--test-concurrency=1`).
- **Exit check:** A clean checkout migrates, seeds `common` and `common_test`, passes a real HTTP + Postgres `/api/health` test, and boots Vite + Express together.

### M1 · Public Catalogue Read
- **Build:**
  - `GET /api/categories`
  - `GET /api/products` supporting `q`, `category`, `price` (`under50` / `50to100` / `over100`), `size`, `stock` (`available`), `sort` (`featured` / `price-low` / `price-high` / `new`), and `page` (page size `6`), returning `{ items, total, page, categoryCounts }`.
  - `GET /api/products/:slug` (published products only; `404` for drafts/archived).
  - Introduce `VITE_DATA_MODE=api`, `src/lib/api.ts`, `src/lib/features.ts`, `useProducts(params)` in `Shop.tsx`, and real async `loading`/`error` props on `StateBoundary`.
- **Lesson:** REST query contracts, SQL filtering/sorting/pagination, indexes, and wiring async loading/error UI states.
- **Exit check:** Edit a product title or price directly in `psql`, refresh the storefront, and see it live; draft/archived products never leak into public endpoints.

### M2 · Accounts, Sessions & Roles
- **Build:**
  - `users` table (`role: 'customer' | 'admin'`, unique index on `lower(email)`) and `sessions` table (`token_hash`, `expires_at`).
  - `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`.
  - CLI admin bootstrap script (`npm run admin:create`) — never allow self-escalation via registration.
  - `requireUser`, `requireAdmin`, and `Origin` CSRF check middleware.
  - Remove client-trusted `role` from `api` mode; wire `/auth/login`, `/auth/register`, and a real staff login entry for `/admin`.
- **Lesson:** Authentication vs. authorization, `scrypt` password hashing, hashed session tokens, `HttpOnly` cookies, and CSRF defense.
- **Exit check:** Registration and sign-in survive page reload; unauthenticated requests to private routes return `401`; customer requests to `/api/admin/*` return `403`; Customer A cannot read Customer B's resources.

### M3 · Lean Admin Catalogue & Stock
- **Build:**
  - Admin CRUD for categories (`POST/PATCH /api/admin/categories`), products (`GET/POST/PATCH /api/admin/products`), and variants (`UNIQUE(sku)`, price overrides, image key selected from existing `/assets` — no file uploads).
  - Publication transitions (`draft` / `published` / `archived`) enforcing required fields before publish.
  - Reasoned stock adjustments (`POST /api/admin/variants/:id/stock-adjustments`) inserting `inventory_movements(delta, reason)` and updating `variants.on_hand` (`CHECK (on_hand >= 0)`).
  - `audit_log` entries written inside the **same transaction** as every admin mutation (`GET /api/admin/audit`).
  - Wire Admin Catalogue, Categories, Inventory (showing `onHand`, `reserved`, `available`), and Activity Log screens.
- **Lesson:** Multi-table transactions, database uniqueness/check constraints, and tamper-resistant audit logging.
- **Exit check:** Staff creates a 2-variant product, adjusts stock, and publishes it -> it immediately appears in storefront search (and disappears when archived); duplicate SKUs and negative stock adjustments fail cleanly.

### M4 · Server Cart & Login Merge
- **Build:**
  - Keep anonymous shopping bags in `localStorage` (`common-ui-v2`).
  - Signed-in `carts` + `cart_items` (UUID `id`, `UNIQUE(cart_id, variant_id)`, qty cap `9`, stock-checked against `available`).
  - `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:id`, `DELETE /api/cart/items/:id`, and `POST /api/cart/merge` (one-time deterministic merge on login, clamping to stock and cap `9`).
  - Server-authoritative prices computed on read; client never sends prices.
- **Lesson:** Server-owned state, anonymous-to-authenticated handoff, and input clamping.
- **Exit check:** Anonymous visitor adds items, logs in, merges once, reloads, and signs out (private cart disappears cleanly on sign-out); out-of-range quantities and invalid variants fail (`tests/commerce.test.ts` bag-bounds case ported).

### M5 · Checkout, Atomic Holds & Orders
- **Build:**
  - Stateless `POST /api/checkout/quote` reading the authenticated user's server cart (`subtotal`, `discount`, `shipping`, `total` in cents, `$5` below `$100` / `$0` at `$100+`).
  - `POST /api/orders` accepting `{ address, expectedTotal }` + `Idempotency-Key` header (repurposing Checkout's client-generated `CM-xxxx` reference as the idempotency key while the server assigns the canonical order ID).
  - Inside **one transaction** (`READ COMMITTED`):
    1. Check `UNIQUE(user_id, idempotency_key)` + `request_hash` (same key + same payload returns existing order; same key + different payload returns `422`).
    2. Lock cart's variants with `SELECT ... FROM variants WHERE id IN (...) ORDER BY id FOR UPDATE`.
    3. Re-price and verify `total === expectedTotal` (return `409 PRICE_CHANGED` on mismatch).
    4. Verify `available = on_hand - active_unexpired_holds >= qty` for every line (`409 OUT_OF_STOCK` rolls back everything if any line is short).
    5. Insert immutable `orders` + `order_items` (with `source_cart_item_id`) + `stock_reservations` (`expires_at = now() + interval '30 minutes'`).
  - Idempotent `setInterval` sweeper releasing expired `active` holds and cancelling unpaid `pending` orders.
  - `GET /api/orders` & `GET /api/orders/:id` (strictly owner-scoped) via `serializeOrder()`.
  - Update `Checkout.tsx` to fetch server quotes, handle `409 PRICE_CHANGED` with the existing review-acknowledgement checkbox, and navigate to `/payment/:id`.
- **Lesson:** Row-level locking (`FOR UPDATE`), deterministic lock ordering to prevent deadlocks, all-or-nothing multi-line atomicity, idempotency keys, and immutable snapshots.
- **Exit check:**
  - `Promise.all` across two separate DB connections racing for the last unit -> exactly 1 order succeeds, 1 gets `409 OUT_OF_STOCK`, no negative stock.
  - Multi-line checkout with 1 short line rolls back all holds.
  - Port Core `tests/commerce.test.ts` scenarios: quote cents/shipping, variant price overrides, expired final-unit reservation releases once and allows fresh checkout, immutable order snapshots across catalogue edits.

### M6 · Payments & Webhooks
- **Build:**
  - `PaymentProvider` interface + built-in **`FakeProvider`** (server-rendered HTML page at `/fake-pay/:sessionId` offering `Success`, `Decline`, `Delayed (+Ns)`, and `Late Capture` buttons that POST HMAC-signed webhooks to `/api/webhooks/payment`) + optional **Stripe Test** adapter (`stripe listen` locally).
  - `POST /api/orders/:id/payment-session` (reuses an active session or creates one; rejects expired holds).
  - `POST /api/webhooks/payment` mounted with `express.raw()` **before** `express.json()` and excluded from `Origin` CSRF checks.
  - `payment_events` table (`UNIQUE(event_id)`) for idempotent webhook processing.
  - Webhook confirmation transaction:
    - Verify signature, amount, currency (`USD`), and order match.
    - If hold is still active: consume `stock_reservations`, decrement `variants.on_hand`, mark `payment_status = 'paid'`, and remove only `order_items.qty` from matching `cart_items.id` (`source_cart_item_id`), preserving later additions and remove/re-add lines (`BAG-07`).
    - If hold already expired (`Late Capture`): call provider refund (or mark `refund_status = 'pending' / 'failed'` for recovery) without confirming the order or touching the cart.
  - `POST /api/orders/:id/cancel` for unpaid cancellation (releases holds, cancels provider session, leaves cart intact).
  - Wire `/payment/:id` to redirect to `checkoutUrl`, and `/confirmation/:id` to poll `GET /api/orders/:id` (never trusting URL params alone).
- **Lesson:** Asynchronous payment state machines, webhook signature verification, deduplication, `BAG-07` cart reconciliation, and late-capture compensation.
- **Exit check:** Full browser payment flow (success, decline -> retry, delayed -> polling, unpaid cancel); duplicate webhooks are safe no-ops; forged `/#/confirmation/:id` URL does not confirm an unpaid order; later bag additions survive purchase (`tests/commerce.test.ts` cases ported).

### M7 · Fulfillment, Refunds & Deploy
- **Build:**
  - Admin order queue (`GET /api/admin/orders`), order inspection (`GET /api/admin/orders/:id`), and manual reconciliation (`POST /api/admin/orders/:id/reconcile`).
  - Guarded staff transitions using conditional `UPDATE ... WHERE ... RETURNING` (`409 CONFLICT` on invalid/concurrent transition):
    - `POST /api/admin/orders/:id/pack` (`paid` -> `packing`, blocked if `refund_status !== 'none'`)
    - `POST /api/admin/orders/:id/ship` (`paid | packing` -> `shipped` with validated tracking, blocked if `refund_status !== 'none'`)
    - `POST /api/admin/orders/:id/deliver` (`shipped` -> `delivered`)
  - Full unshipped refund (`POST /api/admin/orders/:id/refund`): caps amount to remaining paid total, blocks shipping, calls provider refund **outside** the DB transaction using a durable refund identity, restores `variants.on_hand` once on success, and keeps `refund_status = 'failed'` recoverable on provider failure.
  - Single-process production build: Express serves static `build/` + `/api` under one origin (`/{*splat}` SPA fallback if needed), deployed alongside managed Postgres (e.g., Render/Railway/Fly + Neon).
- **Lesson:** Atomic state transitions (`UPDATE ... WHERE ... RETURNING`), refund-vs-fulfillment exclusion, external calls outside DB transactions, and production deployment.
- **Exit check:** Full end-to-end journey (browse -> register/merge -> quote/hold -> pay -> pack/ship/deliver) + separate unshipped full-refund demo (`tests/commerce.test.ts` refund-blocks-shipping & once-only restock test ported).

---

## Optional Extensions Menu (Pick by Learning Interest After M7)

Once M0–M7 Core is complete, pick any standalone extension below (remember to enable its flag in `src/lib/features.ts` as you wire it):

1. **Password reset & email verification:** `password_reset_tokens` / verification tokens + `dev_outbox` table or local Mailpit `.exe` (port verification-reset test).
2. **Saved addresses & wishlist sync:** Persist `addresses` and `saved_items` per user; one-time import of `localStorage` saved IDs on login.
3. **Returns, inspection & partial refunds:** Return requests, staff approve/decline, physical receipt with `condition: 'resaleable' | 'damaged'` + `restock`, and proportional partial-refund allocations (port the 2 return tests from `tests/commerce.test.ts`).
4. **Transactional notifications outbox + retries:** Durable `email_outbox` worker (`SELECT ... FOR UPDATE SKIP LOCKED` or `pg-boss`) with failure simulation and admin retry view.
5. **Promotions / coupons:** Admin promo CRUD (`UNIQUE(UPPER(code))`, `1–90%` integer validation), quote discount calculation, and usage limits (port promo test).
6. **Verified-purchase reviews & moderation:** Eligibility check against delivered orders + staff publish/hide moderation.
7. **Secure media uploads:** Validated JPEG/PNG/WebP uploads (magic-byte check, size cap, storage adapter) replacing the static `/assets` selector.
8. **Guest checkout with scoped order proof:** Guest order tokens / signed lookup links without exposing customer accounts.
9. **Store metrics:** Authoritative SQL aggregations over `orders`, `payments`, and `refunds`.
