# Common — requirements to carry alongside the features

This register is the requested place for requirements that do not describe a separate product feature. It separates business rules, shared quality/security requirements, engineering enablers and unresolved product/technology decisions. **Set aside for tracking does not mean defer implementation:** the timing column and implementation-stage gates say when each applies.

Read with [FEATURES.md](FEATURES.md), the [implementation plan](superpowers/plans/2026-11-09-common-backend.md) and the original [backlog](PRODUCT_BACKLOG.md). Criterion-level source text and classifications are preserved in [implementation-map.json](implementation-map.json).

## 1. Shared requirements and engineering work

| ID | Requirement | Kind | Priority | Apply when |
|---|---|---|---|---|
| R01 | Authorization and resource ownership | Cross-cutting requirement | P0 | S01 onwards |
| R02 | Credential, session and recovery policy | Cross-cutting requirement | P0 | S01/S04 and every sensitive account change |
| R03 | Accessible and responsive interaction | Quality requirement | P0 | Every feature with UI, starting S01 |
| R04 | Validation, loading and failure recovery | Quality requirement | P0 | Every feature, starting S01 |
| R05 | Input/content/upload security and abuse control | Cross-cutting requirement | P0 | S00 foundation; enforced at each write/query boundary |
| R06 | Transactions, exact money and retry/concurrency correctness | Integrity requirement | P0 | S00 schema through every consequential mutation |
| R07 | Environment isolation, secrets and personal-data minimization | Constraint | P0 | S00 and all integrations/logging |
| R08 | Durable background work and diagnostic recovery | Engineering enabler | P0 | Introduce S00; exercise expiry S07 and provider work S08 |
| R09 | Frontend/backend and module contracts | Engineering enabler | P0 | Before each feature implementation |
| R10 | Risk-based verification and acceptance evidence | Engineering enabler | P0 | Alongside each slice, never only at S10 |
| R11 | Synthetic fixtures and safe demo reset | Engineering enabler | P0 | S00 then extend with each feature |
| R12 | Reproducible setup, delivery and runtime health | Engineering enabler | P0 | S00 and every release |
| R13 | Backup and verified restore | Engineering enabler | P1 | Optional operations exercise after Core; S11/S12 |
| R14 | Measured performance budget | Quality requirement | P1 | Optional benchmark exercise after Core; S11/S12 |

### R01 — Authorization and resource ownership

**Sources:** ACC-06, ACC-05, EN-02. **Timing:** S01 onwards.

Default-deny role checks and owner checks for every private operation, including direct requests; no public role escalation.

**Verification:** Cross-account reads/writes and customer-to-admin requests are rejected at the server boundary.

### R02 — Credential, session and recovery policy

**Sources:** ACC-01, ACC-02, ACC-03, ACC-04, EN-02. **Timing:** S01/S04 and every sensitive account change.

Use a maintained mechanism, safe credential handling, documented expiry/revocation/recovery and generic failures; do not equate UI hiding with authentication.

**Verification:** Reset/replay/expiry/sign-out and sensitive-change tests prove the documented policy.

### R03 — Accessible and responsive interaction

**Sources:** QLT-01. **Timing:** Every feature with UI, starting S01.

Preserve the Common design system; keyboard/focus/labels, useful text feedback and complete narrow-screen actions apply to account/admin screens too.

**Verification:** Each new screen is exercised at narrow width and with keyboard; declared contrast/target-size and form-feedback checks are recorded.

### R04 — Validation, loading and failure recovery

**Sources:** QLT-02. **Timing:** Every feature, starting S01.

Distinguish loading, empty, invalid, forbidden, pending and unavailable states; preserve valid input and recover an existing checkout after a timeout.

**Verification:** Stage-specific invalid-input/timeout checks show a safe next action without secret leakage or a duplicated purchase.

### R05 — Input/content/upload security and abuse control

**Sources:** EN-02. **Timing:** S00 foundation; enforced at each write/query boundary.

Validate inputs and output handling; rate-limit sensitive operations and apply the selected auth mechanism’s CSRF/CORS controls; validate media when uploads are enabled.

**Verification:** Adversarial input, role/identifier manipulation and abuse-limit checks accompany the owning feature.

### R06 — Transactions, exact money and retry/concurrency correctness

**Sources:** EN-03. **Timing:** S00 schema through every consequential mutation.

Use exact money/currency and durable identities; document atomic boundaries, constraints and recovery for order/hold/payment/refund effects.

**Verification:** Last-unit, multi-line atomicity, replay, changed-payload retry, refund limit and restart/crash cases preserve the declared invariants.

### R07 — Environment isolation, secrets and personal-data minimization

**Sources:** EN-01, EN-07. **Timing:** S00 and all integrations/logging.

Sandbox only; separate configuration/data; synthetic identities; no credentials/card data or unnecessary personal data in Git, client bundles or logs.

**Verification:** Configuration and secret/log checks pass and the demo cannot accept live payment credentials.

### R08 — Durable background work and diagnostic recovery

**Sources:** EN-06, EN-07. **Timing:** Introduce S00; exercise expiry S07 and provider work S08.

Persistent identities, bounded retries and restart recovery for expiry, provider reconciliation and later notifications; correlate operator-visible errors without leaking private data.

**Verification:** Stop/restart a worker and interrupt external effects; work resumes without duplicate business effects and unresolved failures remain discoverable.

### R09 — Frontend/backend and module contracts

**Sources:** EN-04. **Timing:** Before each feature implementation.

Specify operation inputs/outputs, ownership, versions/identities, bounded lists and domain errors; document interfaces before splitting work.

**Verification:** Contract fixtures and consumer checks agree; a renamed state/field cannot silently break the frontend or another module.

### R10 — Risk-based verification and acceptance evidence

**Sources:** EN-05. **Timing:** Alongside each slice, never only at S10.

Test consequential ownership/money/stock/retry cases at integration boundaries and prove the customer/admin journey with the selected sandbox provider.

**Verification:** Each stage exits with its named test/demo evidence; a mocked happy path cannot substitute for actual sandbox verification.

### R11 — Synthetic fixtures and safe demo reset

**Sources:** EN-08. **Timing:** S00 then extend with each feature.

Version useful demo data and isolated reset steps; fixtures cover variants, shortages, pending/failed and compensated payments.

**Verification:** A fresh checkout can reproduce each named scenario without affecting another environment.

### R12 — Reproducible setup, delivery and runtime health

**Sources:** EN-10. **Timing:** S00 and every release.

Document setup/migration/seed/run/check steps; automate checks, preserve durable data over restarts and define health/readiness and recovery.

**Verification:** A clean environment runs the walkthrough, missing configuration fails visibly and a restart preserves recorded orders/stock.

### R13 — Backup and verified restore

**Sources:** EN-09. **Timing:** Optional operations exercise after Core; S11/S12.

Back up durable state and prove restore in a separate isolated environment, including recovery of unresolved provider operations.

**Verification:** Restore and representative record/stock consistency checks succeed; merely creating a backup is insufficient.

### R14 — Measured performance budget

**Sources:** EN-11. **Timing:** Optional benchmark exercise after Core; S11/S12.

Use a declared dataset/environment/concurrency and record measured limits rather than inventing throughput claims. Core query bounds are separately mandatory under F16/B13; this P1 exercise does not postpone them.

**Verification:** A reproducible benchmark records measurements against chosen targets; bounded listing remains mandatory in Core.

## 2. Business rules attached to features

These define correct behaviour of existing features; they are not extra feature tickets. Proposed values remain proposals from the source backlog until accepted. In particular, the 15-minute stock hold, cap of 9, USD delivery examples and single-region/account-based checkout baseline were not newly confirmed by this plan.

### B01 — Single retailer and sandbox-only purchasing

**Source decisions:** D01, D02. **Applies to:** F08, F24, F26, F33.
**Source stories/enablers:** ACC-10, CHK-01, PAY-01. Exact criteria are linked in the structured map.

One store, multiple categories, synthetic demo activity and no real customer charges.

### B02 — Sellable variants and monetary representation

**Source decisions:** D03, D15, D18. **Applies to:** F11, F14, F15, F18, F21.
**Source stories/enablers:** CAT-04, CAT-07, CAT-08, BAG-01, BAG-04, CHK-03, INV-01, ORD-06, ADM-02, ADM-05, ADM-06, ENG-02, ENG-04. Exact criteria are linked in the structured map.

Every sellable combination has a unique SKU/default variant. Use the declared one currency and exact minor units; positive P0 amounts meet provider minima.

### B03 — Publication and existing holds

**Source decisions:** D09, D15. **Applies to:** F09, F10, F13, F15, F16, F17, F41.
**Source stories/enablers:** CAT-01, CAT-02, CAT-03, CAT-07, CAT-08, CHK-05, ADM-01, ADM-02, ADM-03, ADM-04, ADM-06, ENG-01, ENG-02, ENG-05. Exact criteria are linked in the structured map.

Drafts are private; archiving blocks fresh purchase but honors existing frozen checkout holds until expiry. Historical order content remains.

### B04 — Bag quantities, merging and ownership transitions

**Source decisions:** D11. **Applies to:** F18, F19, F20.
**Source stories/enablers:** BAG-01, BAG-02, BAG-04, BAG-05, CHK-01, ENG-01. Exact criteria are linked in the structured map.

The proposed cap is 9 per variant. Matching variants merge once under stock/cap policy with explicit reductions; signing out cannot reveal the private merged bag.

### B05 — Quote consent, frozen snapshots and retry lifetime

**Source decisions:** D07, D08, D09. **Applies to:** F21, F23, F24, F29, F40.
**Source stories/enablers:** CHK-03, CHK-04, CHK-05, PAY-01, PAY-03, PAY-04, ORD-01, ADM-05, ADM-06, ENG-04. Exact criteria are linked in the structured map.

Fresh checkout revalidates current data. A resolved declined retry within a valid original hold uses its frozen price/publication grant; expiry requires a fresh review.

### B06 — Stock availability and one final reservation effect

**Source decisions:** D07, D14. **Applies to:** F14, F22, F23, F25, F26, F30, F33, F35.
**Source stories/enablers:** BAG-07, INV-01, INV-02, INV-03, INV-04, PAY-02, PAY-04, PAY-06, ORD-01, ORD-04, ADM-02, ADM-06, ADM-10, RET-03, ENG-02. Exact criteria are linked in the structured map.

Available = on-hand minus active reservations. No hold for ordinary bags. All lines reserve atomically; valid confirmation consumes once; expiry/release does not add physical stock.

### B07 — Trusted payment/refund state and safe repeated effects

**Source decisions:** D12, D14, D18. **Applies to:** F23, F24, F25, F26, F29, F33, F36, F43, F44.
**Source stories/enablers:** BAG-07, INV-02, INV-03, PAY-01, PAY-02, PAY-03, PAY-04, PAY-05, PAY-06, ORD-01, ORD-02, ORD-04, ADM-08, ADM-10, RET-01, RET-04, ENG-04, ENG-06, COM-01, COM-02, COM-03, QLT-02, QLT-03. Exact criteria are linked in the structured map.

Browser redirects are not payment proof. Verify provider environment/order/amount/currency; one active attempt and stable business identities prevent duplicate or backwards effects.

### B08 — Bag selection provenance after confirmation

**Source decisions:** D19. **Applies to:** F18, F19, F20, F21, F23, F25, F27.
**Source stories/enablers:** BAG-01, BAG-02, BAG-05, BAG-06, BAG-07, PAY-02, PAY-04, PAY-06, ORD-01, ORD-04. Exact criteria are linked in the structured map.

Only a confirmed purchase with valid allocation removes its reviewed selections once. Preserve later added/re-added selections; late-capture compensation and unpaid failures clear nothing.

### B09 — Refund, fulfillment and physical restock

**Source decisions:** D12, D13, D14. **Applies to:** F26, F29, F30, F33, F34, F35, F36.
**Source stories/enablers:** INV-03, PAY-06, ORD-02, ORD-04, ORD-05, ADM-08, ADM-10, RET-01, RET-02, RET-03, RET-04, ENG-04, ENG-06, COM-02. Exact criteria are linked in the structured map.

Refund request blocks shipping. Confirmed full refund cancels an unfulfilled order and restores only previously consumed units once. Failed/unknown refund stays blocked; shipped returns need receipt/inspection.

### B10 — Historical snapshots and private order access

**Source decisions:** D04, D08, D14. **Applies to:** F05, F06, F07, F23, F28, F31, F33, F37.
**Source stories/enablers:** ACC-08, ACC-09, ACC-10, CHK-01, CHK-02, CHK-04, ORD-01, ORD-02, ORD-03, ORD-06, ADM-02, ADM-03, ADM-04, ADM-05, ADM-06, ADM-07, ADM-10, RET-04, ENG-03, ENG-06, COM-01, QLT-03. Exact criteria are linked in the structured map.

Order descriptions, prices, contact/address and totals are immutable snapshots; owners or specifically authorized actors alone see private details.

### B11 — Optional policies needing refinement when selected

**Source decisions:** D10, D13, D16, D18. **Applies to:** F03, F04, F06, F07, F34, F35, F36, F38, F39, F40, F43, F44.
**Source stories/enablers:** ACC-07, ACC-08, ACC-10, RET-01, RET-02, RET-03, RET-04, ENG-03, ENG-04, COM-01, COM-02, COM-03, QLT-03. Exact criteria are linked in the structured map.

Before the relevant P1/P2 feature, settle verification/guest access/retention, eligibility windows, review rules, notification limits and coupon usage/discount/refund allocation.

### B12 — Configured delivery, region and demo tax treatment

**Source decisions:** D03, D05, D06. **Applies to:** F05, F06, F21, F23, F40.
**Source stories/enablers:** ACC-09, CHK-02, CHK-03, ENG-04. Exact criteria are linked in the structured map.

Proposed baseline is one demo country and currency, manual standard delivery, USD sample $5/free from $100 if USD is retained, and explicit tax-not-calculated disclosure.

### B13 — Consistent, bounded list queries

**Source decisions:** No separate policy decision; derived from the source criteria below. **Applies to:** F09, F15, F16, F17, F28, F31.
**Source stories/enablers:** CAT-02, CAT-03, CAT-04, CAT-05, CAT-06, CAT-08, ORD-03, ADM-07, EN-11. Exact criteria are linked in the structured map.

Use managed source data, explicit price/filter boundaries, deterministic secondary order, documented default/maximum page size and consistent result counts. Public discovery and private order lists are bounded in Core, before optional performance benchmarking.

## 3. Original engineering-enabler reconciliation

| Source enabler | Title | Register destination |
|---|---|---|
| EN-01 | Separate environments and protect secrets | R07 |
| EN-02 | Secure authentication, requests and uploads | R01, R02, R05 |
| EN-03 | Preserve transactional data integrity | R06 |
| EN-04 | Document the frontend/backend contract | R09 |
| EN-05 | Test the consequential failure paths | R10 |
| EN-06 | Recover background work after interruption | R08 |
| EN-07 | Make failures diagnosable | R07, R08 |
| EN-08 | Provide repeatable demo data and reset | R11 |
| EN-09 | Back up and restore durable state | R13 |
| EN-10 | Deliver a reproducible application | R12 |
| EN-11 | Define and check a modest performance budget | R14, B13 |

EN-07’s diagnostic logging is shared engineering work; the actual operator payment-exception and notification-retry capabilities are still F26 and F44. The same distinction holds between background-job reliability (R08) and the stock-expiry/reconciliation behaviour it runs (F22/F26). Backup/restore remains a selected P1 operator exercise, not an invented storefront feature.

## 4. Source product decisions and decision timing

| Decision | Original status | When to settle / apply |
|---|---|---|
| D01 — Seller model | Confirmed | Fixed scope for this plan |
| D02 — Payment scope | Confirmed | Fixed scope for this plan |
| D03 — Currency and region | Proposed; decide before CHK-02/03 | Before quote/provider integration (S06–S08) |
| D04 — Checkout identity | Proposed | Apply the source baseline; refine before its owning feature |
| D05 — Delivery policy | Proposed | Before quote/provider integration (S06–S08) |
| D06 — Tax and legal scope | Proposed demo boundary | Before quote/provider integration (S06–S08) |
| D07 — Stock and checkout lifetime | Proposed; document before INV-02 | Define in contracts before S05–S07 |
| D08 — Price commitment | Proposed | Define in contracts before S05–S07 |
| D09 — Archiving during a hold | Proposed | Define in contracts before S05–S07 |
| D10 — Account mechanism and password policy | Open implementation decision | Gate 0 / S00 before a stack-specific code plan |
| D11 — Quantity and bag merge policy | Proposed | Define in contracts before S05–S07 |
| D12 — Late/uncertain payment | Proposed | Before enabling result/refund handling in S08 |
| D13 — Cancellation and returns | Proposed | Core refund rule in S08; refine eligibility before S13 |
| D14 — Refund versus inventory | Proposed | Before enabling result/refund handling in S08 |
| D15 — Catalogue media and variants | Proposed | Apply the source baseline; refine before its owning feature |
| D16 — Messaging and personal data | Proposed | Development email for recovery in S04; order messages in S12 |
| D17 — Technology choices | Intentionally open | Gate 0 / S00 before a stack-specific code plan |
| D18 — Free orders and payment minima | Proposed | Before quote/provider integration (S06–S08) |
| D19 — Bag after payment | Proposed | Define in contracts before S05–S07 |

The original text of every decision remains in `backlog.json` and `PRODUCT_BACKLOG.md`; this document does not silently replace it. The implementation map records source hash so changes can be detected. Real-money operations, independent sellers, international/multi-currency fulfillment and other original exclusions remain outside scope.

## 5. How to use this register

For each selected feature: read its source stories; attach the relevant B/R IDs; turn those constraints into tests or review checks in that feature’s task; record stage exit evidence. Foundational work may be introduced once, but its enforcement must accompany every new operation. Never create a final “security/accessibility sprint” as a substitute for implementing those controls where the feature is built.
