# Common frontend handoff

Run `npm ci` then `npm run dev`. `/#/preview` links screens and shared states and offers synthetic customer/staff sessions. Build with `npm run build` and deploy `build/` as static files. No secret/account setup is needed to review this frontend. The original design, imagery, font and provenance remain; source is organized into focused account/admin modules.

## Typed integration boundary

`src/types.ts` defines view models and the discriminated `Command` union. `useCommerce()` returns `{state, run(command): Promise<void>, notify(message)}`. The current provider wraps the immutable demo reducer with latency and React state. Forms await operations, disable submit, and surface rejected errors.

Replace the provider with authenticated HTTP commands and resource-specific query/refetch state. Do not send the whole `CommerceState` to a customer: catalogue, private account data and staff resources need separate server projections. The global fixture is for review, not a production authorization/data-access design. Money uses integer USD cents; variant overrides fall back to product base prices.

| Command family | Future server responsibility |
|---|---|
| Identity/profile/verification/closure | Maintained auth/session provider, real proof/recovery, revocation, permissions and data policy |
| Addresses | Customer ownership, destination validation, immutable order snapshot |
| Catalogue/stock | Staff permissions, unique SKUs, exact money, media storage/validation, audit and transactional adjustments |
| Bag/saved/merge | Anonymous/account identity, durable selections, revisions and deterministic merge |
| Create order | Trusted expiring quote, all-line atomic hold, snapshot and request idempotency |
| Payment/cancel/reconcile | Hosted test session, signed/deduplicated provider events, allocation checks, delayed-payment compensation |
| Shipping/refunds | Independent financial/fulfillment states, exclusion gates, caps and durable external-operation retry |
| Returns/reviews/promotions/collections | Eligibility/ownership, original paid allocations, receipt inspection, moderation and publication |
| Mail/audit/metrics | Actual delivery jobs/retries, protected history and defined reporting projections |

Recovery, password changes, verification and guest proof use **synthetic proof**. No real email/authentication occurs. Payment is a labeled hosted-handoff simulator and collects no card details. Never trust those client decisions as proof of identity/payment. No provider secret belongs in the browser.

Only bag selections/favorite IDs persist (`common-ui-v2`). Profile/contact/address/password values, orders and management changes stay in memory and reset on reload. Local validated JPEG/PNG/WebP image previews stay in the session and are not uploaded. A real app must refetch server state and restore a pending checkout after reload. Country, delivery and tax are illustrative fixtures.

## Frontend feature inventory

IDs reference [FEATURES.md](FEATURES.md). This is frontend coverage, not completion of the original backend acceptance criteria.

| Feature | Route or visible consequence |
|---|---|
| F01 | `/auth/login`, `/auth/register`, sign-out and safe intended-page return |
| F02 | `/auth/recover`, `/auth/reset`; sent/invalid/expired/used-link states |
| F03 | `/auth/verify`, account reminder/resend/verified states |
| F04 | `/account/profile`, `/account/security`; credential confirmation/errors |
| F05 | Address CRUD/default/removal and checkout selection |
| F06 | Guest checkout choice and synthetic scoped `/guest-order` proof/denial |
| F07 | Security account closure/proof entry/destructive confirmation |
| F08 | `/admin` demo staff entry, role invitation and management shell |
| F09 | `/admin/categories`; create/edit departments |
| F10 | Product list/new/editor, drafts and validation |
| F11 | Variant SKU/color/size/stock, base/override prices |
| F12 | Image library, validated session-only local previews and descriptive text |
| F13 | Publish/archive and public availability consequences |
| F14 | Inventory search/filter, reasoned adjustments and low-stock views |
| F15 | Catalogue/departments/product details/unavailable/not-found |
| F16 | URL search/filter/sort/page/result/empty states |
| F17 | Category-specific clothing size facets |
| F18 | Modal bag and `/bag`; variants/quantities/bounds/removal/empty |
| F19 | Bag persistence and merge/keep-current choice |
| F20 | `/bag?state=conflict`; latest-revision recovery affordance |
| F21 | Contact/address/delivery/review/code validation/quote-change acknowledgement |
| F22 | Reservation countdown, expiry and fresh-review path |
| F23 | Frozen order summary/reference and pending details |
| F24 | Hosted-handoff simulation; success/decline/processing/cancel/retry |
| F25 | Paid/pending status; success URL cannot confirm unpaid demo order |
| F26 | Admin payment/refund review and reconciliation/recovery controls |
| F27 | Purchase-specific bag cleanup preserves later additions in model checks |
| F28 | Customer order history/detail/search/status/page/timeline/snapshots |
| F29 | Unpaid order cancellation and return-to-bag |
| F30 | Admin pack/ship/tracking/deliver and customer tracking |
| F31 | Order queue/filter/inspection/service actions |
| F32 | Searchable/filterable activity log |
| F33 | Full refund/caps/confirmation/failure recovery/shipping block |
| F34 | Paid cancellation request, staff decisions and customer visibility |
| F35 | Selected return quantities, decisions, inspection/receipt/restock |
| F36 | Partial refund and original paid item allocations |
| F37 | Reorder with unavailable-item feedback |
| F38 | Saved products/hearts/empty/availability |
| F39 | Purchase review/edit/withdraw and staff moderation |
| F40 | Promotion create/activation, checkout code/errors |
| F41 | Ordered homepage collection/title/products/activation |
| F42 | Dated fixture-derived metrics and definitions |
| F43 | Customer status/email expectations and staff delivery history; no actual messages |
| F44 | Failed/queued/sent notification views and delivery retry result |

## States and integration checks

`?state=loading|error|empty|forbidden|offline` exposes shared data states. Retry clears the simulated failure; browser online/offline events also affect the boundary. Forms provide required/type validation, disabled/submitting controls, inline failures and success. Native destructive-confirmation dialogs restore focus and support Escape.

Specific previews include unavailable variants, price/stock change, merge/conflict, expired checkout and invalid/expired/used/session-expired account links. Payment controls exercise decline → retry → processing → status check → confirmation. The separate preview index contains development controls outside the shopping navigation.

In local development, the preview index also offers an eight-second expiry fixture. It creates a held final unit and lets the normal timer expire it, so expiry/release/fresh-checkout recovery can be checked without waiting 30 minutes. This fixture is gated by `import.meta.env.DEV`; it is not enabled in production builds. The demo provider expires due holds even away from the payment route. Real holds and release jobs must live on the server.

Future HTTP results must drive field errors, canonical revisions, refreshed quotes and payment states. Query-string scenarios are review tools, not production error detection. Apply the [requirements register](REQUIREMENTS_REGISTER.md) within every backend slice, following the [student guide](STUDENT_IMPLEMENTATION_GUIDE.md).
