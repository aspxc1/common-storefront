# Common

A fullstack single-retailer, multi-category sandbox e-commerce platform combining a warm-paper React 19 + TypeScript storefront with an Express 5, Drizzle ORM, and PostgreSQL 17 backend (`M0–M7 Core` complete). Supports both live PostgreSQL API mode (`VITE_DATA_MODE=api`) and an optional offline in-memory demo mode (`VITE_DATA_MODE=demo` via `npm run dev:web`).

## Backend Capabilities (M0–M7 Core)

- **Public Catalogue (`GET /api/categories`, `/api/products`, `/api/products/:slug`):** Zod-validated search, filters, sorting, deterministic pagination, category counts, and live available stock (`on_hand - active_unexpired_holds`).
- **Accounts, Sessions & Roles (`POST /api/auth/register|login|logout`, `GET /api/me`):** `scrypt` password hashing, SHA-256 cookie session tokens (`HttpOnly; SameSite=Lax`, sliding expiry), `Origin` CSRF protection, `customer`/`admin` roles, and `npm run admin:create`.
- **Admin Catalogue, Stock & Audit (`/api/admin/categories|products|variants/:id/stock-adjustments|audit`):** Admin CRUD with publish validation, case-insensitive unique SKUs, `FOR UPDATE` non-negative stock adjustments, and atomic `audit_log` entries.
- **Checkout, Atomic Holds & Orders (`POST /api/checkout/quote`, `POST /api/orders`, `GET /api/orders`):** Server-authoritative USD cents pricing, `Idempotency-Key` + SHA-256 `request_hash` (`201` / `200` replay / `422` mismatch), deadlock-free `ORDER BY id FOR UPDATE` locks, 30-minute `stock_reservations`, immutable `order_items` snapshots, and a 60-second background expiry sweeper.
- **Sandbox Payments & Webhooks (`POST /api/orders/:id/payment-session|cancel`, `POST /api/webhooks/payment`, `/fake-pay/:sessionId`):** `PaymentProvider` abstraction + built-in `FakeProvider` simulator (`Success`, `Decline`, `Delayed`, `Late Capture`), HMAC-SHA256 verification over untouched raw bytes (`express.raw()`), `UNIQUE(event_id)` deduplication, out-of-order guards, late-capture refund compensation, and confirmation polling.
- **Fulfillment, Refunds & Single-Process Deploy (`GET/POST /api/admin/orders/:id/pack|ship|deliver|refund|reconcile`):** Guarded fulfillment state machine, external `provider.refund()` calls outside DB locks with once-only stock restoration, failed-refund reconciliation, and production static serving of `build/` + `/api` under one Express server.

## Run Locally

Requires **Node.js 24+** and **PostgreSQL 17** (use `npm.cmd` in Windows PowerShell if `npm.ps1` execution is restricted).

```sh
npm ci
cp .env.example .env   # set DATABASE_URL, TEST_DATABASE_URL, and PAYMENT_WEBHOOK_SECRET
npm run db:migrate     # apply Drizzle SQL migrations in server/db/migrations
npm run db:seed        # idempotently seed categories, products, and variants
npm run admin:create   # optional: promote or create an admin user interactively
npm run dev            # run Vite (:4173) + Express API (:3000) together
```

> **Frontend-only demo without Postgres:** run `npm run dev:web` to explore the in-memory UI fixture at `/#/home`, `/#/account`, `/#/admin`, or `/#/preview`.

## Checks & Production Build

```sh
npm run check          # TypeScript typecheck (frontend + server)
npm test               # Vitest unit tests for the frontend commerce engine
npm run test:api       # Vitest + Supertest integration suite against TEST_DATABASE_URL
npm run build          # typecheck + build static frontend into build/
```

Run the single-process production server (serving both `build/` and `/api` + `/fake-pay`):

```sh
NODE_ENV=production npm run start:prod
```

## Architecture & Docs

- [Locked architecture & policy decisions](docs/DECISIONS.md)
- [Backend implementation roadmap (M0–M7 Core + Optional Extensions)](docs/BACKEND_PLAN.md)
- [Frontend inventory and integration guide](docs/FRONTEND_HANDOFF.md)
- [Frontend verification evidence](docs/FRONTEND_VALIDATION.md)

## Source Structure

- `server/`: Express 5 API (`app.ts`, `index.ts`, `env.ts`, `errors.ts`, `http.ts`, `middleware/`, `db/`, `modules/{auth,catalogue,admin,orders,payments}/`, `scripts/`).
- `src/`: React 19 + TypeScript + Vite storefront (`pages/`, `components/`, `lib/{api,commerce,engine,features}`, `types.ts`, `styles.css`, `interface.css`).
- `tests/`: Vitest frontend unit tests (`commerce.test.ts`) and Postgres + Supertest API integration suites (`tests/api/*.test.ts`).
- `public/`: static assets and typography (`ASSETS.md`).

## Assets & Git Hygiene

See [ASSETS.md](ASSETS.md). All products, prices, policies, and sandbox payments are illustrative. Environment secrets, local databases, dependencies, and `build/` artifacts are ignored by `.gitignore`.
