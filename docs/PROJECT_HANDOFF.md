# Common · Fullstack E-Commerce Platform
## Agent handoff · 21 November 2026

**Resume at S00, the backend foundation.** Common already has a working React storefront, customer account area, and staff console. The student wants to learn how a full purchase works from browser to database to payment provider and back. The first substantial product milestone is S03, when publishing a product in the staff console makes it discoverable in the storefront. The first complete sandbox purchase through fulfillment is S10.

### Open the right project

- Repository: [aspxc1/common-storefront](https://github.com/aspxc1/common-storefront), private, branch `main`. On this machine the checkout is `outputs/common-storefront` inside the chat workspace. Run commands from the checkout containing `package.json`.
- Baseline inspected for this handoff: `e6a938a`, clean working tree before adding this document. `7314eb1` introduced the React UI and `f1894e0` contains the final application fixes. The next two commits recorded validation and publication.
- Preview: [storefront](https://common-everyday-store.biggercherry4.chatgpt.site/) and [screen and state index](https://common-everyday-store.biggercherry4.chatgpt.site/#/preview). The index provides demo shopper/staff sessions and recovery scenarios. The existing public demo was deployed on 14 November with explicit user approval.
- Local baseline: Node 22.12 or later, npm, `npm ci`, then `npm run dev`. Open the URL Vite prints and visit `/#/preview`. Run `npm run check`, `npm test`, and `npm run build`. The static build lands in `build/`.
- Recorded on the application revision: strict TypeScript, 11 demo-model tests, a production build, desktop/mobile browser flows, and independent visual review. The two checkout issues found in review were resolved. The dated report gives the evidence and its limits. [Frontend validation](FRONTEND_VALIDATION.md)

### Product, design, and learning context

The user chose **one retailer selling across many categories**, a portfolio/demo with sandbox payments, and **React + TypeScript**. Amazon supplied the shopping-system reference. Common has its own identity, with Archivo typography, warm paper backgrounds, tomato-red actions, and product photography. Preserve the existing design and its loading, empty, error, unavailable, and recovery states as each screen gains an API. [Product brief](../PRODUCT.md) · [Design system](../DESIGN.md)

The student wants to understand implementation order and design decisions. For each slice, explain one decision, demonstrate its user-visible effect, and exercise a failure case they can reproduce. Impeccable was used for the frontend. ReDerive was installed in the user's Codex environment for optional guided study. The Amazon tutorial comparison in the student guide used published chapters and description. Its transcript was unavailable. [Student implementation guide](STUDENT_IMPLEMENTATION_GUIDE.md)

### Where to connect real data

| Starting point | What the next agent needs to know |
|---|---|
| `src/App.tsx`, `src/pages/`, `src/components/` | Hash routes, screen index, shopping and checkout, customer and admin modules, shared fields, dialogs and bag. Start from each screen's normal entry point. |
| `src/types.ts`, `src/lib/commerce.tsx` | Forms await `run(command)` through `useCommerce()`. This is the seam for introducing HTTP commands and resource-specific reads one feature at a time. |
| `src/lib/engine.ts`, `src/data/`, `tests/commerce.test.ts` | Immutable demo transitions, synthetic fixtures, and executable examples of expected behavior. The complete fixture includes private and staff data. Define separate public, owner-scoped, and staff API responses. |
| Browser persistence | Only bag selections and saved product IDs persist. Accounts, private details, orders, inventory and refunds are simulated in memory. The hosted payment simulation collects no card data. Server ownership, durability, payments and mail all remain open. |

The screen inventory covers the visible effects of **F01–F44**. Use it to find existing UI for a backend feature. Some older plans describe the original plain-JavaScript prototype and a tracked `dist/` directory. The React migration superseded those setup instructions. [Frontend integration handoff](FRONTEND_HANDOFF.md) · [Current README](../README.md)

### Decisions to carry into S00

The student guide proposes one TypeScript backend organized by feature, with Express 5, PostgreSQL, Drizzle and `pg`, Zod validation, and Better Auth database sessions. It proposes Mailpit for local recovery mail, a deterministic fake payment provider for tests, Stripe hosted Checkout in test mode if available, and PostgreSQL-backed jobs with pg-boss when expiry and reconciliation arrive. Backend integration tests would use real PostgreSQL and HTTP requests, with Playwright for critical browser journeys. The backend dependencies and host still need selection and compatibility checks. [Stack rationale and alternatives](STUDENT_IMPLEMENTATION_GUIDE.md)

Record the demo country, currency, shipping and tax display, session and recovery approach, sandbox-provider availability, and where the API, database and eventual worker run. Account-required Core checkout, manual fulfillment and the per-variant bag cap are proposed policies. The backlog proposes a 15-minute hold while the guide and UI demo use 30 minutes. Settle that discrepancy before S07 and update the source decision, tests and fixtures together. [Gate 0 and dependencies](superpowers/plans/2026-11-09-common-backend.md) · [Requirements and decisions](REQUIREMENTS_REGISTER.md)

### First assignment · S00

1. Inspect the current branch and worktree. Run the frontend baseline. Record Gate 0 choices and give the student a small file-level plan for this slice.
2. Add an API package alongside the existing UI, local PostgreSQL, a development inbox, validated environment configuration and a placeholder-only environment example. Document local startup.
3. Add versioned migrations, isolated synthetic seeds and a repeatable setup command. Prove a database write/read and that a seeded record survives an API restart.
4. Expose health and readiness over HTTP. Have the browser read readiness through the API. Stop PostgreSQL to show a controlled unavailable response, then restore it and show recovery. Establish a consistent error response and basic diagnostic logging.
5. Extend CI to start an isolated database, migrate, seed and run a real integration check alongside the existing frontend checks. Record how another developer can reproduce this from a fresh checkout. The planned early test deployment should prove API hosting and persistence once the destination is chosen.

S00 is ready to hand off when the fresh-checkout instructions work, the browser can show database readiness and recovery, and the automated checks reproduce the setup. S01 owns privileged staff sign-in and audit behavior.

### Full implementation order

The table gives the outcome to demonstrate at each stage. The linked full plan contains the per-stage tasks, dependencies, requirements and acceptance evidence. S00–S10 deliver the Core release. Select S11–S14 features by learning goal and prerequisites. [Full backend implementation plan](superpowers/plans/2026-11-09-common-backend.md) · [Stage-by-stage student guide](STUDENT_IMPLEMENTATION_GUIDE.md)

| Stage | Implement | Demonstrate |
|---|---|---|
| S00 · Foundation | API, database, migrations/seeds, configuration, health/readiness, CI and local mail | Fresh checkout reaches the database through the browser and recovers from a database outage. |
| S01 · Staff access | Server sessions, one-time admin bootstrap, role enforcement, audit records | Staff can enter management. Direct anonymous/customer requests are denied. |
| S02 · Catalogue and stock | Departments, draft products, variant SKUs/prices, reasoned stock adjustments, publish/archive | A staff member creates and publishes a multi-variant product. Drafts stay private and changes are audited. |
| S03 · Discovery | Published product/list/detail APIs, search, URL filters, sort and pagination | The S02 product appears in a real shopper search and disappears after archiving. |
| S04 · Customer identity | Registration, sign-in/out, recovery email/reset and ownership checks | Two customers can access only their own resources. A replayed reset link fails. |
| S05 · Durable bag | Variant quantities, anonymous and account bags, stable selection IDs and deterministic merge | Refresh preserves the bag and signing in merges it predictably. |
| S06 · Quote and review | Validate address/delivery and calculate prices, shipping, tax and totals on the server | A modified client price has no effect. A changed quote requires renewed review. |
| S07 · Holds and pending orders | Atomic all-line reservation, frozen order snapshot, retry identity and restart-safe expiry | Two buyers race for the last unit. One succeeds. A shortage on any line rolls back all holds. |
| S08 · Payments and order recovery | Verify provider events, reconcile results, clean up purchased bag selections, expose order views, process full refunds and late captures | Duplicate or out-of-order events are safe, later bag additions survive, and captured but unfulfillable orders enter refund recovery. |
| S09 · Hosted sandbox checkout | Create hosted sessions, wire payment status/retry and unpaid cancellation to the UI | Test payment succeeds, declines and recovers across reload. The success URL alone cannot confirm payment. |
| S10 · Fulfillment and Core release | Packing, shipment, tracking and delivery with refund/shipping exclusion | Demonstrate purchase through delivery and a separate full refund of an unshipped order. |
| S11 · Account and discovery extensions | Verification, profile, addresses, closure, secure media, category facets, stale-bag detection, wishlist | Each selected feature handles its ownership, validation and recovery cases. |
| S12 · Notifications and guests | Transactional mail, delivery retries, guest checkout and order-scoped proof | Retrying sends one logical notification. Guest proof grants access only to its order. |
| S13 · After-sales service | Paid cancellation requests, returns, inspection, receipt and partial refunds | Refunds respect original paid allocations. Only eligible received quantities return to sellable stock. |
| S14 · Portfolio extensions | Homepage collections, reorder, verified-purchase reviews and moderation, promotions, metrics | Demonstrate a selected extension against its original criteria using real backend data. |

### Commerce rules worth preserving

- Store amounts in integer minor currency units. Recalculate quotes on the server. A valid held order keeps its agreed snapshot. An expired hold requires a fresh review.
- Use separate database connections to test competing buyers. Release a reservation exactly once, including after a restart. The browser's eight-second expiry fixture provides a quick UI regression check.
- Treat signed, matched provider results as the payment authority. Keep durable identities for retryable operations and keep external calls outside database transactions. Late captured payments that cannot be fulfilled enter compensation.
- On successful purchase, remove the purchased bag selections once. Preserve additions and re-added items. A compensating refund must leave the bag intact.
- Keep financial, reservation and fulfillment states distinct. A refund request blocks shipping. A verified full refund before fulfillment restores consumed stock once. Shipped returns follow receipt, quantity and condition checks.
- Preserve the pending guest's order reference through the proof flow. Exercise the final-unit expiry and guest pending-order regressions when replacing demo checkout. [Business rules](REQUIREMENTS_REGISTER.md) · [Regression evidence](FRONTEND_VALIDATION.md)

### Requirements and working agreements

The [source backlog](PRODUCT_BACKLOG.md) and its [structured version](backlog.json) contain 72 stories and 11 technical enablers. The [feature inventory](FEATURES.md) groups them into 44 capabilities. The [implementation map](implementation-map.json) traces all 252 acceptance criteria. Use those records when determining whether a feature is complete. The [requirements register](REQUIREMENTS_REGISTER.md) carries the shared security, accessibility, integrity and operational requirements into each stage.

Use meaningful incremental commits in the private repository and push verified work. Check staged paths for secrets, local environment files, database dumps, personal data, dependencies, builds, screenshots and hosting identity. Preserve source, lockfiles, migrations and synthetic seeds. The public preview and private source repository have distinct audiences.

On the user's machine, follow the project AGENTS instructions for Agent Brain retrieval and sourced milestone updates. Use the model-orchestrator skill to select roles when delegating and honor role overrides. A recipient with only the repo can use this handoff and its relative links as the starting context.
