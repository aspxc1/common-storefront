# Common Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This is a feature-level sequencing plan; first complete Gate 0 and derive stack-specific files, interfaces and test commands before executing application changes.

**Goal:** Replace the Common prototype’s simulated/local shopping authority with a complete single-retailer, multi-category sandbox ecommerce backend, then add selected later features.

**Architecture:** Proposed baseline: one backend application with feature-oriented modules and one transactional datastore; an adapter for hosted test payments and a durable scheduled-work mechanism for expiry/reconciliation. Keep business state changes within explicit transaction boundaries and durable external-operation identities. These are proposed implementation boundaries, not a request for microservices or an additional production queue service.

**Tech Stack:** Current frontend is plain HTML/CSS/JavaScript. Backend language/framework, datastore engine, authentication implementation, provider, worker mechanism and hosting are not selected. Gate 0 makes those choices before a file-level implementation plan; no imaginary library versions, commands or estimated dates are asserted here.

**Spec:** [PRODUCT_BACKLOG.md](../../PRODUCT_BACKLOG.md), [backlog.json](../../backlog.json), [FEATURES.md](../../FEATURES.md), [REQUIREMENTS_REGISTER.md](../../REQUIREMENTS_REGISTER.md), [implementation-map.json](../../implementation-map.json).

## Global constraints

- Confirmed scope: one retailer, multiple categories, student portfolio/demo and sandbox payments only.
- Keep the original Common design system and distinguish already-rendered UI from missing backend/account/admin capabilities.
- Preserve original P0/P1/P2 scope. Apply shared requirements during implementation, not as a postponed feature phase.
- Use the source decision defaults as explicit proposals; settle affected policy choices before their stage.
- A feature is complete only when its original story criteria and attached rules hold through the implemented UI/backend path.
- Documentation planning is complete here; no backend implementation is implied or authorized by the document itself.

## Review focus

| Failure class | Required outcome | Owning stage |
|---|---|---|
| A second account/forged role or resource ID | Server denies private/admin access; public catalogue remains public | S01/S04/S05 and every new private feature |
| Last-unit race or one short line in a larger checkout | One valid all-or-nothing allocation; no negative stock, orphan payable order or repeated release | S07 |
| Network retry, duplicate/out-of-order event or forged success URL | Same logical purchase, no duplicate/regressed effects, trusted confirmation only | S07–S09 |
| Paid after expiry, refund failure or simultaneous shipping/refund | No unfulfillable confirmation; a visible compensating refund or blocked recoverable exception; correct physical stock | S08–S10 |
| Cart edit/remove/re-add while payment is pending | Only confirmed purchased selections removed once; later additions survive and compensated captures clear nothing | Selection identity in S05/S07, behaviour proved S08/S09 |

## Gate 0 — make the implementation choices before coding

Record these as explicit project decisions and update any affected source policies. The work below is not blocked for planning purposes, but a code executor must not guess them silently.

| Choice | Required answer | Why it changes implementation |
|---|---|---|
| Backend language/framework and datastore | Maintained stack you can run/debug, with a documented way to enforce transactions and unique identities | Determines concrete paths, migrations, transaction semantics and test runner |
| Authentication and recovery transport | Maintained account/session mechanism and a development inbox | Determines bootstrap, session revocation, reset/verification integration and CSRF/CORS approach |
| Sandbox payment provider and method | Test-only provider, supported currency/minimum, hosted flow and verified event/refund/status interfaces | Determines signature verification, retry/expiry matching, asynchronous state and test fixtures |
| Country, currency, delivery and demo tax display | One coherent configured demo set; decide whether the USD prototype rules are retained | Determines address fields, exact monetary arithmetic and quote fixtures |
| Worker/host model | Where durable data persists and how scheduled expiry/reconciliation resumes after restart | Determines deployment setup and recovery testing without requiring microservices |
| Product policies | Confirm/refine D04–D09/D11–D14/D18/D19 when their stage begins | Locks checkout, reservation, refund and bag behaviour before implementation |

## Proposed module responsibilities and data boundaries

These are logical boundaries. Actual paths/extensions follow the chosen stack. Add a module only when its owning stage arrives; a module is not a separately deployed service.

| Module | Responsibility / owned concepts | Introduce |
|---|---|---|
| identity | Customer/admin identity, sessions, recovery, verification and profile/address controls | S01; customer flows S04 |
| catalogue | Departments, drafts, products, variants/prices/media, publication and public discovery | S02–S03 |
| inventory | On-hand balance/adjustments, available quantity, holds and their final effects | Balance S02; holds S07 |
| cart | Anonymous/account ownership, lines/selection identities, revision/merge and purchase reconciliation | S05 |
| checkout | Address/rate validation, server quote, consent and logical checkout identity | S06–S07 |
| orders | Immutable order/line/address/totals snapshots and customer/admin views | S07–S08 |
| payments | Provider attempt/event/refund records, adapters and reconciliation | Boundary S00; behaviour S08–S09 |
| fulfillment / returns | Manual shipping/delivery then optional service cases and physical receipt | S10 / S13 |
| operations | Audit read/write, durable work identities, diagnostics and runtime procedures | Foundation S00–S01 |
| notifications | Shared development transport first; later durable transactional messages/delivery control | Transport S00/S04; feature S12 |
| later modules | Saved items, reviews, promotions, merchandising, reporting | Only when corresponding P1/P2 work is selected |

### Interface/data decisions that must precede the dependent code

- Before S03: product/variant identifiers, published-list query shape, deterministic sort/page strategy, money representation and domain-error envelope.
- Before S05: anonymous/account association, merge identity, bag revision and selection provenance. A plain variant ID plus mutable quantity is insufficient unless the chosen model can still prove BAG-07’s remove/re-add case.
- Before S06/S07: quote identity/expiry, reviewed bag selections, exact total/address snapshot, checkout request identity and atomic hold/order ownership.
- Before S08: independent order/payment/refund/fulfillment states; provider-event/external-operation identities; trusted amount/currency/environment comparison; confirmation versus compensation outcomes.
- Before S09: the frontend status contract and retry/cancel behaviour. A browser “success” route only renders server state.
- Before S12/S13/S14: guest access proof, return/refund allocations and promotion usage/zero-total policy if selected.

## Ordered delivery map

| Stage | Deliverable | Features in build order |
|---|---|---|
| S00 · Core | Choose the backend boundaries and establish a runnable foundation | Foundation / decisions (no invented product feature) |
| S01 · Core | Admin access and audit foundation | F08 → F32 |
| S02 · Core | Catalogue authoring, variants, prices and stock | F09 → F10 → F11 → F14 → F13 |
| S03 · Core | Connect product discovery to the backend | F15 → F16 |
| S04 · Core | Customer identity and account recovery | F01 → F02 |
| S05 · Core | Durable shopping bags and sign-in transition | F18 → F19 |
| S06 · Core | Server quote and final checkout review | F21 |
| S07 · Core | Atomic reservation and durable pending order | F22 → F23 |
| S08 · Core | Verified financial results and recovery before public payment | F25 → F27 → F28 → F31 → F33 → F26 |
| S09 · Core | Enable the customer-facing sandbox purchase | F24 → F29 |
| S10 · Core | Manual fulfillment and core release demonstration | F30 |
| S11 · P1 | Optional account, discovery and media depth | F03 → F04 → F05 → F07 → F12 → F17 → F20 → F38 |
| S12 · P1 | Optional messaging and guest purchasing | F43 → F44 → F06 |
| S13 · P1 | Optional cancellation and returns service flows | F34 → F35 → F36 |
| S14 · P2 | Optional merchandising and growth | F41 → F37 → F39 → F40 → F42 |

S00–S10 form the Core release. S11–S14 describe all later features, but only selected ones need implementation. Later stages may be chosen independently when their feature prerequisites already hold. The exact ordering of optional features is a learning/product decision, not a promise to implement all of them.

## Stage work packages and exit checks

For each task below, use this implementation cycle after Gate 0: first pin the named outcome with an appropriate failing test, implement the smallest complete change, verify the outcome through the real boundary, wire the UI, and make a focused commit. Every stage’s exit evidence is required; a checked box in this planning document is not a test result.

### S00 — Choose the backend boundaries and establish a runnable foundation (Core)

**Features:** Foundation; no new shopper capability.
**Attached register requirements:** R02, R05, R06, R07, R08, R09, R10, R11, R12.

- [ ] Record the implementation decisions listed under Gate 0 below. Treat existing proposed business defaults as the planning baseline, not as newly approved product commitments.
- [ ] Create the selected backend’s configuration, migration, test and contract-documentation entry points; establish one transactional store and a maintained authentication mechanism.
- [ ] Add synthetic catalogue/customer/admin fixtures, test-provider adapter interfaces, a development email transport for account recovery and isolated configuration.
- [ ] Make a clean checkout start and verify a datastore round trip; add checks and basic health/readiness early, before feature work.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** A second developer follows documented setup to run the app, migrate/seed an isolated demo and execute a basic test; no live credentials are accepted.

### S01 — Admin access and audit foundation (Core)

**Features:** F08, F32
**Attached register requirements:** B01, R01, R02, R03, R04, R05, R07, R08, R09, R10, R12.

- [ ] Implement/prove admin bootstrap and session access using the shared identity mechanism.
- [ ] Implement the protected management-history writer/read view and attach it to consequential commands from this point onward.
- [ ] Verify ordinary registration/request fields cannot create an admin and a customer cannot access admin operations.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** A seeded admin enters the new admin shell; a customer/anonymous request is denied; the first test management event is attributable and not editable through normal commands.

### S02 — Catalogue authoring, variants, prices and stock (Core)

**Features:** F09, F10, F11, F14, F13
**Attached register requirements:** B01, B02, B03, B05, B06, B10, B13, R01, R03, R04, R05, R06, R09, R10, R11.

- [ ] Implement department commands, then draft products and validated seeded image references.
- [ ] Implement option combinations/default SKU, price rules and reasoned stock adjustments; record changes in F32.
- [ ] Implement publication/unpublication/archiving after its minimum content, price and stock-state dependencies exist.
- [ ] Add admin forms for those commands and tests for duplicate SKUs/options, invalid prices, draft visibility and stock adjustments.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** An admin creates a two-variant product, prices/stocks it and publishes it; an invalid publication fails and historical/audit data survive archive.

### S03 — Connect product discovery to the backend (Core)

**Features:** F15, F16
**Attached register requirements:** B02, B03, B13, R03, R04, R05, R09, R10, R12.

- [ ] Implement bounded published-product/detail/department queries and show availability derived from on-hand minus holds.
- [ ] Replace the prototype’s local product/department arrays with a small catalogue adapter; preserve the Common rendering and existing routes.
- [ ] Compose search, department/price filtering, stable sort and paging in the same authoritative query path.
- [ ] Verify empty/unavailable/error states and combined URL-driven discovery using the synthetic catalogue.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** Existing home/catalogue/product screens render backend data; combined search/filter/sort/page produces correct results and no draft leakage.

### S04 — Customer identity and account recovery (Core)

**Features:** F01, F02
**Attached register requirements:** R01, R02, R03, R04, R05, R07, R09, R10.

- [ ] Implement customer registration/session/sign-out flows using the existing identity foundation; keep admin provisioning separate.
- [ ] Build missing account screens and return-to-intended-route handling without discarding current browser selections.
- [ ] Implement development-inbox recovery, expiring one-use reset proof and session invalidation.
- [ ] Exercise generic failures, session expiry, recovery replay and cross-account access checks.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** A customer registers, survives refresh, signs out and recovers access using the development inbox; previous credentials/sessions are rejected after reset.

### S05 — Durable shopping bags and sign-in transition (Core)

**Features:** F18, F19
**Attached register requirements:** B02, B04, B08, R01, R03, R04, R05, R06, R07, R09, R10.

- [ ] Implement anonymous/account bag ownership, exact variant lines, quantity mutations and server-derived totals.
- [ ] Implement one-time sign-in merge and cross-device account persistence; keep private account contents out of the signed-out browser bag.
- [ ] Introduce bag revision and selection identity/provenance now, so later checkout can distinguish purchased selections from additions or remove/re-add operations.
- [ ] Replace browser-only bag authority with the cart adapter; retain only the chosen opaque association/cache locally and test reload/merge/ownership/invalid quantities.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** A visitor bags two different variants, signs in, merges once and resumes on another device; sign-out cannot expose private selections.

### S06 — Server quote and final checkout review (Core)

**Features:** F21
**Attached register requirements:** B01, B02, B03, B04, B05, B08, B10, B12, R01, R03, R04, R05, R06, R07, R09, R10.

- [ ] Define quote identity, expiration and the exact monetary/address snapshot in the contract.
- [ ] Implement supported-country contact/address validation and server-owned subtotal, configured delivery and disclosed demo tax treatment.
- [ ] Wire the existing checkout form to a quote/review flow with explicit re-review after changed priced input, stock, price or publication state.
- [ ] Test manipulated totals/currency, unavailable items, unsupported destinations and quote expiry. Do not enable a provider payment button yet.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** The UI shows a server quote for a known bag/address; tampering cannot lower it and every changed/expired input follows the review policy.

### S07 — Atomic reservation and durable pending order (Core)

**Features:** F22, F23
**Attached register requirements:** B04, B05, B06, B07, B08, B09, B10, B12, R01, R03, R04, R06, R08, R09, R10, R12.

- [ ] Implement the inventory reservation transitions and persistent scheduled expiry/cleanup, including restart-safe retry.
- [ ] Implement one logical checkout command that revalidates the reviewed quote, reserves all lines and records the frozen order plus request identity consistently.
- [ ] Use the bag selection identity from S05 in the order snapshot; a retry of the same intent returns that same pending order/hold.
- [ ] Prove last-unit contention, a multi-line shortage with no partial hold/order, changed-payload key reuse, repeat expiry and a crash/restart boundary.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** Concurrent last-unit checkout creates one payable hold; same-request retry returns the same durable order; cleanup after restart restores availability once. Provider-facing purchase is still disabled.

### S08 — Verified financial results and recovery before public payment (Core)

**Features:** F25, F27, F28, F31, F33, F26
**Attached register requirements:** B01, B05, B06, B07, B08, B09, B10, B13, R01, R03, R04, R05, R06, R07, R08, R09, R10, R12.

- [ ] Implement the provider verification adapter/event ledger and paid-order transition using controlled provider fixtures. Arrange a server-created test attempt linked to the pending order and expected provider reference; valid success consumes an active hold and confirms the order once.
- [ ] Implement post-confirmation bag reconciliation and customer order detail/history, preserving later additions and compensating late captures without bag removal.
- [ ] Build the protected admin order/exception queue, full-refund request/result handling and explicit failed-refund resolution; block shipping before issuing a refund request.
- [ ] Implement scheduled/manual provider reconciliation and late-capture compensation using the refund capability, with retryable durable external effects.
- [ ] Run verified/invalid/replayed/out-of-order fixtures and provider test-mode refund/reconciliation checks. Fixtures may create a controlled provider test payment independently of the public storefront.
- [ ] Keep the storefront payment entry disabled until these result, compensation and ownership checks pass.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** A verified fixture confirms one order, consumes stock and removes only its purchased selections. A late capture after expiry refunds without confirming/removing the bag or inventing stock. A failed refund stays blocked and recoverable.

### S09 — Enable the customer-facing sandbox purchase (Core)

**Features:** F24, F29
**Attached register requirements:** B01, B05, B06, B07, B08, B09, B10, R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R12.

- [ ] Implement hosted/test payment creation from the frozen server order, reuse/resolution of active attempts and a real processing-status screen.
- [ ] Replace the prototype’s submit-to-confirmation shortcut with server/provider state; connect confirmation to customer order details.
- [ ] Implement declined retry inside the original hold and fresh checkout after expiry; resolve/cancel the provider attempt before definitive unpaid cancellation.
- [ ] Run actual provider-supported sandbox success, decline, pending/abandonment and cancellation-versus-success cases end to end.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** The customer completes one real sandbox provider flow; browser URL forgery, refresh and double submission cannot create a paid order or second purchase. Unpaid cancellation and expiry have correct stock/bag outcomes.

### S10 — Manual fulfillment and core release demonstration (Core)

**Features:** F30
**Attached register requirements:** B01, B06, B07, B08, B09, B10, R01, R03, R04, R05, R06, R08, R10, R11, R12.

- [ ] Implement staff shipping/delivery and optional validated tracking details; reuse order detail for the customer-facing status.
- [ ] Make shipping versus refund/cancellation a guarded transition and prove only one conflicting operation can win.
- [ ] Finish stage-local keyboard/mobile/error checks across every new account/admin/order screen, not only the original storefront.
- [ ] From a clean setup, demonstrate catalogue authoring, discovery, sign-in merge, quote/hold, sandbox purchase, customer history, fulfillment, refund and late-payment compensation.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** All Core features and their attached rules pass their story criteria; required controls have been applied throughout. This is the first complete sandbox MVP, not a live-commerce approval.

### S11 — Optional account, discovery and media depth (P1)

**Features:** F03, F04, F05, F07, F12, F17, F20, F38
**Attached register requirements:** B02, B03, B04, B06, B07, B08, B10, B11, B12, B13, R01, R02, R03, R04, R05, R06, R07, R10, R13, R14.

- [ ] Choose a coherent P1 bundle; do not start all enhancements at once. Email verification precedes replacement-email settings, and closure needs a settled retention policy.
- [ ] Add saved addresses and saved products with one-time browser-favorite import and unavailable-item handling.
- [ ] Add validated media uploads and category facets using existing catalogue boundaries.
- [ ] Add explicit stale-bag edit UI while retaining core reviewed-checkout concurrency protections; re-run ownership and checkout regression cases.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** Each selected enhancement has a user-visible demonstration and leaves the complete Core flow intact. Unselected P1 features remain deferred.

### S12 — Optional messaging and guest purchasing (P1)

**Features:** F43, F44, F06
**Attached register requirements:** B01, B05, B07, B08, B09, B10, B11, B12, R01, R02, R03, R04, R05, R07, R08, R10, R13, R14.

- [ ] Extend the account-recovery development email transport into durable order/status notifications and an operator delivery/retry view.
- [ ] Introduce guest identities and order-scoped access proof; keep them separate from account resources and require proof before attaching a guest order.
- [ ] Reuse quote, stock, payment, bag and order state handling rather than building a second checkout implementation.
- [ ] Exercise duplicate notification scheduling, delivery failure, guest order guessing and unsafe email-only account linking; complete the deferred restore/benchmark exercises when selected.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** A guest completes the same sandbox lifecycle and proves access only to that order; a failed email can be retried without repeating payment/stock effects.

### S13 — Optional cancellation and returns service flows (P1)

**Features:** F34, F35, F36
**Attached register requirements:** B06, B07, B09, B10, B11, R01, R03, R04, R06, R08, R09, R10.

- [ ] Implement paid cancellation cases on the existing refund/fulfillment state transitions.
- [ ] Implement delivered-line return requests, decisions and physical receipt/condition records, then add partial refund allocations.
- [ ] Keep return authorization, received quantity, restock and refund state separate; test concurrent shipping/cancellation and combined refund limits.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** A returned damaged item does not become sellable; an inspected resaleable quantity restocks once and refunded money uses original paid allocations.

### S14 — Optional merchandising and growth (P2)

**Features:** F41, F37, F39, F40, F42
**Attached register requirements:** B02, B03, B05, B07, B09, B10, B11, B12, R01, R03, R04, R05, R06, R09, R10, R14.

- [ ] Start with managed homepage collections or reorder, then purchase-based reviews/moderation if useful.
- [ ] Before codes, settle minimum/zero-total handling, usage reservation/release and original discount allocation for partial refunds. Extend quote/order/refund contracts together.
- [ ] Add metrics from authoritative order/payment/refund data and a known expected fixture; never count retries as additional sales.
- [ ] If prioritizing coupons or metrics ahead of their listed dependencies, explicitly split/refine those dependencies and update this plan first.
- [ ] Run the stage’s named failure cases and the regression checks for previously connected shopping capabilities.
- [ ] Record evidence and commit the self-contained working increment without secrets, caches or runtime state.

**Exit evidence:** Selected stretch capabilities preserve the Core lifecycle and produce the declared outcomes; unselected growth features are not part of MVP completion.

## Important sequencing adjustments from the earlier backlog roadmap

- The previous M1–M5 were product milestones. This plan adds implementation detail without changing their Core scope.
- Management audit/security foundations start before the first admin mutation, rather than appearing only near the end because their user story was listed in a later product milestone.
- Selection provenance starts when bags are designed, rather than being retrofitted after payment.
- Verified result handling, full refunds and reconciliation are in place before the storefront exposes a hosted-payment entry point. Controlled provider fixtures/test payments let those capabilities be verified without a circular dependency on public checkout.
- Account ownership, accessible UI, error recovery, durable jobs and test coverage accompany their features; they are not extra product modules scheduled after the happy path.

## Core release acceptance

From a fresh documented environment: an admin creates/publishes stocked variants; a visitor discovers and bags them; a customer signs in/merges without duplication; the backend quotes/reserves/snapshots; one real sandbox purchase confirms and reconciles the bag; customer history and staff fulfillment work. Then demonstrate last-unit contention, failed/expired/late/replayed payment, failed refund recovery, interrupted background work, cross-account denial and the original mobile/keyboard journey. All P0 source criteria and attached requirements still apply; the shortened demonstration is not a substitute for them.

No live-money readiness, legal compliance, workload throughput or delivery-time estimate is implied. Exact task files, function signatures, commands and estimates are produced only once Gate 0 settles the stack. Do not start product implementation merely because a feature-level sequence exists.
