# Common frontend completion

## Brief and decisions

User request: create the missing screens and states with Impeccable, preserve the Common identity, polish where needed, and deliver a practically ready frontend for later backend integration. React + TypeScript was explicitly selected on 14 November 2026. The single-retailer, multiple-category, sandbox scope remains.

This is a code-led extension of the established design: Archivo, warm paper, tomato red, open photographic product grids, square controls and fine rules. Shopping stays expressive; account/admin surfaces prioritize clear tasks and restrained density. No replacement identity or new commercial claims. Existing DESIGN.md remains authoritative.

## Architecture

Vite/React/TypeScript with hash routing, reusable accessible primitives, feature-oriented pages, and typed demo state/actions. Hash routing keeps static hosting and old links working. All identity, inventory, financial and fulfillment actions remain simulated; UI guards are not backend authorization. Only bag selections/favorite IDs persist locally. Never persist passwords, contact/address inputs or payment details. No real card collection or messages sent.

## Ordered work and verification

- [ ] Foundation: types, catalogue fixtures, immutable demo store, reusable forms/notices/dialogs, application shell, local preview and strict build. Preserve existing assets with provenance. Test state transitions and quote integrity before feature UI.
- [ ] Shopping: home/catalogue/detail/saved/bag, URL filters and paging, unavailable variants, stale prices/stock, bag merge/conflict UI, responsive navigation and image fallbacks.
- [ ] Accounts: sign in/register/recovery/reset/verification, overview/profile/security/addresses/closure, order history/detail/tracking, cancellation/returns/reorder/reviews and guest access.
- [ ] Checkout: contact/delivery/review, quote changes, reservation expiry, hosted-payment handoff simulation, pending/declined/cancelled/success, resumable order detail and purchase-specific bag cleanup.
- [ ] Store management: admin entry/overview, product list/editor/variants/media/publication, categories, inventory, order inspection/shipping/refunds/recovery, return decisions/receipt, audit, email retry, reviews, promotions, collections and metrics.
- [ ] State coverage: loading skeletons, retryable errors, empty, validation, forbidden/not-found/offline, disabled/submitting/success and destructive confirmations. A separate preview index exposes scenarios without putting implementation controls into shopping flows.
- [ ] Integration: wire every visible control, document adapter methods and backend responsibilities, update run instructions, execute meaningful model tests, strict type/build checks and route/state/browser walkthroughs at desktop/mobile.
- [ ] Finish: Impeccable detector, independent rendered review, resolve material findings, record verification, inspect staged files, incremental commits and verified push. Capture Agent Brain handoff.

## Acceptance evidence

Use source feature IDs F01–F44 in the final screen/state inventory. Automatic business capabilities do not require invented pages, but their user-visible consequences do. Core and previously planned optional frontend surfaces are included; backend correctness is explicitly outstanding.

Test with synthetic demo identities/data only. Demonstrate login → add selected variant → review → simulated payment → order detail; declined/expired recovery; admin create/edit/publish product → stock adjustment → shipping/refund; return receipt; form errors; keyboard dialogs; mobile navigation/tables. Inspect representative full-page screenshots, not just source code. CI runs reproducible type checks, state tests and production build. Screenshots and local host identity remain outside Git.

## Implementation ledger

2026-11-14: clean starting revision fd4b9ec. User selected React + TypeScript. Preserve existing assets/design, port screens incrementally, introduce typed adapter boundary. Customer/admin page work may be delegated with exclusive file ownership after shared contracts exist; root owns integration, verification, commits and push.
