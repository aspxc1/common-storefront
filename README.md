# Common

A fullstack single-retailer, multi-category sandbox e-commerce platform combining a warm-paper React 19 + TypeScript storefront with an Express 5, Drizzle ORM, and PostgreSQL 17 backend. Supports both live PostgreSQL API mode (`VITE_DATA_MODE=api`) and a trimmed offline in-memory demo mode (`VITE_DATA_MODE=demo` via `npm run dev:web`) aligned to the same storefront and backend-supported capabilities.

## How It Works

Common runs in two parity modes controlled by `VITE_DATA_MODE`:

- **Live API mode (`VITE_DATA_MODE=api`):** Persists catalogue, accounts, sessions, orders, 30-minute stock holds, sandbox payment sessions, and admin audit logs in PostgreSQL via the Express API (`npm run dev` or `npm run start:prod`).
- **Offline demo mode (`VITE_DATA_MODE=demo`, default when `VITE_DATA_MODE` is unset):** Runs an in-memory commerce engine (`src/lib/engine.ts`) seeded from `src/data/seed.ts` for UI exploration (`npm run dev:web` at `/#/home`, `/#/account`, `/#/admin`, or `/#/preview`) with the same supported customer and admin workflows.

In both modes, **Saved Items** (`/saved`) and the **guest shopping bag** (`/bag` and the bag drawer, up to 9 units per variant) are stored locally in browser `localStorage` (`common-ui-v2`) without server sync. Signing out clears the bag while preserving browser-local Saved Items. Checkout requires a signed-in account.

## Capabilities

- **Public Catalogue (`GET /api/categories`, `/api/products`, `/api/products/:slug`):** Zod-validated keyword search, category/price/size/stock filters, sorting, deterministic pagination, category counts, and live available stock (`on_hand - active_unexpired_holds`).
- **Username Accounts, Sessions & Roles (`POST /api/auth/register|login|logout`, `GET /api/me`):** Username-and-password authentication with `scrypt` password hashing, SHA-256 cookie session tokens (`HttpOnly; SameSite=Lax`, sliding expiry), `Origin` CSRF protection, `customer`/`admin` roles, read-only account profile/security views, and CLI admin provisioning via `npm run admin:create`.
- **Admin Catalogue, Inventory & Audit (`/api/admin/categories`, `/api/admin/products`, `/api/admin/variants/:id/stock-adjustments`, `/api/admin/audit`):** Admin category and product creation/editing (using curated local asset keys), publish validation, case-insensitive unique SKUs, `FOR UPDATE` non-negative stock adjustments, and atomic `audit_log` entries.
- **Checkout, 30-Minute Atomic Holds & Orders (`POST /api/checkout/quote`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`):** Server-authoritative USD cents pricing (free shipping at $100+), `Idempotency-Key` + SHA-256 `request_hash` (`201` / `200` replay / `422` mismatch), deadlock-free `ORDER BY id FOR UPDATE` locks, 30-minute `stock_reservations`, immutable `order_items` snapshots, and a 60-second background expiry sweeper.
- **Sandbox Payments & HMAC Webhooks (`POST /api/orders/:id/payment-session|cancel`, `POST /api/webhooks/payment`, `/fake-pay/:sessionId`):** `PaymentProvider` abstraction + built-in `FakeProvider` simulator (`Success`, `Decline`, `Delayed`, `Late Capture`), HMAC-SHA256 verification over untouched raw bytes (`express.raw()`), `UNIQUE(event_id)` deduplication, out-of-order guards, late-capture refund compensation, customer unpaid-order cancellation, and confirmation polling.
- **Order Fulfillment, Full Unshipped Refunds & Reconciliation (`GET/POST /api/admin/orders/:id/pack|ship|deliver|refund|reconcile`):** Guarded fulfillment state machine (`paid` -> `packing` -> `shipped` -> `delivered`), full refunds for unshipped (`pending`/`packing` fulfillment) paid orders with external `provider.refund()` calls outside DB locks and once-only stock restoration, and failed-refund reconciliation retries.
- **Single-Process & Serverless Packaging:** Production static serving of `build/` alongside `/api` and `/fake-pay` under one Express server (`npm run start:prod`), plus a Vercel serverless entrypoint (`api/index.ts`).

## Run Locally

Requires **Node.js 24+** and **PostgreSQL 17** (use `npm.cmd` in Windows PowerShell if `npm.ps1` execution is restricted).

```sh
npm ci
cp .env.example .env   # set DATABASE_URL, TEST_DATABASE_URL, PAYMENT_WEBHOOK_SECRET, and VITE_DATA_MODE=api
npm run db:migrate     # apply Drizzle SQL migrations in server/db/migrations
npm run db:seed        # idempotently seed categories, products, and variants
npm run admin:create -- <username> <password> ["Full Name"]   # optional: create or promote an admin user
npm run dev            # run Vite (:4173) + Express API (:3000) together
```

> **Frontend-only demo without Postgres:** run `npm run dev:web` (with `VITE_DATA_MODE` unset or `demo`) to explore the in-memory storefront at `/#/home`, `/#/account`, `/#/admin`, or `/#/preview`.

## Checks & Production Build

```sh
npm run check          # TypeScript typecheck (frontend + server + tests)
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

## Source Structure

- `api/`: Vercel serverless entrypoint (`index.ts`).
- `server/`: Express 5 API (`app.ts`, `index.ts`, `env.ts`, `errors.ts`, `http.ts`, `middleware/auth.ts`, `db/`, `modules/{auth,catalogue,admin,orders,payments}/`, `scripts/create-admin.ts`).
- `src/`: React 19 + TypeScript + Vite storefront (`App.tsx`, `main.tsx`, `types.ts`, `styles.css`, `interface.css`, `components/{Bag,ui}.tsx`, `data/{catalog,seed}.ts`, `lib/{api,commerce,engine,features}.ts`, `pages/{Shop,Checkout,Account,Admin}.tsx`, `pages/account/`, `pages/admin/`).
- `tests/`: Vitest frontend unit tests (`commerce.test.ts`) and Postgres + Supertest API integration suites (`tests/api/*.test.ts`).
- `public/`: static assets and typography (`ASSETS.md`, `assets/`, `favicon.svg`).

## Assets & Git Hygiene

See [ASSETS.md](ASSETS.md). All products, prices, policies, and sandbox payments are illustrative. Environment secrets, local databases, dependencies, internal planning docs, and `build/` artifacts are ignored by `.gitignore`.
