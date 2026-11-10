# Student stack recommendation and implementation order

Date: 10 November 2026. This is a recommendation requested by the user, not a claim that a backend has been built or the proposed libraries installed. It makes the learning route concrete; the existing [feature plan](superpowers/plans/2026-11-09-common-backend.md), [features](FEATURES.md), [backlog](PRODUCT_BACKLOG.md) and [requirements](REQUIREMENTS_REGISTER.md) remain the detailed scope and acceptance sources. Derive a small, file-level execution plan for the next stage when implementation is requested.

## What we are building

An Amazon-inspired shopping application for **one retailer selling across many categories**, with sandbox payments. The user explicitly wants to learn fullstack development. “Amazon clone” describes the shopping experience here; independent sellers, commissions, seller payouts, Prime subscriptions and Amazon-scale infrastructure would be separate scope changes.

The existing Common storefront is a static HTML/CSS/JavaScript prototype. Its design, assets and interactions give us a reference. Its browser-local bag and simulated checkout do not establish server-side accounts, authoritative prices, stock, payments or orders.

## My choice: TypeScript, React, Express and PostgreSQL

Use a **modular monolith**: one backend codebase organized by business area, one relational database, and a worker using that same database. The frontend calls a normal HTTP/JSON API. This makes the boundary between browser, server and database visible while keeping the number of languages and services manageable.

| Area | Recommended tool | Reason and introduction point |
|---|---|---|
| Language/runtime | TypeScript in strict mode; a supported Node.js LTS | One language across browser/server; learn runtime validation as well as static types. Pin a compatible supported version during S00. |
| Frontend | React + Vite; React Router | Components, routing, forms and explicit API calls. Start with one route and port screens as their backend slices arrive. |
| Styling | Existing CSS tokens, assets and layout rules; CSS Modules where useful | Preserve the design and learn CSS. A component library or Tailwind is optional, not a prerequisite. |
| Backend | Express 5, REST/JSON | Learn requests, middleware, authorization, validation and error handling directly. Keep routes thin; business transitions live in feature services. |
| Database | PostgreSQL | Orders, lines, variants, stock and payments have strong relationships. Transactions, constraints and locking are central learning goals. |
| Data access | Drizzle ORM + node-postgres (`pg`), reviewed SQL migrations | Typed queries with visible SQL/schema concepts. Learn joins and transactions instead of treating the ORM as a database substitute. |
| Input validation | Zod at API boundaries | Browser input is untrusted even when the frontend shares TypeScript types. |
| Authentication | Better Auth, database sessions and its Drizzle adapter | Use maintained account/session handling; add our own server-side role and resource-owner checks. Develop with an HTTP-only session cookie and the library's CSRF/origin protections. |
| Client data | Start with `fetch`; add TanStack Query at S03 when caching/invalidation helps | Do not duplicate server stock/order truth in global UI state. Local React state is enough for presentation state initially. |
| Payments | Stripe hosted Checkout in test mode, if sandbox access is available | Learn server-created sessions, verified webhooks, pending states, retries and refunds without collecting card details ourselves. First implement a deterministic fake provider for tests. |
| Scheduled work | pg-boss in the Node backend/worker, sharing PostgreSQL | Durable expiry and reconciliation without introducing Redis. Add the actual jobs at S07/S08, with a startup/restart exercise. |
| Development services | Docker Compose for PostgreSQL; Mailpit for local account-recovery mail | A reproducible database and inspectable development inbox. Running Node directly on Windows is fine. |
| Verification | Vitest; Supertest for HTTP; Playwright for critical browser journeys | Use real PostgreSQL integration tests for transactions/concurrency. Mocks cannot establish last-unit correctness. |
| Delivery | GitHub Actions; Node-capable host + durable PostgreSQL when deployed | Start CI and an early test deployment in S00; add the worker and storage capabilities when needed. Select the host against current limits/budget then. |

Install stable, mutually compatible releases and commit the lockfile at setup; do not copy prerelease install commands blindly. Check Node, Express, auth/ORM adapter, PostgreSQL and job-library compatibility together before the first migration.

React generally recommends a framework for new applications, but explicitly permits a from-scratch setup for learning. My choice of Vite + Express is deliberate for this project's learning goal, rather than a universal recommendation for every shop. [React guidance](https://react.dev/learn/creating-a-react-app).

Drizzle documents PostgreSQL/node-postgres integration and SQL migrations. Better Auth documents both its Express integration and Drizzle adapter. [Drizzle PostgreSQL](https://orm.drizzle.team/docs/get-started/postgresql-new), [Better Auth Express](https://better-auth.com/docs/integrations/express), [Better Auth Drizzle](https://better-auth.com/docs/adapters/drizzle).

### Alternatives worth considering

| Stack | When I would choose it | Tradeoff for this project |
|---|---|---|
| Next.js + TypeScript + PostgreSQL + Drizzle | You chiefly want React framework experience, server rendering and integrated routing/server features. | Fewer separate application boundaries; caching and server/client component concepts add another learning layer. It is a valid alternative, not something to combine with Express by default. |
| Django + PostgreSQL, optionally React + Django REST Framework | Python is already your strongest language or the course expects Python. | Built-in authentication, ORM and admin speed up catalogue management. React plus a Python API means learning/debugging two languages; Django templates are a simpler alternative. |

My default remains **React + Express + PostgreSQL**. I would not choose MongoDB just because a tutorial uses MERN: relational modelling and inventory/order transactions fit our learning objectives particularly well. PostgreSQL provides explicit row-level locking; the application must still design correct transaction boundaries and handle retries/deadlocks. [PostgreSQL locking](https://www.postgresql.org/docs/current/explicit-locking.html).

Next.js is documented in [React's framework guidance](https://react.dev/learn/creating-a-react-app). Django includes authentication and content administration in its core offering. [Django overview](https://www.djangoproject.com/start/overview/).

## Implementation order

Each row is a working vertical slice: database migration → service/API → relevant UI → focused checks → meaningful commit. Do not finish the whole frontend, then the whole backend, then start testing. The existing S00–S14 identifiers are retained so this guide does not create a conflicting second sequence.

| Stage | Build these components, in this order | Working demonstration / exit check | Main lesson |
|---|---|---|---|
| **S00 — runnable foundation** | Set up npm workspaces, TypeScript, React/Vite shell, Express health endpoint, PostgreSQL connection/migrations, synthetic seed data, config validation, error format, logging, CI and development inbox. Decide the demo country/currency/delivery/tax display and record policies. Establish the auth/worker integration approach. | A fresh checkout can start the database, migrate, seed and load a browser page that reads API health. CI runs type checks and initial integration checks. An early test deployment proves the host can run the API and persist data. | Tooling, HTTP, environment configuration, migrations and deployment. |
| **S01 — admin identity and audit** | Auth session foundation → secure one-time admin bootstrap → server-enforced admin role → minimal admin layout → audit records for privileged changes. **F08 → F32.** | An administrator can enter the admin area; anonymous/customer direct API requests fail. No registration request can grant itself admin. | Authentication versus authorization; trust boundaries. |
| **S02 — catalogue and inventory** | Departments → draft products → variants/SKUs/prices → stock adjustments/history → publish/archive. Use seeded local image references initially. **F09 → F10 → F11 → F14 → F13.** | Admin creates a multi-variant product and publishes it; a draft cannot appear in public reads. Stock/price changes are validated and audited. | Relational modelling, CRUD, foreign keys, constraints and exact money. |
| **S03 — public shopping** | Public product/category/detail API → search → sorting/filtering/pagination → wire the corresponding React screens. **F15 → F16.** | A product created in admin appears in the storefront from the database. Archived products disappear; invalid/empty searches and API failures have useful UI states. | API contracts, URL state, queries, indexes and async UI. |
| **S04 — customer accounts** | Customer registration/sign-in/out → recovery mail/reset → protected account shell and ownership rules. Reuse S01's auth foundation. **F01 → F02.** | Create two accounts; neither can read the other's private resources. Expired/replayed reset links fail and sign-out invalidates the session as specified. | Sessions, recovery and owner-based access control. |
| **S05 — durable shopping bag** | Add/change/remove variant quantities → anonymous persistence → account persistence → deterministic sign-in merge. Introduce stable selection identities now. **F18 → F19.** | Refresh preserves a bag; sign-in merges it predictably; invalid quantities fail. Bag data never sets the authoritative price. | Persistence, identity, conflict handling and server-owned data. |
| **S06 — checkout quote and review** | Contact/address validation → configured delivery/tax calculation → server-calculated totals → final review/price-change acknowledgement. **F21.** | Editing a price in browser tools cannot reduce the server total. Stock/price changes before purchase require a refreshed review. | Validation, money, totals and time-of-check problems. |
| **S07 — stock reservation and pending order** | Atomic all-line holds → expiry/release job → immutable order-line/address/price snapshots → durable request identity and checkout retry. **F22 → F23.** | Two buyers race for the last unit: only one succeeds. A multi-line shortage rolls everything back. Retrying one request creates one logical order; expired holds recover after restart. | Transactions, locking, idempotency and background work. |
| **S08 — trustworthy payment/order engine** | Verified event handling → purchase-specific bag cleanup → customer order views → admin order views → full test refunds → reconciliation/late-payment compensation. **F25 → F27 → F28 → F31 → F33 → F26.** | Using server-created test attempts and provider fixtures: invalid, duplicate and out-of-order events do not corrupt orders; captured-but-unfulfillable payments enter refund recovery. Later bag additions survive purchase cleanup. | State machines, asynchronous external systems and compensation. |
| **S09 — expose sandbox checkout** | Hosted Checkout creation/status/retry UI → unpaid cancellation. Enable the storefront payment button only after S08. **F24 → F29.** | A browser completes a test purchase; cancel, decline, reload and duplicate webhook delivery are exercised. A forged success URL cannot mark an order paid. | Integration, pending UI and end-to-end payment flow. |
| **S10 — fulfillment and Core release** | Admin packing/shipping/delivery transitions → tracking display → enforce refund-versus-shipping gates → complete the release demonstration. **F30.** | Demonstrate browse → sign in → bag → quote → test pay → order history → ship/deliver, plus an unfulfilled full-refund path. CI and critical browser flows pass. Document setup and failure recovery. | Lifecycle consistency and delivering a complete system. |
| **S11 — selected account/discovery improvements** | Verification, profile, address book, account closure, secure media uploads, richer attribute filters, stale-bag protection and wishlist. **F03 → F04 → F05 → F07 → F12 → F17 → F20 → F38.** | Choose a feature, satisfy its original acceptance criteria and verify its permissions/errors. Add stock/media/account schema only as the feature needs it. | Richer UX and secure lifecycle management. |
| **S12 — messaging and guest purchasing** | Transactional email → delivery failure/retry → guest checkout and proof-based guest order access. **F43 → F44 → F06.** | Repeated events send one logical notification; guest order links cannot expose another order. Recovery email already exists from S04. | Reliable notifications and access without a normal account. |
| **S13 — after-sales service** | Paid cancellation requests → returns/receipt/inspection → partial refunds. **F34 → F35 → F36.** | Refund allocations cannot exceed the amount paid; returned stock is restored only after the applicable receipt/inspection policy. | Business workflows and financial/physical state separation. |
| **S14 — optional portfolio depth** | Managed homepage, reorder, verified-purchase reviews/moderation, promotions and metrics. **F41 → F37 → F39 → F40 → F42.** | Pick the most useful extension; measure and explain its behaviour. There is no requirement to build all five. | Product tradeoffs, modelling and measurement. |

**The first substantial milestone is S03:** an admin-managed catalogue driving the real storefront. **The complete Core milestone is S10:** a trustworthy sandbox purchase through fulfillment. S11–S14 are optional portfolio depth, not prerequisites for the first release. Prefer verified-purchase reviews and secure image uploads as visible follow-up learning projects, once their dependencies exist.

### Why payments come this late

Checkout needs valid products, an identified buyer, a durable bag, a trusted quote and stock allocation. A payment redirect alone cannot establish any of those. S08 builds the receiving/recovery side first, using fixtures and internally created test attempts linked to expected provider references; S09 then exposes the actual customer flow. Webhook signatures, duplicate handling and delayed/out-of-order events are part of the integration. [Stripe webhooks](https://docs.stripe.com/webhooks).

**Proposed policy adjustment:** use a **30-minute** initial stock hold aligned with the hosted Checkout session. Stripe's timed `expires_at` must be 30 minutes to 24 hours after creation; it also supports manual expiration. The source backlog's 15-minute hold is an earlier proposal. Change that source policy and all affected acceptance fixtures together before S07; do not silently claim the existing backlog already says 30 minutes. Keeping 15 minutes would require manual session expiration and more race/recovery handling. Even aligned holds must handle late payment safely. [Stripe limited inventory](https://docs.stripe.com/payments/checkout/managing-limited-inventory).

### Quality work belongs inside every stage

Apply the [requirements register](REQUIREMENTS_REGISTER.md) alongside each row: role/owner checks, runtime validation, accessible loading/error states, exact money, constraints, diagnostic logs, synthetic fixtures and focused tests. Concurrency tests use separate database connections. External calls do not hold database transactions open; use durable operation identities and resumable recovery.

Keep payment, order, reservation, refund and fulfillment states separate. A retry within a valid frozen hold retains its agreed quote; expiry requires a new review. Successful purchase cleanup removes only the purchased bag selections once. Compensation does not clear the bag. Refund requests block shipping until resolved; unfulfilled full refunds restore consumed stock once, while shipped returns follow receipt/inspection rules.

## Suggested repository shape when coding begins

```text
apps/web/                    React routes and feature UI
apps/api/src/modules/        identity, catalogue, inventory, bag,
                             checkout, orders, payments, fulfillment
apps/api/src/db/             schema, connection and migrations
apps/api/src/jobs/           expiry, provider reconciliation, email
packages/contracts/         public request/response validation schemas
tests/e2e/                  critical browser journeys
compose.yaml                local PostgreSQL and development inbox
```

Keep shared contracts small; database records and secrets must not enter the browser package. Serve `/api` under the same origin in deployment, with Vite proxying it during development. This avoids unnecessary cross-origin session complexity. One Node deployment can serve the built frontend plus API; the worker may be another process from the same codebase.

Port the current UI incrementally and preserve the buildless prototype until replacement routes work. Do not delete or blanket-ignore the current `dist/`: it is presently tracked application source, not disposable build output. Define the new frontend's output/ignore rules when introducing Vite.

Use a meaningful commit for each verified slice. Track source, migrations, synthetic seeds, lockfiles and placeholder-only `.env.example`; exclude real environment files, provider secrets, database volumes/dumps, dependency folders, logs, personal data and local hosting state.

## What the linked tutorial contributes—and what to add

I inspected the video's published description and chapter list, dated 13 July 2020. A transcript export was unavailable; this is a **chapter-based scope comparison**, not a claim to have watched or audited every code segment. [Original tutorial](https://www.youtube.com/watch?v=1_IYL9ZMR_Y).

| Published section | How to use it here |
|---|---|
| React setup (16:30), Firebase setup (18:30), routing (24:20) | Learn the concepts; use current selected tools/docs instead of copying 2020 setup or package APIs. Firebase is an alternative architecture, not an extra required service in this stack. |
| Navigation (46:20), banner (1:47:53), product component (2:04:31) | Useful component decomposition. Our existing storefront already supplies a visual reference. |
| Context/add to basket (2:42:45) | Learn UI state updates; extend to server persistence, sign-in merge and trusted prices in S05–S07. |
| Checkout page (3:34:48), subtotal (4:23:44) | Treat the screen and arithmetic as an introduction; add authoritative quotes, holds, orders and verified sandbox payment in S06–S09. |
| Login page (4:37:37) | A page is one part of identity; implement sessions, role checks, ownership and recovery in S01/S04. |

The published chapters do not establish coverage of admin catalogue management, inventory concurrency, durable orders, trusted payment/refund recovery, fulfillment, testing or deployment recovery. Those are the important additions in this guide; absence from the chapter list is not proof that a topic is never mentioned in the recording.

## Keep the student scope manageable

Use PostgreSQL search/filtering first. Add a specialist search engine only after measuring a specific limitation. Keep a single backend and database; microservices, Kafka, Kubernetes, recommendation ML and independent-seller payouts are later projects with their own learning goals. pg-boss can provide database-backed background work without an additional queue datastore. [pg-boss project](https://github.com/timgit/pg-boss).

If JavaScript fundamentals are new, learn modules, arrays/objects, promises, `async`/`await`, HTTP/JSON and basic SQL while building S00–S03. Then explain and test each slice yourself before moving on. A strong portfolio result is a system whose schema, trust boundaries and failure cases you can explain and demonstrate.
