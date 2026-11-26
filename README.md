# Common

A React + TypeScript ecommerce frontend for one retailer across multiple categories. The existing warm-paper, tomato-red, Archivo design connects shopping, customer accounts and store management.

**Frontend demo:** identity, stock, orders, payments and fulfillment use synthetic in-memory data. No real money, messages or shipments. Client role gates are not security. Use sample information only.

## Run locally

Use **Node.js 24** and npm (`npm.cmd` in Windows PowerShell if `npm.ps1` execution is restricted).

```sh
npm ci
cp .env.example .env   # then set local Postgres credentials
npm run db:migrate     # applies server/db/migrations to DATABASE_URL
npm run db:seed        # seeds categories, products, and variants
npm run dev            # runs Vite (:4173) + Express API (:3000) together
```

> **Frontend-only demo without Postgres:** run `npm run dev:web` to inspect the static demo UI without starting the API.

Open the URL printed by Vite. Start at `/#/home`, `/#/account`, `/#/admin` or `/#/preview`. The screen/state index includes synthetic customer/staff entry and recovery scenarios. Normal sign-in/management entry pages also have demo access.

```sh
npm run check          # TypeScript check (frontend + server)
npm test               # frontend demo-model tests
npm run test:api       # backend HTTP + Postgres integration tests
npm run build
npm run preview
```

Deploy `build/` as static files. Hash routing requires no server rewrites. Generated builds are ignored. The old `dist/` source has been migrated into React, with its assets in `public/`.

Only variant IDs/quantities and saved product IDs persist in browser storage. Other demo changes reset on reload. Passwords, profile/contact/address inputs and payment details are not persisted or transmitted. Reset synthetic fixtures from the screen/state index.

## Backend plan & handoff

- [Locked architecture & policy decisions](docs/DECISIONS.md)
- [Backend implementation plan (M0–M7 + Extensions)](docs/BACKEND_PLAN.md)
- [Frontend inventory and integration guide](docs/FRONTEND_HANDOFF.md)
- [Frontend verification evidence](docs/FRONTEND_VALIDATION.md)

The backend slices (M0–M7) remain to be implemented. Rendering a screen in the demo does not establish server authorization, database durability, atomic stock reservations, trusted provider results or actual notifications.

## Source structure

- `src/App.tsx`: shell, routing, screen/state index.
- `src/components/`: fields, forms, notices, dialogs, images and bag.
- `src/pages/Shop.tsx`, `Checkout.tsx`: shopping/purchase UI.
- `src/pages/account/`, `admin/`: focused feature modules; parent files own navigation/routes.
- `src/types.ts`: view models and typed demo commands, integer USD cents.
- `src/lib/commerce.tsx`: async demo adapter/context.
- `src/lib/engine.ts`: immutable demo transitions, not a production backend.
- `src/data/`: synthetic fixtures; `public/assets/`: original imagery/font/provenance.
- `src/styles.css`, `interface.css`, feature styles: shared design and operational surfaces.
- `tests/`: demo-model checks. Browser evidence is recorded separately.

## Assets and local files

See [ASSETS.md](ASSETS.md). All products, prices, policies and reviews are illustrative; photographed trademarks do not imply affiliation.

Source, assets and lockfiles belong in Git. Environment secrets, hosting identity, database dumps/volumes, dependencies, generated builds, screenshots and local helper state are excluded by `.gitignore`. A placeholder-only `.env.example` can be added when the backend needs configuration.
