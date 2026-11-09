# Common — system features

Extracted from the reviewed [product backlog](PRODUCT_BACKLOG.md): 72 stories and 11 enablers become **44 distinct functional capabilities**, plus the separate [requirements register](REQUIREMENTS_REGISTER.md). The [implementation plan](superpowers/plans/2026-11-09-common-backend.md) orders them. The [structured implementation map](implementation-map.json) provides criterion-level traceability.

## What counts as a feature

A feature is an observable capability offered to a customer, administrator or operator, or an automatic business capability such as expiring a stock hold. It need not have its own page. Several stories can describe one feature. A constraint such as “check the owner on every order request” is not a separate product screen; it is a mandatory shared requirement on the features it governs.

Business rules stay attached to their owning features. Security, accessibility, integrity, testing and delivery requirements are listed separately so they are not mistaken for extra product features or deferred until the end. Backups, seed/reset, CI and API documentation remain real engineering work. The three shared-only stories ACC-06, QLT-01 and QLT-02 are fully retained in that register. PAY-03 primarily specifies retry/idempotency rules shared by order creation and payment, rather than an extra standalone “idempotency feature.”

## Feature index

| ID | Feature | Release | Build stage | Source stories |
|---|---|---|---|---|
| F01 | Customer registration, sign-in and sign-out | P0 | S04 | ACC-01, ACC-02, ACC-03 |
| F02 | Account recovery | P0 | S04 | ACC-04 |
| F03 | Email verification | P1 | S11 | ACC-07 |
| F04 | Profile and credential settings | P1 | S11 | ACC-08 |
| F05 | Saved delivery addresses | P1 | S11 | ACC-09 |
| F06 | Guest checkout and guest order access | P1 | S12 | ACC-10 |
| F07 | Customer account closure | P1 | S11 | QLT-03 |
| F08 | Administrator access and bootstrap | P0 | S01 | ACC-05 |
| F09 | Department management | P0 | S02 | ADM-04 |
| F10 | Draft product management | P0 | S02 | ADM-01 |
| F11 | Variant/SKU and price management | P0 | S02 | ADM-02, ADM-05 |
| F12 | Product media management | P1 | S11 | ADM-03 |
| F13 | Product publication and archiving | P0 | S02 | ADM-06 |
| F14 | Variant inventory and stock adjustment | P0 | S02 | INV-01, INV-04 |
| F15 | Public department catalogue and product details | P0 | S03 | CAT-01, CAT-02, CAT-07 |
| F16 | Product search, filtering, sorting and pagination | P0 | S03 | CAT-03, CAT-04, CAT-05, CAT-06 |
| F17 | Category-specific attribute filters | P1 | S11 | CAT-08 |
| F18 | Bag item and quantity management | P0 | S05 | BAG-01, BAG-02 |
| F19 | Anonymous/account bag persistence and sign-in merge | P0 | S05 | BAG-03, BAG-04, BAG-05 |
| F20 | Stale/concurrent bag edit resolution | P1 | S11 | BAG-06 |
| F21 | Checkout contact, quote and final review | P0 | S06 | CHK-01, CHK-02, CHK-03, CHK-04, CHK-05 |
| F22 | Stock reservation, expiry and consumption | P0 | S07 | INV-02, INV-03 |
| F23 | Durable pending order and frozen checkout snapshot | P0 | S07 | ORD-01, PAY-03 |
| F24 | Hosted sandbox payment, retry and processing UX | P0 | S09 | PAY-01, PAY-03, PAY-04, PAY-05 |
| F25 | Trusted provider-result ingestion and order confirmation | P0 | S08 | PAY-02 |
| F26 | Payment reconciliation and late-capture compensation | P0 | S08 | PAY-06 |
| F27 | Post-purchase bag reconciliation | P0 | S08 | BAG-07 |
| F28 | Customer order detail and history | P0 | S08 | ORD-02, ORD-03 |
| F29 | Unpaid checkout cancellation | P0 | S09 | ORD-04 |
| F30 | Manual shipping, delivery and customer tracking | P0 | S10 | ADM-08, ORD-05 |
| F31 | Administrative order queue and inspection | P0 | S08 | ADM-07 |
| F32 | Management audit history | P0 | S01 | ADM-09 |
| F33 | Full sandbox refunds and failed-refund resolution | P0 | S08 | ADM-10 |
| F34 | Customer paid-order cancellation requests | P1 | S13 | RET-01 |
| F35 | Return requests, decisions and physical receipt | P1 | S13 | RET-02, RET-03 |
| F36 | Partial sandbox refunds | P1 | S13 | RET-04 |
| F37 | Reorder previous purchases | P2 | S14 | ORD-06 |
| F38 | Account saved products and availability state | P1 | S11 | ENG-01, ENG-02 |
| F39 | Purchase-based reviews and moderation | P2 | S14 | ENG-03 |
| F40 | Managed promotional codes and discount calculation | P2 | S14 | ENG-04 |
| F41 | Managed homepage collections | P2 | S14 | ENG-05 |
| F42 | Store sales and low-stock metrics | P2 | S14 | ENG-06 |
| F43 | Transactional order/status emails | P1 | S12 | COM-01, COM-02 |
| F44 | Notification delivery status and retry controls | P1 | S12 | COM-03 |

## Feature details

The operations below are proposed **logical module boundaries**, not chosen HTTP routes, language signatures or framework APIs. During S00/each stage, turn them into concrete interfaces for the selected stack. Original story acceptance criteria remain authoritative; the proof below summarizes a useful stage demonstration.

### F01 — Customer registration, sign-in and sign-out

**Priority:** P0 · **Stage:** S04 · **Owner module:** identity
**Sources:** ACC-01, ACC-02, ACC-03. **Feature prerequisites:** None beyond S00 foundation.

Customer accounts, session establishment/expiry, intended-page return and explicit sign-out.

**Logical operations:** `registerCustomer`, `signIn`, `currentSession`, `signOut`.
**Completion evidence:** A customer signs in after a refresh, then signs out; the old session can no longer perform a private operation.

### F02 — Account recovery

**Priority:** P0 · **Stage:** S04 · **Owner module:** identity
**Sources:** ACC-04. **Feature prerequisites:** F01

Recovery request, development-inbox delivery, expiring one-use link, password replacement and session invalidation.

**Logical operations:** `requestRecovery`, `completeRecovery`.
**Completion evidence:** Reset succeeds once, old credentials and sessions fail, and replay/expired links fail safely.

### F03 — Email verification

**Priority:** P1 · **Stage:** S11 · **Owner module:** identity
**Sources:** ACC-07. **Feature prerequisites:** F01, F02

Issue/resend verification links, record verified state and enforce any selected verification gates.

**Logical operations:** `requestVerification`, `verifyEmail`.
**Completion evidence:** A valid link verifies its intended address once; expired/resend/replay paths are demonstrated.

### F04 — Profile and credential settings

**Priority:** P1 · **Stage:** S11 · **Owner module:** identity
**Sources:** ACC-08. **Feature prerequisites:** F01, F03

Edit name, change credentials with proof of access, and verify a replacement email before switching it.

**Logical operations:** `updateProfile`, `changeCredentials`, `requestEmailChange`.
**Completion evidence:** Profile changes leave order snapshots intact; an unverified replacement email cannot take over an account.

### F05 — Saved delivery addresses

**Priority:** P1 · **Stage:** S11 · **Owner module:** identity
**Sources:** ACC-09. **Feature prerequisites:** F01, F21

Create/edit/delete/default addresses and select one for checkout.

**Logical operations:** `listAddresses`, `saveAddress`, `removeAddress`, `setDefaultAddress`.
**Completion evidence:** Changing a saved address after checkout does not change the order delivery snapshot.

### F06 — Guest checkout and guest order access

**Priority:** P1 · **Stage:** S12 · **Owner module:** checkout
**Sources:** ACC-10. **Feature prerequisites:** F02, F21, F24, F28

Accountless purchase, order-scoped access proof and proven ownership when attaching guest orders to a later account.

**Logical operations:** `beginGuestCheckout`, `proveGuestOrderAccess`, `claimGuestOrder`.
**Completion evidence:** A guest purchases and later proves access to that order without gaining access to orders sharing the same email.

### F07 — Customer account closure

**Priority:** P1 · **Stage:** S11 · **Owner module:** identity
**Sources:** QLT-03. **Feature prerequisites:** F01, F28, F33

Reauthenticate, explain retained records, revoke sessions and remove/anonymize optional account data under a documented demo policy.

**Logical operations:** `requestAccountClosure`, `closeAccount`.
**Completion evidence:** Closure removes optional profile data and access while preserving a readable, consistent order/refund record.

### F08 — Administrator access and bootstrap

**Priority:** P0 · **Stage:** S01 · **Owner module:** identity
**Sources:** ACC-05. **Feature prerequisites:** None beyond S00 foundation.

Provision the initial admin, establish its authenticated session and expose the protected admin entry point.

**Logical operations:** `bootstrapAdministrator`, `requireAdministrator`.
**Completion evidence:** A seeded admin accesses management; a registered customer and forged role field cannot obtain the same access.

### F09 — Department management

**Priority:** P0 · **Stage:** S02 · **Owner module:** catalogue
**Sources:** ADM-04. **Feature prerequisites:** F08

Create/rename/order/archive departments and handle assignments and routes when a department is retired.

**Logical operations:** `saveDepartment`, `orderDepartments`, `archiveDepartment`.
**Completion evidence:** A department rename/archive has defined navigation behaviour and leaves product/order references valid.

### F10 — Draft product management

**Priority:** P0 · **Stage:** S02 · **Owner module:** catalogue
**Sources:** ADM-01. **Feature prerequisites:** F08, F09

Create and edit draft name, description, department and relevant attributes using admin forms; use seeded image references initially.

**Logical operations:** `createDraftProduct`, `editProduct`.
**Completion evidence:** An admin saves a draft which is absent from public listing, search and a guessed detail URL.

### F11 — Variant/SKU and price management

**Priority:** P0 · **Stage:** S02 · **Owner module:** catalogue
**Sources:** ADM-02, ADM-05. **Feature prerequisites:** F10

Manage valid option combinations, a default variant when needed, unique SKUs and positive currency-denominated prices.

**Logical operations:** `saveVariant`, `disableVariant`, `setVariantPrice`.
**Completion evidence:** A product with two sizes has distinct valid SKUs; duplicate combinations and invalid prices are rejected without altering an old order.

### F12 — Product media management

**Priority:** P1 · **Stage:** S11 · **Owner module:** catalogue
**Sources:** ADM-03. **Feature prerequisites:** F10

Validated uploads, lead-image/order controls, alternative text, origin metadata and safe replacement/fallback behaviour.

**Logical operations:** `uploadProductImage`, `orderProductImages`, `removeProductImage`.
**Completion evidence:** A supported image can become the lead image; disallowed/oversized uploads fail and removing media leaves a deliberate fallback.

### F13 — Product publication and archiving

**Priority:** P0 · **Stage:** S02 · **Owner module:** catalogue
**Sources:** ADM-06. **Feature prerequisites:** F10, F11, F14

Publish only eligible products, unpublish/archive without erasing history, and expose unavailable states to later shoppers.

**Logical operations:** `publishProduct`, `unpublishProduct`, `archiveProduct`.
**Completion evidence:** An eligible product becomes buyable, then archiving removes new purchase access while honoring an existing frozen hold.

### F14 — Variant inventory and stock adjustment

**Priority:** P0 · **Stage:** S02 · **Owner module:** inventory
**Sources:** INV-01, INV-04. **Feature prerequisites:** F08, F11

Maintain on-hand quantities, record reasoned adjustments and expose availability after active holds. Public presentation is wired in F15.

**Logical operations:** `adjustStock`, `getVariantAvailability`.
**Completion evidence:** The admin adjusts a specific SKU and sees the stock history; available quantity equals on-hand minus active holds.

### F15 — Public department catalogue and product details

**Priority:** P0 · **Stage:** S03 · **Owner module:** catalogue
**Sources:** CAT-01, CAT-02, CAT-07. **Feature prerequisites:** F09, F13, F14

Server-backed public listings, department routes, product images/details, required options and current availability.

**Logical operations:** `listPublishedProducts`, `getProductDetails`, `listPublicDepartments`.
**Completion evidence:** The existing Common views read backend data and valid variants; drafts stay hidden and archived links have an intentional outcome.

### F16 — Product search, filtering, sorting and pagination

**Priority:** P0 · **Stage:** S03 · **Owner module:** catalogue
**Sources:** CAT-03, CAT-04, CAT-05, CAT-06. **Feature prerequisites:** F15

Compose text queries, department/price filters, stable ordering and bounded paging with URL state and result counts.

**Logical operations:** `searchProducts`.
**Completion evidence:** Combined search/filter/sort/page requests match the count and preserve deterministic ties, including empty and invalid-page cases.

### F17 — Category-specific attribute filters

**Priority:** P1 · **Stage:** S11 · **Owner module:** catalogue
**Sources:** CAT-08. **Feature prerequisites:** F11, F16

Expose only declared useful category attributes as filter options, combined with existing discovery controls.

**Logical operations:** `getAttributeFacets`, `filterProductAttributes`.
**Completion evidence:** Size filters appear where meaningful and combine correctly with price and search without leaking unpublished items.

### F18 — Bag item and quantity management

**Priority:** P0 · **Stage:** S05 · **Owner module:** cart
**Sources:** BAG-01, BAG-02. **Feature prerequisites:** F15

Add exact variants, merge matching variants, change quantity, remove lines and present authoritative totals and empty state.

**Logical operations:** `addBagLine`, `setBagQuantity`, `removeBagLine`, `getBag`.
**Completion evidence:** Adding different sizes creates different lines; add/edit/remove updates validated totals and the last removal shows an empty bag.

### F19 — Anonymous/account bag persistence and sign-in merge

**Priority:** P0 · **Stage:** S05 · **Owner module:** cart
**Sources:** BAG-03, BAG-04, BAG-05. **Feature prerequisites:** F01, F18

Resume an anonymous browser bag, store account bags across devices and merge an anonymous bag once on sign-in.

**Logical operations:** `resumeAnonymousBag`, `getCustomerBag`, `mergeBagOnSignIn`.
**Completion evidence:** A browser bag survives reload, merges once into the private account bag and cannot expose that account bag after sign-out.

### F20 — Stale/concurrent bag edit resolution

**Priority:** P1 · **Stage:** S11 · **Owner module:** cart
**Sources:** BAG-06. **Feature prerequisites:** F19

Detect stale revisions and apply or explain conflicts in multiple tabs/devices. This UI enhancement does not defer core checkout concurrency rules.

**Logical operations:** `updateBagWithRevision`.
**Completion evidence:** Two edits based on one old revision produce a documented authoritative result and visible recovery, not two incompatible successes.

### F21 — Checkout contact, quote and final review

**Priority:** P0 · **Stage:** S06 · **Owner module:** checkout
**Sources:** CHK-01, CHK-02, CHK-03, CHK-04, CHK-05. **Feature prerequisites:** F19

Account-based checkout entry, destination validation, server-calculated expiring quote, final consent and changed-price/availability recovery.

**Logical operations:** `createQuote`, `reviewQuote`.
**Completion evidence:** The server returns itemized totals for a supported address; tampered prices are ignored and changed inputs require a fresh review.

### F22 — Stock reservation, expiry and consumption

**Priority:** P0 · **Stage:** S07 · **Owner module:** inventory
**Sources:** INV-02, INV-03. **Feature prerequisites:** F14, F21

Atomically hold all checkout lines, expire/release holds without an open browser and consume a valid hold when the order is confirmed.

**Logical operations:** `reserveStock`, `expireReservation`, `releaseReservation`, `consumeReservation`.
**Completion evidence:** Two contenders for the last unit yield one valid hold; a multi-line shortage holds nothing; repeated expiry/consume changes stock once.

### F23 — Durable pending order and frozen checkout snapshot

**Priority:** P0 · **Stage:** S07 · **Owner module:** orders
**Sources:** ORD-01, PAY-03. **Feature prerequisites:** F21, F22

Create one pending order linked to reviewed selection identities, original monetary/address snapshot, request identity and stock hold before calling a provider.

**Logical operations:** `createCheckoutOrder`, `findCheckoutAttempt`.
**Completion evidence:** A repeated logical request returns the same pending order/hold, different payload with the same key is rejected, and a price edit does not rewrite its snapshot.

### F24 — Hosted sandbox payment, retry and processing UX

**Priority:** P0 · **Stage:** S09 · **Owner module:** payments
**Sources:** PAY-01, PAY-03, PAY-04, PAY-05. **Feature prerequisites:** F23, F25, F26, F28, F33

Start/reopen one test-provider attempt; show decline, abandonment or processing; retry resolved failures only inside a valid frozen checkout.

**Logical operations:** `startSandboxPayment`, `getPaymentAttempt`, `retryResolvedPayment`.
**Completion evidence:** A shopper completes the provider test flow or returns pending/declined; refresh/retry does not create another active purchase.

### F25 — Trusted provider-result ingestion and order confirmation

**Priority:** P0 · **Stage:** S08 · **Owner module:** payments
**Sources:** PAY-02. **Feature prerequisites:** F23

Process verified provider results, match environment/order/amount/currency, update payment state and confirm only against a valid allocation.

**Logical operations:** `acceptVerifiedPaymentEvent`, `applyPaymentOutcome`.
**Completion evidence:** Valid success confirms/consumes once, replay/out-of-order messages do not duplicate/regress effects, and a browser return URL cannot mark an order paid.

### F26 — Payment reconciliation and late-capture compensation

**Priority:** P0 · **Stage:** S08 · **Owner module:** payments
**Sources:** PAY-06. **Feature prerequisites:** F25, F31, F33

Scheduled/manual provider status checks, operator exception handling and full test refunds for captures arriving after hold expiry.

**Logical operations:** `reconcilePayment`, `listPaymentExceptions`, `retryCompensation`.
**Completion evidence:** Simulate a missed event and a late capture: one is reconciled; the other remains unfulfillable and resolves through refund without invented restock.

### F27 — Post-purchase bag reconciliation

**Priority:** P0 · **Stage:** S08 · **Owner module:** cart
**Sources:** BAG-07. **Feature prerequisites:** F19, F25

Remove only the confirmed purchased selections once; keep later additions and re-added selections; retain the bag when no valid purchase was confirmed.

**Logical operations:** `applyConfirmedPurchaseToBag`.
**Completion evidence:** Checkout 2 units, add 1 during payment, then confirm: 1 remains. Replayed success removes nothing further; compensated late capture removes nothing.

### F28 — Customer order detail and history

**Priority:** P0 · **Stage:** S08 · **Owner module:** orders
**Sources:** ORD-02, ORD-03. **Feature prerequisites:** F23, F25

Owner-scoped bounded order history and immutable detail including separate payment, refund, fulfillment and exception status.

**Logical operations:** `listCustomerOrders`, `getCustomerOrder`.
**Completion evidence:** The owner sees pending/paid/cancelled/refunded orders after sign-in on another browser; a second account cannot retrieve the same private record.

### F29 — Unpaid checkout cancellation

**Priority:** P0 · **Stage:** S09 · **Owner module:** orders
**Sources:** ORD-04. **Feature prerequisites:** F24, F26

Resolve/cancel an eligible provider attempt before final cancellation, release its hold once and handle a racing successful payment correctly.

**Logical operations:** `cancelUnpaidCheckout`.
**Completion evidence:** A normal unpaid cancellation releases the hold once; a racing capture is handled as captured/compensated, never silently treated as unpaid.

### F30 — Manual shipping, delivery and customer tracking

**Priority:** P0 · **Stage:** S10 · **Owner module:** fulfillment
**Sources:** ADM-08, ORD-05. **Feature prerequisites:** F28, F31, F33

Staff mark eligible paid orders shipped/delivered with optional valid tracking; customers see the recorded progress.

**Logical operations:** `markOrderShipped`, `markOrderDelivered`, `getFulfillmentProgress`.
**Completion evidence:** A paid unblocked order ships once; unpaid, needs-review or refund-pending orders cannot ship, including during a concurrent refund request.

### F31 — Administrative order queue and inspection

**Priority:** P0 · **Stage:** S08 · **Owner module:** orders
**Sources:** ADM-07. **Feature prerequisites:** F08, F23

Bounded staff order list, reference search, status filters and purchase/private-details inspection.

**Logical operations:** `listAdminOrders`, `getAdminOrder`.
**Completion evidence:** An admin can find a pending/paid/exception order while customers cannot read the management queue.

### F32 — Management audit history

**Priority:** P0 · **Stage:** S01 · **Owner module:** operations
**Sources:** ADM-09. **Feature prerequisites:** F08

Record and inspect consequential management actions. A small protected log/read view is sufficient; no separate analytics product is implied.

**Logical operations:** `recordManagementChange`, `listManagementHistory`.
**Completion evidence:** The first catalogue/stock mutations are attributable; staff can inspect them and ordinary edit operations cannot rewrite their history.

### F33 — Full sandbox refunds and failed-refund resolution

**Priority:** P0 · **Stage:** S08 · **Owner module:** payments
**Sources:** ADM-10. **Feature prerequisites:** F25, F31

Request/verify full test refunds, block shipping while unresolved, cancel/restock eligible unfulfilled purchases once and resolve failed/unknown requests.

**Logical operations:** `requestFullRefund`, `applyRefundOutcome`, `resolveFailedRefund`.
**Completion evidence:** A full confirmed refund cancels/restocks an unfulfilled consumed order once; failure leaves it blocked with no restock; a shipped refund retains fulfillment history.

### F34 — Customer paid-order cancellation requests

**Priority:** P1 · **Stage:** S13 · **Owner module:** returns
**Sources:** RET-01. **Feature prerequisites:** F28, F30, F33

Owner submits a paid unshipped cancellation case; staff approve/reject with visible status and use the existing refund/stock policy.

**Logical operations:** `requestPaidCancellation`, `decidePaidCancellation`.
**Completion evidence:** Cancellation and shipping cannot both win; request alone does not claim money is refunded.

### F35 — Return requests, decisions and physical receipt

**Priority:** P1 · **Stage:** S13 · **Owner module:** returns
**Sources:** RET-02, RET-03. **Feature prerequisites:** F28, F30, F33

Return selected delivered quantities, staff eligibility decision, receipt/condition inspection and separate stock/refund linkage.

**Logical operations:** `requestReturn`, `decideReturn`, `receiveReturn`.
**Completion evidence:** A requested/approved return does not restock; only once-received resaleable quantities do, with owner-visible case progress.

### F36 — Partial sandbox refunds

**Priority:** P1 · **Stage:** S13 · **Owner module:** payments
**Sources:** RET-04. **Feature prerequisites:** F33, F35

Refund original paid line/quantity allocations with a remaining-refundable limit, separate from physical stock movements.

**Logical operations:** `requestPartialRefund`.
**Completion evidence:** Concurrent partial refunds cannot exceed the captured balance and use original paid allocations rather than current prices.

### F37 — Reorder previous purchases

**Priority:** P2 · **Stage:** S14 · **Owner module:** cart
**Sources:** ORD-06. **Feature prerequisites:** F18, F28

Copy available previous variants into the current bag using current catalogue price/stock, with explicit missing-item feedback.

**Logical operations:** `reorderIntoBag`.
**Completion evidence:** Available lines are added; missing variants are identified without substitution, old order changes or an automatic purchase.

### F38 — Account saved products and availability state

**Priority:** P1 · **Stage:** S11 · **Owner module:** saved-items
**Sources:** ENG-01, ENG-02. **Feature prerequisites:** F01, F15

Save/remove products across devices, import browser favorites once and show out-of-stock/archived saved items intentionally.

**Logical operations:** `saveProduct`, `removeSavedProduct`, `listSavedProducts`, `importBrowserFavorites`.
**Completion evidence:** One save follows the customer to another device; an archived favorite does not turn into a broken link or freeze price/stock.

### F39 — Purchase-based reviews and moderation

**Priority:** P2 · **Stage:** S14 · **Owner module:** reviews
**Sources:** ENG-03. **Feature prerequisites:** F28, F30

Eligible purchase review creation/edit/removal, visible-rating aggregates and audited staff hiding of abusive content.

**Logical operations:** `writeReview`, `editReview`, `removeReview`, `moderateReview`.
**Completion evidence:** Only an eligible purchaser reviews; a moderator can hide a review without changing its rating to improve the score.

### F40 — Managed promotional codes and discount calculation

**Priority:** P2 · **Stage:** S14 · **Owner module:** promotions
**Sources:** ENG-04. **Feature prerequisites:** F21, F33

Manage eligibility/dates/limits/stacking, apply a server-calculated offer and allocate original discounts for refunds and usage release. If partial refunds are selected, their allocation contract must be extended together; partial-return UI is not a prerequisite to coupons.

**Logical operations:** `managePromotion`, `applyPromotion`, `releasePromotionUse`.
**Completion evidence:** Concurrent final uses cannot exceed the limit; snapshot, refund allocation, expiry and minimum/zero-total policy agree.

### F41 — Managed homepage collections

**Priority:** P2 · **Stage:** S14 · **Owner module:** merchandising
**Sources:** ENG-05. **Feature prerequisites:** F13, F15

Curate/order published products in named collections; schedule only if selected; wire the existing homepage edit to managed data.

**Logical operations:** `manageHomepageCollection`, `getHomepageCollections`.
**Completion evidence:** Publishing a collection never reveals drafts or changes the selected product’s price/availability.

### F42 — Store sales and low-stock metrics

**Priority:** P2 · **Stage:** S14 · **Owner module:** reporting
**Sources:** ENG-06. **Feature prerequisites:** F25, F30, F33

Admin-only bounded date-range totals for captured/refunded/net amounts, paid orders and low-stock variants with explicit definitions.

**Logical operations:** `getStoreSummary`.
**Completion evidence:** A known fixture containing payment failure, replay and refund yields the defined counts/amounts; test activity is labeled and conversion is not invented.

### F43 — Transactional order/status emails

**Priority:** P1 · **Stage:** S12 · **Owner module:** notifications
**Sources:** COM-01, COM-02. **Feature prerequisites:** F25, F28, F30, F33

Confirmed-order, shipping, cancellation and completed-refund messages to a development inbox/allowlist using durable notification identities.

**Logical operations:** `scheduleOrderConfirmation`, `scheduleOrderStatusMessage`.
**Completion evidence:** Provider event replay schedules one logical message and a delivery failure never rolls back the purchase or repeats its business effect.

### F44 — Notification delivery status and retry controls

**Priority:** P1 · **Stage:** S12 · **Owner module:** notifications
**Sources:** COM-03. **Feature prerequisites:** F08, F43

Protected delivery/attempt view, bounded retry policy and deliberate retry of failed eligible messages.

**Logical operations:** `listNotificationAttempts`, `retryFailedNotification`.
**Completion evidence:** An operator diagnoses/retries a failed message without charging, refunding, shipping or endlessly resending an already-delivered message.

## Source-story reconciliation

Every story is linked below to functional capability IDs and/or the non-feature register. Mixed stories keep both assignments. Each original acceptance criterion is individually classified and preserved verbatim in `implementation-map.json`; “rule” does not mean optional or removed.

| Source | Feature destination(s) | Rules / shared requirements | AC dispositions, in original order |
|---|---|---|---|
| ACC-01 | F01 | R01, R02, R04, R05, R07 | F M M |
| ACC-02 | F01 | R01, R02, R04, R05 | F M M |
| ACC-03 | F01 | R01, R02, R04, R07 | M M M |
| ACC-04 | F02 | R02, R04, R05, R07 | M M M |
| ACC-05 | F08 | R01, R02, R05 | F R R |
| ACC-06 | Shared requirement only | R01 | R R R |
| ACC-07 | F03 | R02, R04, R05, B11 | M M M |
| ACC-08 | F04 | R01, R02, R04, R05, B10, B11 | M M R |
| ACC-09 | F05 | R01, R04, B10, B12 | F B M |
| ACC-10 | F06 | R01, R02, B01, B10, B11 | F M M |
| CAT-01 | F15 | B03, R04 | B F R |
| CAT-02 | F15 | B03, B13, R04 | F M B |
| CAT-03 | F16 | B03, B13, R04, R05 | F F M |
| CAT-04 | F16 | B02, B13, R04 | F B F |
| CAT-05 | F16 | B13, R04, R05 | B F M |
| CAT-06 | F16 | B13, R04 | M F M |
| CAT-07 | F15 | B02, B03, R03, R04 | F B M |
| CAT-08 | F17 | B02, B03, B13, R04 | B F M |
| BAG-01 | F18 | B02, B04, B08, R04, R06 | B F M |
| BAG-02 | F18 | B04, B08, R04, R06 | M F M |
| BAG-03 | F19 | R01, R04, R07 | F R M |
| BAG-04 | F19 | R01, R07, B02, B04 | F R B |
| BAG-05 | F19 | B04, B08, R01, R04, R06 | B M M |
| BAG-06 | F20 | B08, R04, R06 | M F B |
| BAG-07 | F27 | B06, B07, B08, R06 | B M B |
| CHK-01 | F21 | B01, B04, B10, R01 | M B B |
| CHK-02 | F21 | B10, B12, R01, R04, R05, R07 | M B B |
| CHK-03 | F21 | B02, B05, B12, R05, R06 | B F R |
| CHK-04 | F21 | B05, B10, R04 | F M B |
| CHK-05 | F21 | B03, B05, R04, R06 | B F B B |
| INV-01 | F14 | B02, B06, R06 | B B B |
| INV-02 | F22 | B06, B07, R06 | B B B |
| INV-03 | F22 | B06, B07, B09, R06, R08 | M B B |
| INV-04 | F14 | B06, R01, R04, R06 | M B M |
| PAY-01 | F24 | B01, B05, B07, R07 | B M F |
| PAY-02 | F25 | B06, B07, B08, R01, R05, R06 | B B B |
| PAY-03 | F23, F24 | B05, B07, R06 | B B B |
| PAY-04 | F24 | B05, B06, B07, B08, R04 | M B B |
| PAY-05 | F24 | B07, R04, R08 | F F M |
| PAY-06 | F26 | B06, B07, B08, B09, R06, R08 | F M M |
| ORD-01 | F23 | B05, B06, B07, B08, B10, R06 | F B B |
| ORD-02 | F28 | B07, B09, B10, R01, R04 | F M F |
| ORD-03 | F28 | B10, B13, R01, R04 | M F F |
| ORD-04 | F29 | B06, B07, B08, B09, R01, R06 | M B M |
| ORD-05 | F30 | B09, R01, R05 | F M R |
| ORD-06 | F37 | B02, B10, R04 | B M B |
| ADM-01 | F10 | B03, R01, R04, R05 | F R B |
| ADM-02 | F11 | B02, B03, B06, B10, R06 | F B B |
| ADM-03 | F12 | R01, R03, R05, B03, B10 | M R M |
| ADM-04 | F09 | B03, B10, R01, R06 | F B M |
| ADM-05 | F11 | B02, B05, B10, R01, R06 | B B R |
| ADM-06 | F13 | B02, B03, B05, B06, B10 | B M B |
| ADM-07 | F31 | R01, R07, B10, B13 | F M F |
| ADM-08 | F30 | B07, B09, R01, R05, R06 | B F B |
| ADM-09 | F32 | R01, R07, R08 | F R R |
| ADM-10 | F33 | B06, B07, B09, B10, R01, R06, R08 | M M B B B |
| RET-01 | F34 | B07, B09, B11, R01, R06 | M F B |
| RET-02 | F35 | B09, B11, R01, R04 | M B M |
| RET-03 | F35 | B06, B09, B11, R01, R06 | F B M |
| RET-04 | F36 | B07, B09, B10, B11, R01, R06 | B B M |
| ENG-01 | F38 | B03, B04, R01, R06 | M F M |
| ENG-02 | F38 | B02, B03, B06, R04 | M M B |
| ENG-03 | F39 | B10, B11, R01, R05 | B M M |
| ENG-04 | F40 | B02, B05, B07, B09, B11, B12, R06 | M B B |
| ENG-05 | F41 | B03, R04 | F M B |
| ENG-06 | F42 | B07, B09, B10, R01, R14 | F B R |
| COM-01 | F43 | B07, B10, B11, R07, R08 | F B M |
| COM-02 | F43 | B07, B09, B11, R07, R08 | B R B |
| COM-03 | F44 | B07, B11, R01, R07, R08 | M B M |
| QLT-01 | Shared requirement only | R03 | R R R |
| QLT-02 | Shared requirement only | R04, B07 | R R R |
| QLT-03 | F07 | B07, B10, B11, R01, R02, R07 | M M B |

Disposition legend: **F** = feature behaviour; **M** = mixed behaviour and rule/quality; **B** = business rule attached to the feature; **R** = shared cross-cutting requirement. Enablers EN-01–11 are reconciled in the requirements register.

## Extraction boundaries

No source priority was silently changed. P0 means Core in this plan; P1/P2 remain optional later work. A few prerequisites are made more explicit than the source backlog (for example email verification before replacement-email settings, and refund/reconciliation before opening public payment). Grouping stories can create apparent cycles, so feature order is based on actual capability contracts rather than mechanically copying every source-story edge into a grouped graph. All proposed feature prerequisites are checked for cycles and schedule consistency.

Existing frontend screens are demonstrations, not completed backend features. Account, customer-order and admin interfaces still need to be built. A server-backed catalogue/cart/checkout replaces the existing local authority progressively; the current design does not need to be discarded.
