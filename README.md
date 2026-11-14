# Common

A React + TypeScript ecommerce frontend for one retailer across multiple categories. The existing warm-paper, tomato-red, Archivo design connects shopping, customer accounts and store management.

**Frontend demo:** identity, stock, orders, payments and fulfillment use synthetic in-memory data. No real money, messages or shipments. Client role gates are not security. Use sample information only.

## Run locally

Use supported Node.js LTS (minimum 22.12) and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Start at `/#/home`, `/#/account`, `/#/admin` or `/#/preview`. The screen/state index includes synthetic customer/staff entry and recovery scenarios. Normal sign-in/management entry pages also have demo access.

```sh
npm run check
npm test
npm run build
npm run preview
```

Deploy `build/` as static files. Hash routing requires no server rewrites. Generated builds are ignored. The old `dist/` source has been migrated into React, with its assets in `public/`.

Only variant IDs/quantities and saved product IDs persist in browser storage. Other demo changes reset on reload. Passwords, profile/contact/address inputs and payment details are not persisted or transmitted. Reset synthetic fixtures from the screen/state index.

## Backend handoff

- [Frontend inventory and integration guide](docs/FRONTEND_HANDOFF.md)
- [Completion checklist](docs/FRONTEND_COMPLETION.md)
- [Current verification evidence](docs/FRONTEND_VALIDATION.md)
- [Student stack/build order](docs/STUDENT_IMPLEMENTATION_GUIDE.md)
- [System features](docs/FEATURES.md) and [implementation sequence](docs/superpowers/plans/2026-11-09-common-backend.md)
- [Product backlog](docs/PRODUCT_BACKLOG.md), [structured backlog](docs/backlog.json), [requirements](docs/REQUIREMENTS_REGISTER.md), [criterion traceability](docs/implementation-map.json)

The original backend criteria remain outstanding. Rendering a screen does not establish server authorization, database durability, atomic stock reservations, trusted provider results or actual notifications.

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
