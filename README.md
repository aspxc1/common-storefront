# Common

A multi-category ecommerce UI concept with a contemporary department-store identity. Includes a responsive storefront, department and price filters, sorting, search, product details, saved items, a persistent shopping bag, and a simulated checkout.

## Run locally

Requires Node.js 20 or newer. No dependencies or build step.

```sh
npm start
```

Open the URL printed by the server. `dist/` is also ready to host as a static website.

## Scope

This is a frontend design prototype, not a production shop. Catalogue data, prices, stock labels, and policies are illustrative. Checkout does not collect payment or create an actual order. Only saved product IDs and shopping-bag selections are stored in the browser; contact and address fields are not persisted or transmitted.

The eventual backend, authentication, inventory, payments, taxes, and shipping integrations remain open decisions.

## Backend product backlog

The planned backend is a student portfolio project for **one retailer across multiple categories**, using **sandbox payments**. No backend functionality has been implemented yet.

- [Product backlog](docs/PRODUCT_BACKLOG.md): prioritized user stories, acceptance criteria, dependencies, business rules, proposed product decisions, and a staged MVP route.
- [Structured backlog](docs/backlog.json): the same stories and acceptance criteria in machine-readable form. Keep both documents in sync when changing the scope.

The backlog distinguishes confirmed scope from PM proposals and leaves the technology stack open. Later-release stories are optional; they do not all belong in the MVP.

## Structure

- `dist/index.html`: semantic shell and navigation
- `dist/styles.css`: responsive design system and layouts
- `dist/app.js`: illustrative catalogue and interaction logic
- `dist/assets/`: local product photographs, campaign artwork, and font
- `scripts/serve.mjs`: dependency-free local HTTP server
- `PRODUCT.md`: confirmed product scope and open decisions
- `DESIGN.md`: design tokens and implementation guidance

## Assets

The campaign still life was generated for this concept. Product photography comes from Unsplash; the Archivo font comes from Google Fonts. Each asset has a provenance sidecar with its source URL or generation prompt. Photographed trademarks are not assertions of affiliation. See `ASSETS.md` for sources and terms.

Local credentials, environment files, hosting identity, design-engine state, and screenshots are excluded by `.gitignore`. The tracked `dist/` folder is intentional: it is the editable, buildless application source and static hosting output.
