# Common — product backlog

Prepared 9 November 2026. 72 user stories and 11 technical enablers. Product planning only: no backend feature is marked implemented.

This backlog is for your student side project: a real backend behind the Common UI, with a complete sandbox shopping loop. It is intentionally stack independent. Each story describes an outcome and observable acceptance criteria; it is not a disguised endpoint list or an instruction to build every optional feature. The machine-readable companion is [backlog.json](backlog.json).

## 1. What is confirmed, and what is proposed

**Confirmed by you:** one retailer selling across multiple categories; a personal student/portfolio project; sandbox payments for the first complete version. The current UI has clothing, home, tech and everyday departments.

**Proposed by me as product manager:** physical products, account-based checkout for MVP, one currency and demo shipping region, manually recorded fulfillment, and a small admin role. These choices are defaults you can change, not decisions you already approved. Guest checkout and customer return requests are included in later scope.

The current repository is a frontend prototype. Its catalogue is hard-coded; bags and saved items use browser storage; checkout is simulated. Existing UI coverage therefore means a screen already demonstrates the idea, not that its backend story is done. Preserve the Common design system while connecting these capabilities.

### People the product serves

| Actor | Job |
|---|---|
| Visitor | Explore public products and collect a bag without an account. |
| Customer | Own an account, complete a sandbox purchase and follow orders. |
| Administrator / store owner | Maintain catalogue and stock, fulfill orders and resolve payment exceptions. |
| Developer / operator | Run, test, recover and demonstrate the project reliably. |

There are no independent seller, courier, warehouse-worker or finance-team accounts in the MVP. One administrator can perform the store operations.

### Priority and status

| Priority | Meaning | User stories | Technical enablers |
|---|---|---:|---:|
| P0 | Required for the first complete, operable sandbox release; not one sprint | 50 | 9 |
| P1 | Useful next release; explicitly deferred from MVP | 17 | 2 |
| P2 | Optional stretch; not required to call the scoped MVP complete | 5 | 0 |

**All items are proposed backlog work.** P0 is the first complete release, not a single sprint. Work through the vertical slices below; use P1/P2 as a menu, not an ever-growing definition of done. Dependencies are capability prerequisites, not mandatory one-ticket-at-a-time coding order. Each story also inherits the common completion criteria in section 8.

## 2. Scope decisions to settle before implementation

| ID | Decision | Status | Baseline / consequence |
|---|---|---|---|
| D01 | Seller model | Confirmed | One store/retailer with several departments. Independent seller accounts, commissions and payouts are out of scope. |
| D02 | Payment scope | Confirmed | Portfolio/demo with sandbox payments. No real charges, fulfillment promises or live payment credentials. |
| D03 | Currency and region | Proposed; decide before CHK-02/03 | One currency and one configured demo country. Reuse the prototype’s USD examples unless you choose another supported test currency; no FX or worldwide shipping. |
| D04 | Checkout identity | Proposed | Require an account for P0 checkout; keep browsing and an anonymous bag public. Guest checkout is ACC-10/P1. |
| D05 | Delivery policy | Proposed | Manual fulfillment, one standard delivery method. Preserve the sample $5 delivery / free from $100 rule only if using USD; make it configurable, not scattered frontend constants. |
| D06 | Tax and legal scope | Proposed demo boundary | Explicitly label tax as not calculated in the demo; do not present a zero value as a real tax exemption. Real operation requires a new jurisdiction/provider/policy review. |
| D07 | Stock and checkout lifetime | Proposed; document before INV-02 | No stock hold for ordinary bags. Hold all order lines atomically for 15 minutes at payment start; retry a decline within that original lifetime. Exact duration is configurable. |
| D08 | Price commitment | Proposed | Requote before payment and obtain agreement to changes. Once the order/payment attempt starts, freeze its snapshot until expiry; catalogue changes do not rewrite it. |
| D09 | Archiving during a hold | Proposed | Archiving blocks new shopping/checkout but honors already-created frozen checkout holds until expiry. For an actual safety recall, a separate forced-cancellation policy would be needed. |
| D10 | Account mechanism and password policy | Open implementation decision | Choose maintained authentication, documented credential/session/recovery rules and a development email inbox; do not invent an auth protocol. |
| D11 | Quantity and bag merge policy | Proposed | Keep the prototype cap of 9 per variant per bag. On merge add matching quantities, cap to available stock/cap, and show any reduction; no repeated merge of the same anonymous bag. |
| D12 | Late/uncertain payment | Proposed | Never fulfill a late capture without a valid hold. Mark needs-review, request one full sandbox refund and retain an operator-visible exception until resolved. |
| D13 | Cancellation and returns | Proposed | P0 supports unpaid cancellation and admin full sandbox refund. P1 adds customer paid cancellation and physical-return simulation; the prototype’s 30 days is a configurable sample policy, not a legal assertion. |
| D14 | Refund versus inventory | Proposed | A refund request blocks shipping. For an unfulfilled order, verified full refund success cancels it and restores consumed stock once; no prior consumption means no restock. Failed/unknown refunds remain blocked for operator resolution and change no stock. Refunded shipped/delivered orders retain fulfillment history and restock only after receipt/inspection. |
| D15 | Catalogue media and variants | Proposed | Seeded image references are sufficient for P0; uploads are P1. Every sellable item has a variant/SKU, even if shoppers see no choices. |
| D16 | Messaging and personal data | Proposed | Use synthetic demo identities and a development inbox/allowlist. Order detail is the P0 source of truth; automated order emails are P1. |
| D17 | Technology choices | Intentionally open | Language/framework, database engine, API style, payment provider, background-job mechanism and host are chosen after reviewing these stories. The requirements do not imply microservices. |
| D18 | Free orders and payment minima | Proposed | P0 supports strictly positive prices and totals that meet the selected provider’s sandbox minimum. Before ENG-04, decide whether codes are capped to that minimum or introduce an explicit zero-total order flow; never send an unsupported amount to the provider. |
| D19 | Bag after payment | Proposed | Only a verified payment that confirms an order with valid stock allocation removes its reviewed selections once. Late captures routed to compensation do not. Preserve later additions, unrelated lines and newly re-added selections; do not clear the entire bag. Failure/pending/expiry preserves selections for normal revalidation. |

Changing a proposed policy should update the affected acceptance criteria before implementation. No framework, database vendor, provider or hosting bill is being committed by this document.

## 3. Backlog overview

| Epic | Scope | P0 | P1 | P2 |
|---|---|---:|---:|---:|
| ACC | Accounts and permissions | 6 | 4 | 0 |
| CAT | Catalogue and discovery | 7 | 1 | 0 |
| BAG | Shopping bag | 6 | 1 | 0 |
| CHK | Checkout | 5 | 0 | 0 |
| INV | Inventory | 4 | 0 | 0 |
| PAY | Sandbox payments | 6 | 0 | 0 |
| ORD | Customer orders | 5 | 0 | 1 |
| ADM | Store administration | 9 | 1 | 0 |
| RET | Cancellations, returns and refunds | 0 | 4 | 0 |
| ENG | Saved items and store growth | 0 | 2 | 4 |
| COM | Transactional communications | 0 | 3 | 0 |
| QLT | Inclusive experience and customer control | 2 | 1 | 0 |

## 4. User stories and acceptance criteria

Acceptance criteria deliberately include rejection, ownership, retry and lifecycle cases where they affect the user’s result. Detailed API schemas, code tasks and estimates should be derived later from the selected stories.

### ACC — Accounts and permissions

#### ACC-01 · Create a customer account · P0

As a visitor, I want to register an account, so that I can check out and return to my orders.

**Depends on:** None; foundational capability.
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A valid registration creates one customer account with a unique normalized email address; duplicate submissions do not create extra accounts.
- Missing or invalid fields show useful field errors; the customer role cannot be changed through submitted registration data.
- Credentials follow the documented authentication policy, never appear in logs or returned data, and successful registration preserves the current bag.

#### ACC-02 · Sign in and maintain a session · P0

As a customer, I want to sign in to my account, so that I can access my bag and purchases.

**Depends on:** ACC-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Valid credentials establish an authenticated session and return the shopper to the intended shopping step.
- Incorrect credentials produce a generic failure without revealing whether a particular account exists; repeated abuse is limited under EN-02.
- Refreshing a page preserves an unexpired session; expiry requires sign-in again and does not silently authorize protected actions.

#### ACC-03 · Sign out · P0

As a signed-in customer, I want to end my session, so that the next person using the device cannot access my account.

**Depends on:** ACC-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Signing out invalidates that session and removes access to private pages and server operations, including through browser back navigation.
- The account-owned bag remains saved for a later sign-in; the signed-out browser does not expose its private contents.
- An expired or already-ended session can be signed out without an error loop.

#### ACC-04 · Recover account access · P0

As a customer, I want to reset a forgotten password, so that I can regain access without staff changing it for me.

**Depends on:** ACC-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Submitting a recovery request gives the same public response for existing and unknown addresses; email delivery can use a development inbox.
- A valid, time-limited recovery link can set a password once; expired, invalid and reused links cannot change credentials.
- After recovery, the old password no longer works and existing sessions are revoked under the documented session policy.

**Reference:** [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) informs the recovery and credential controls.

#### ACC-05 · Restrict store management to an administrator · P0

As the store owner, I want to access management tools through a separate privileged role, so that customers cannot change the store.

**Depends on:** None; foundational capability.
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A documented development bootstrap creates the initial administrator without a public administrator sign-up option.
- Unauthenticated and customer accounts cannot perform management operations even when calling them directly rather than using the UI.
- Ordinary registration, profile editing and request parameters cannot grant or change administrative privileges.

#### ACC-06 · Protect each customer’s resources · P0

As a customer, I want to access only my own private shopping data, so that other shoppers cannot read or modify it.

**Depends on:** ACC-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Every private bag, address, saved-item and order operation checks the authenticated owner; changing an identifier does not grant access.
- A customer cannot read another customer’s order, payment reference, contact details or address; public catalogue data remains publicly readable.
- New resource actions are denied unless explicitly authorized, and cross-account read and write attempts are tested.

**Reference:** [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) supports request/resource permission checks and explicit authorization.

#### ACC-07 · Verify my email address · P1

As a customer, I want to verify the email on my account, so that account communications go to an address I control.

**Depends on:** ACC-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A verification link is time limited, single use and bound to the intended account and address.
- Resending is rate limited; an expired link has a recovery path and an already-verified account is handled harmlessly.
- Any feature that requires verified email clearly states that requirement; a verified state is not inferred from opening a page.

#### ACC-08 · Manage basic profile details · P1

As a customer, I want to edit my name and credentials, so that my account stays useful as my details change.

**Depends on:** ACC-02, ACC-06
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can update my display/contact name with validation without modifying historical order snapshots.
- Changing credentials requires proof of current access; a new email is verified before replacing the existing account email.
- Private profile fields and role changes cannot be set through unrecognized or hidden request fields.

#### ACC-09 · Manage an address book · P1

As a customer, I want to save and select delivery addresses, so that repeat checkout takes less effort.

**Depends on:** ACC-06, CHK-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can add, edit, delete and choose a default address within my account.
- Checkout copies the selected address into the order; later address-book changes do not alter previous orders.
- Unsupported regions and invalid required fields are rejected using the same rules as checkout.

#### ACC-10 · Check out without creating an account · P1

As a visitor, I want to buy with a contact email and address alone, so that account creation does not interrupt checkout.

**Depends on:** CHK-01, PAY-02, ORD-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A guest can complete the same validated payment and stock flow without receiving customer-account privileges.
- Guest order access requires proof tied to that order, such as a secure emailed access link; an order number or email alone does not grant access.
- Creating an account later never attaches orders solely because a submitted email matches; ownership must be proven.

### CAT — Catalogue and discovery

#### CAT-01 · Browse the published catalogue · P0

As a visitor, I want to see products currently offered by the store, so that I can discover things to buy.

**Depends on:** ADM-06
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- Only published, non-archived products are included in public listings; drafts are inaccessible through guessed links.
- Each result shows a name, lead image or intentional fallback, current price and currency, and a clear route to its details.
- Empty, loading and unavailable-service states are distinct and give a useful next action.

#### CAT-02 · Browse departments · P0

As a visitor, I want to browse clothing, home, tech and everyday departments, so that I can narrow the store to my interests.

**Depends on:** CAT-01, ADM-04
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- A department route lists only products assigned to that active department and has a shareable URL.
- Empty departments have a deliberate empty state; unknown or archived departments do not show unrelated products.
- Department names come from managed catalogue data rather than separate inconsistent frontend lists.

#### CAT-03 · Search for products · P0

As a visitor, I want to search by product name and relevant catalogue text, so that I can find an item without knowing its department.

**Depends on:** CAT-01
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- A trimmed, case-insensitive query matches the documented searchable fields; empty search returns a clear default catalogue view.
- Only public products are returned, and the query can be combined with department and price filters.
- An unmatched search preserves the query and offers clearing filters or trying another term; input has a documented maximum length.

#### CAT-04 · Filter by department and price · P0

As a visitor, I want to combine useful filters, so that I can reduce a large result set.

**Depends on:** CAT-01, CAT-02
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- Selected department and price criteria apply together; displayed results and result count use the same criteria.
- Price boundaries have defined inclusive/exclusive behavior and respect the active currency; invalid ranges return validation feedback.
- Filters are reflected in the URL, survive refresh and can be cleared; changes reset pagination safely.

#### CAT-05 · Sort catalogue results · P0

As a visitor, I want to sort results by price or recency, so that I can compare items in a useful order.

**Depends on:** CAT-01
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- Price ascending, price descending and newest-first are supported; ties have a deterministic secondary order.
- Sorting respects the current search and filters and resets to the beginning of the result set.
- Unsupported sort values use a documented default rather than exposing arbitrary data fields.

#### CAT-06 · Browse bounded result pages · P0

As a visitor, I want to move through manageable pages of products, so that a growing catalogue stays usable.

**Depends on:** CAT-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Each request has a documented default and maximum page size; a shopper can move forward and back without duplicate or missing items in an unchanged catalogue.
- The chosen paging method works with filters and sorting, with a stable ordering and a visible position or continuation state.
- An exhausted or invalid page has a clear recovery path rather than an unbounded response or server error.

#### CAT-07 · Inspect a product and its variants · P0

As a shopper, I want to see an item’s details, images, price and options, so that I can decide which exact item I want.

**Depends on:** CAT-01, ADM-02
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- The detail view shows category-relevant description, images, currency and price, and required choices such as size or color.
- A selectable combination maps to one valid sellable variant; impossible combinations cannot be added to the bag.
- An archived product has a deliberate unavailable view, and products without images or optional attributes still render correctly.

#### CAT-08 · Filter category-specific attributes · P1

As a shopper, I want to filter attributes relevant to the department, so that I can compare the details that matter for those products.

**Depends on:** CAT-04, ADM-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Only meaningful filters appear for a category, such as clothing size or a declared tech attribute; arbitrary free-text fields do not become filters.
- Filter options and result counts are derived from the managed published catalogue and combine with existing search/price criteria.
- An invalid or no-longer-available filter is handled explicitly and can be removed without losing the entire shopping context.

### BAG — Shopping bag

#### BAG-01 · Add an exact variant to my bag · P0

As a shopper, I want to add a product with its required choices, so that I can collect items before checkout.

**Depends on:** CAT-07, INV-01
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- Adding requires a valid published product and variant and an integer quantity within stock and the purchase cap.
- The same product/variant merges into one bag line; a different size or color remains a distinct line.
- A successful add updates the bag and confirms the selected item; client-supplied prices are never accepted as authoritative.

#### BAG-02 · Change quantities and remove items · P0

As a shopper, I want to edit my bag, so that it reflects what I intend to purchase.

**Depends on:** BAG-01
**Prototype coverage:** Existing prototype; backend still required.

**Acceptance criteria**

- I can increase, decrease and explicitly remove lines; invalid, negative, fractional or excessive quantities are rejected.
- Visible line totals, item count and subtotal update consistently after a successful change.
- Removing the last item shows an empty bag; a failed update preserves the previous valid state and explains recovery.

#### BAG-03 · Retain an anonymous bag · P0

As a visitor, I want to keep my bag when I refresh or return on the same browser, so that I do not have to start again.

**Depends on:** BAG-01
**Prototype coverage:** Existing browser-only behavior; server ownership rules are new.

**Acceptance criteria**

- A browser can resume its anonymous bag for a documented retention period without becoming an authenticated account.
- Anonymous bag access uses an unguessable association; one visitor cannot retrieve another visitor’s bag by changing a short identifier.
- Expired or unavailable storage falls back gracefully, and no claim is made that an anonymous bag follows me to another device.

#### BAG-04 · Retain my account bag across devices · P0

As a signed-in customer, I want to see my saved bag on another signed-in device, so that my shopping can continue anywhere.

**Depends on:** BAG-01, ACC-02, ACC-06
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Successful bag edits are stored against the customer account and appear after signing in on another browser.
- Only the owner can read or change that bag; signing out does not delete it or expose it to a later signed-out visitor.
- The server revalidates current products, quantities and prices when the saved bag is loaded.

#### BAG-05 · Preserve shopping when signing in · P0

As a visitor with a bag, I want to combine my current selections with my account bag, so that signing in does not lose my work.

**Depends on:** BAG-03, BAG-04
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- On successful sign-in or registration, identical variants combine under the documented stock/cap policy and different variants remain separate.
- Unavailable lines or quantities that must be reduced are shown explicitly; a merge never silently purchases or discards a valid selection.
- Refreshing or repeating sign-in does not merge the same anonymous bag twice; after sign-out it cannot expose the private merged account bag.

#### BAG-06 · Resolve simultaneous bag edits · P1

As a customer shopping in multiple tabs, I want to know when my bag changed elsewhere, so that I do not accidentally overwrite a newer selection.

**Depends on:** BAG-04
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A stale edit is either safely applied to the current bag or rejected with a refresh prompt under a documented concurrency policy.
- The UI shows the authoritative current quantity and total after a conflict rather than presenting two successful incompatible states.
- Checkout always uses a specific reviewed bag revision regardless of whether live tab synchronization is implemented.

#### BAG-07 · Keep my bag correct after a purchase · P0

As a customer, I want to remove only the selections I successfully purchased, so that my next shopping session keeps the things I have not bought.

**Depends on:** BAG-02, PAY-02, INV-03
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Only verified payment that confirms the order with a valid stock allocation removes its purchased reviewed selections from the associated bag, exactly once. A late capture routed to compensation without order confirmation does not remove them; the entire current bag is never cleared.
- If checkout contains 2 units and I add 1 more while payment is pending, success leaves that later unit in my bag. Unrelated lines and selections removed then newly re-added after checkout are preserved.
- Pending, declined, abandoned, expired or unsuccessfully cancelled payment does not clear selections. Repeated success notifications cannot subtract more items, and later stock/price changes still trigger normal bag revalidation.

### CHK — Checkout

#### CHK-01 · Continue shopping through account-based checkout · P0

As a shopper ready to buy, I want to enter checkout without losing my bag, so that I can complete the first supported purchasing flow.

**Depends on:** ACC-02, BAG-05
**Prototype coverage:** Existing simulated flow; sign-in gate is new.

**Acceptance criteria**

- The MVP requires a customer account before payment; a signed-out shopper returns to checkout after signing in or registering.
- An empty bag cannot create an order or payment session; unavailable selections have an explicit correction step.
- If P1 guest checkout is later enabled, the entry flow changes without weakening ownership or price checks.

#### CHK-02 · Supply a valid contact and delivery address · P0

As a customer, I want to enter the details needed for delivery, so that the store knows where the order belongs.

**Depends on:** CHK-01
**Prototype coverage:** Existing form; validation and persistence are new.

**Acceptance criteria**

- Required contact and address fields are defined for the chosen demo country; field-specific validation preserves previously valid input.
- Unsupported destinations are rejected before payment; changing the destination invalidates any quote it affects.
- The reviewed contact and address are copied into the checkout/order snapshot and are not silently changed by later profile edits.

#### CHK-03 · Receive a trustworthy checkout quote · P0

As a customer, I want to see the full payable amount before payment, so that there are no hidden or manipulated totals.

**Depends on:** CHK-02, BAG-02, INV-01
**Prototype coverage:** Existing illustrative totals; authoritative calculation is new.

**Acceptance criteria**

- The server calculates item prices, quantities, currency, shipping and the explicitly disclosed demo tax treatment from managed data.
- The quote states subtotal, shipping, any applicable discount/tax and total; monetary arithmetic follows one exact minor-unit rounding rule.
- The client cannot lower prices, change currency or bypass shipping rules by editing the request; quote identity and expiry are recorded.

#### CHK-04 · Review the exact purchase before paying · P0

As a customer, I want to review items, variants, quantities, address and total, so that I can consent to the exact purchase.

**Depends on:** CHK-03
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- The final review identifies every selected variant, quantity, delivery details and itemized total in one currency.
- I can return to correct a detail; changing a priced input creates a fresh quote and requires review again.
- Starting payment freezes that reviewed snapshot for its validity window; later catalogue changes do not rewrite the submitted amount.

#### CHK-05 · Recover from changed prices or availability · P0

As a customer, I want to be told when my bag can no longer be fulfilled as reviewed, so that I can decide whether to continue.

**Depends on:** CHK-03
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Starting the initial checkout or a fresh checkout after expiry revalidates current price, publication state, variant validity and stock before creating a payable order/hold.
- A changed total or unavailable line is displayed with a correction/review action; the application does not silently accept a higher charge or substitute an item.
- An expired quote or reservation cannot be paid as though still valid; a fresh checkout uses current data.
- Retrying a resolved declined attempt within the original valid frozen order/hold uses that snapshot and its publication grant, even if the current catalogue price changed or the product was archived; it does not create a fresh catalogue purchase.

### INV — Inventory

#### INV-01 · See current variant availability · P0

As a shopper, I want to know whether my chosen option is available, so that I can avoid trying to buy an unavailable item.

**Depends on:** CAT-07, INV-04
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Availability is tracked per sellable variant, including a default variant for products without visible options.
- Available quantity reflects stock already held for valid checkouts, not only the last manually entered stock figure.
- Out-of-stock variants cannot be newly added or checked out; the bag is a selection and does not itself reserve stock.

#### INV-02 · Hold stock safely during payment · P0

As a customer starting payment, I want to have the chosen items held for a short period, so that another checkout cannot buy the same last unit.

**Depends on:** CHK-03, INV-01
**Prototype coverage:** Backend behavior; availability indicators extend existing UI.

**Acceptance criteria**

- Creating a checkout hold is all-or-nothing for all lines; if one line is short, no partial hold or payable order is left behind.
- When two customers attempt the last unit concurrently, at most one obtains a payable reservation and available stock never becomes negative.
- A hold has a recorded expiry and ownership; repeating the same logical checkout request does not reserve stock twice.

#### INV-03 · Release and consume stock exactly once · P0

As the store operator, I want to free abandoned holds and finalize paid ones correctly, so that stock does not vanish or become oversold.

**Depends on:** INV-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A verified successful payment consumes its still-valid hold once; failed/abandoned or expired checkouts release held stock under the lifecycle policy.
- Repeated cleanup, cancellation or payment events cannot consume or release the same units twice; a retryable declined payment may retain its hold only until the original expiry.
- A late successful payment without a valid hold does not create a fulfillable order; it enters the PAY-06 compensation path.

#### INV-04 · Adjust variant stock with a reason · P0

As an administrator, I want to record new stock and corrections, so that availability reflects the demo inventory.

**Depends on:** ACC-05, ADM-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can adjust stock for a specific variant with an integer quantity and reason; invalid or negative resulting stock is rejected.
- Adjustments do not overwrite active holds; reducing physical stock below already-held quantities is blocked and explained.
- The adjustment records actor, time and before/after quantity; repeating an acknowledged adjustment does not apply it twice.

### PAY — Sandbox payments

#### PAY-01 · Pay through a sandbox payment flow · P0

As a customer, I want to complete payment in a provider test environment, so that I can exercise a realistic purchase without spending real money.

**Depends on:** CHK-04, INV-02, ORD-01, PAY-03
**Prototype coverage:** Existing fake confirmation must be replaced.

**Acceptance criteria**

- Only a supported sandbox/test integration is enabled; the application and payment flow clearly identify the demo environment.
- The payment request uses the server-owned order amount, currency and reference; the application does not collect or store raw card details.
- Success, decline and customer-abandonment scenarios can be demonstrated using provider-supported test methods, with a path back to the order.

#### PAY-02 · Confirm payment from a trusted provider result · P0

As a customer and store operator, I want to have order payment reflect the provider’s verified result, so that an unpaid order cannot masquerade as paid.

**Depends on:** PAY-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A browser redirect, query parameter or client request alone cannot mark an order paid; an authenticated server/provider verification establishes the result.
- Incoming notifications are authenticated and matched to the expected provider account, environment, order, amount and currency; mismatches do not fulfill the order.
- Duplicate and out-of-order provider messages have no duplicate business effects and cannot regress a completed payment to an earlier state.

**Reference:** [Stripe webhook documentation](https://docs.stripe.com/webhooks) is one concrete example of authenticating and handling repeated/out-of-order provider events; the provider is not selected yet.

#### PAY-03 · Submit or retry the same checkout safely · P0

As a customer on an unreliable connection, I want to retry a checkout request safely, so that I do not create duplicate orders, stock holds or charges.

**Depends on:** CHK-04
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Double-clicking, network retries and repeating the same checkout identity return the same logical order/payment attempt rather than creating another purchase.
- Reusing a request identity for materially different items, address, currency or total is rejected and requires a new reviewed checkout.
- There is at most one active provider payment attempt for a logical order; uncertainty about a previous attempt is resolved before starting another.

**Reference:** [Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests) illustrates provider-side safe retries. The application must separately protect its order, bag and inventory effects.

#### PAY-04 · Recover from a declined or abandoned payment · P0

As a customer, I want to understand why payment did not complete and try again, so that I can finish without rebuilding a valid bag.

**Depends on:** PAY-01, PAY-02, INV-03
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A decline or abandonment is shown accurately and does not produce a paid confirmation; valid bag contents are retained.
- A retry can create a new provider attempt only after the prior one is resolved and the reviewed order/hold remains valid.
- If the reservation or quote expired, I must obtain and review a new checkout rather than reusing the old payable snapshot.

#### PAY-05 · Understand a payment that is still processing · P0

As a customer, I want to see a pending state while payment is being confirmed, so that I do not retry blindly or mistake uncertainty for success.

**Depends on:** PAY-02, ORD-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Returning before provider confirmation shows processing/pending with an order reference and a safe refresh/status action.
- Refreshing or reopening the order eventually shows its authoritative current result without creating another payment attempt.
- A prolonged unknown result remains visibly unresolved and gives a recovery/support reference rather than claiming failure or success without evidence.

#### PAY-06 · Reconcile missed or late payment results · P0

As the store operator, I want to resolve payments that did not synchronize normally, so that a captured sandbox payment is not lost or fulfilled without stock.

**Depends on:** PAY-02, INV-03, ADM-10
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A reconciliation action or retryable background process can query the provider using a stored reference when notification processing failed or remained uncertain.
- A verified payment arriving after its stock hold expired is marked needs-review and cannot ship; under the proposed policy a full sandbox refund is requested safely.
- Refund/reconciliation failures remain visible with a retry path; successful compensation cancels the order without releasing stock that was already released.

### ORD — Customer orders

#### ORD-01 · Create a durable order snapshot · P0

As a customer starting checkout, I want to have the reviewed purchase recorded once, so that its meaning survives catalogue changes and connection loss.

**Depends on:** CHK-04, INV-02, PAY-03
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Before provider payment starts, one durable awaiting-payment order records the owner, item/variant descriptions, quantities, unit prices, totals, currency, contact and address.
- Later product, address or price edits and archiving do not rewrite that historical snapshot.
- The order, checkout identity and reservation are consistently linked; a partial failure cannot leave a paid-looking order or an untracked stock hold.

#### ORD-02 · View my order and payment status · P0

As a customer, I want to open an order detail page, so that I can check what I bought and what is happening.

**Depends on:** ORD-01, PAY-02, ACC-06
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- The owner can see the order snapshot, reference, payment state, fulfillment state and relevant event times.
- Other customers cannot access the order by guessing its reference, and archived product links do not prevent reading purchased item details.
- Awaiting-payment, paid, failed/pending, cancelled, refunded and needs-review states are distinguishable and do not expose internal secrets.

#### ORD-03 · Browse my order history · P0

As a customer, I want to list previous orders, so that I can find purchases after leaving checkout.

**Depends on:** ORD-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- The account history is scoped to its owner and lists bounded pages in a deterministic newest-first order.
- Each row shows order date, reference, total/currency and clear status, with a link to details.
- A first-time customer has an empty state; cancelled and refunded orders remain visible rather than disappearing.

#### ORD-04 · Cancel an unpaid checkout · P0

As a customer, I want to abandon an unpaid order explicitly, so that its hold can be released and I understand the outcome.

**Depends on:** ORD-01, INV-03, PAY-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can request cancellation only for my eligible unpaid order; the provider attempt is resolved/cancelled before presenting a definitive cancelled outcome.
- If payment succeeds concurrently, the system does not release a paid order as though unpaid; it follows verified payment and compensation rules.
- A completed unpaid cancellation releases the hold once, preserves the order record and does not create a refund for money never captured.

#### ORD-05 · Follow manual fulfillment · P0

As a customer, I want to see whether my order has shipped or been delivered, so that I know what the store has done after payment.

**Depends on:** ORD-02, ADM-08
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- The order displays the administrator-recorded unfulfilled, shipped and delivered states with their event times.
- A valid tracking reference/link is displayed only if supplied; the MVP does not imply a live carrier integration.
- The customer cannot mark an order shipped/delivered or change fulfillment state by manipulating the request.

#### ORD-06 · Buy a previous order again · P2

As a customer, I want to add previous purchases to my current bag, so that repeat shopping is quicker.

**Depends on:** ORD-02, BAG-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Reordering uses the current published products, variants, prices and stock rather than copying an old payable total.
- Available variants are added under normal bag rules; missing or changed variants are identified and never silently substituted.
- The old order is unchanged, and adding to the bag does not itself place or pay for a new order.

### ADM — Store administration

#### ADM-01 · Create and edit draft products · P0

As an administrator, I want to manage product content privately, so that I can prepare a catalogue before showing it to shoppers.

**Depends on:** ACC-05
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can create a draft with a name, description, department assignment and category-relevant attributes, and save/edit it before publication.
- Invalid required fields and unsafe content are rejected; ordinary customer requests cannot create or update products.
- Drafts remain invisible in every public listing, search result and direct product route.

#### ADM-02 · Manage sellable variants · P0

As an administrator, I want to define the actual options for a product, so that orders refer to an unambiguous SKU.

**Depends on:** ADM-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Each sellable size/color combination has a unique SKU within the store; products without visible options still have a default variant.
- Duplicate or impossible option combinations are rejected and a required option cannot be omitted at purchase.
- Removing or disabling a variant prevents new purchases without deleting order history; held variants cannot be destructively changed mid-checkout.

#### ADM-03 · Upload and organize product images · P1

As an administrator, I want to manage product media, so that the catalogue can be maintained without editing source files.

**Depends on:** ADM-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can upload supported image formats within declared size limits, set a lead image/order and provide meaningful alternative text.
- Content and format are validated; unsafe or disallowed files and unauthorized uploads are rejected, and image ownership/use rights can be recorded.
- Replacing/removing an image leaves a deliberate fallback and does not break historical order details; the MVP may initially use validated pre-seeded image references.

#### ADM-04 · Manage departments and category data · P0

As an administrator, I want to organize products across multiple departments, so that navigation and filters match what the store sells.

**Depends on:** ACC-05
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can create, rename and order active departments and assign products consistently, starting with the four prototype departments.
- A category in use cannot be deleted into dangling product references; it must be reassigned or archived under a documented rule.
- Renaming or archiving has a predictable route behavior and does not corrupt order snapshots or reveal drafts.

#### ADM-05 · Set variant prices · P0

As an administrator, I want to set current catalogue prices in the chosen currency, so that the shop and checkout agree on what is payable.

**Depends on:** ADM-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- P0 prices use the declared currency/minor-unit rules, are strictly positive and meet the selected sandbox provider’s minimum payable amount; invalid edits are rejected.
- Price changes appear in new catalogue/checkout quotes but do not rewrite an active frozen checkout or a historical order.
- Price edits are authorized, recorded and cannot be triggered through a shopper’s bag payload.

#### ADM-06 · Publish, unpublish and archive products · P0

As an administrator, I want to control which products can be bought, so that unfinished and discontinued items are handled deliberately.

**Depends on:** ADM-01, ADM-02, ADM-04, ADM-05, INV-04
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Publication requires the documented minimum content, valid department and at least one valid priced variant; zero stock is an explicit out-of-stock listing rather than a corrupt product.
- Unpublishing/archiving removes the item from new discovery and purchases while preserving existing bag warnings and order history.
- Existing frozen checkout holds are honored until expiry under the agreed publication policy; catalog removal does not silently delete a paid order.

#### ADM-07 · Find and inspect customer orders · P0

As an administrator, I want to search the store’s order queue, so that I can handle purchases and payment exceptions.

**Depends on:** ACC-05, ORD-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A bounded order list supports reference search and filters for payment, fulfillment and exception state.
- Order details show the immutable purchase snapshot and only the private information needed for support/fulfillment.
- Unpaid and needs-review orders are clearly separated from paid fulfillable orders; list access is denied to customers.

#### ADM-08 · Record manual shipping and delivery · P0

As an administrator, I want to progress a paid order through fulfillment, so that the customer and store share an accurate status.

**Depends on:** ADM-07, PAY-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Only a confirmed, paid, unfulfilled order without a blocking refund/review operation can be marked shipped.
- I can record shipping and later delivery with optional validated tracking details; invalid backwards transitions are rejected.
- Repeated requests do not create duplicate fulfillment events, and actor/time are recorded for each valid transition.

#### ADM-09 · Inspect important management changes · P0

As the store owner, I want to see who changed consequential store data, so that I can diagnose errors and learn from the system.

**Depends on:** ACC-05
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Product publication, price/stock changes, fulfillment and refund actions record actor, timestamp, target, reason where relevant and outcome.
- The audit history is readable only by an authorized operator and cannot be edited through ordinary product/order management.
- Audit entries support tracing a problem without storing passwords, authentication tokens, raw payment data or unnecessarily duplicating customer addresses.

#### ADM-10 · Issue a full sandbox refund · P0

As an administrator, I want to refund an eligible captured sandbox payment, so that mistakes and payment compensation can be resolved.

**Depends on:** ADM-07, PAY-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A full refund requires an eligible captured payment, explicit confirmation and a reason; a never-paid or already-fully-refunded order cannot be refunded again.
- The application requests the refund safely and records its provider-confirmed pending/succeeded/failed result; clicking the button is not proof of a completed refund.
- Recording a refund request blocks concurrent shipping before the external request starts. For an unfulfilled order, verified full refund success cancels the order and restores only stock previously consumed for that order, once; an expired/released hold does not create restock.
- A failed/unknown refund does not cancel the order as refunded or restore stock. It remains blocked in needs-review until retried or explicitly resolved; fulfillment may resume only after verifying no refund happened and deliberately clearing the blocking request.
- Repeated requests and provider messages do not duplicate refunds or restock. A shipped/delivered order retains its fulfillment history after a full refund, and stock returns only through receipt/inspection under the later returns flow.

### RET — Cancellations, returns and refunds

#### RET-01 · Request cancellation of a paid unshipped order · P1

As a customer, I want to ask to cancel before shipping, so that I can correct an unwanted purchase.

**Depends on:** ORD-02, ADM-10
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Only the owner can request cancellation of an eligible paid unshipped order; repeated requests share one visible case.
- The request shows pending/approved/rejected status and the store’s reason; requesting alone does not mark money refunded.
- Cancellation and shipping cannot both win a race; an approved cancellation blocks shipping and restocks unfulfilled units once under the refund policy.

#### RET-02 · Request a return after delivery · P1

As a customer, I want to request a return for specific delivered items, so that the store can review my request.

**Depends on:** ORD-05
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- The request identifies order lines, quantities and a reason; I cannot return another account’s items or more than the unreturned purchased quantity.
- Eligibility uses the documented configurable demo return window from the recorded delivery time, with a clear reason if ineligible.
- The request has a stable reference and visible status; opening it does not itself refund money or put physical stock back on sale.

#### RET-03 · Review and receive returned goods · P1

As an administrator, I want to approve/reject returns and record receipt, so that refunds and inventory follow what actually happened.

**Depends on:** RET-02, ADM-10, INV-04
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- I can record a decision and reason, then separately record received quantities and whether each item is suitable for resale.
- Only inspected resaleable returned units are restocked, once; damaged or never-received items do not increase sellable inventory.
- The return decision, receipt, stock effect and associated refund remain linked and visible to authorized staff and appropriately summarized to the customer.

#### RET-04 · Refund part of an order · P1

As an administrator, I want to refund eligible lines or quantities, so that a partial return does not require refunding the entire order.

**Depends on:** RET-03, ADM-10
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- The requested refund is based on the original paid snapshot and any original allocated discounts, never current catalogue prices.
- Combined successful and pending refunds cannot exceed the original captured amount; concurrent requests cannot bypass the remaining-refundable limit.
- Refund state and inventory effects are tracked separately, and the customer sees what was refunded and what remains paid.

### ENG — Saved items and store growth

#### ENG-01 · Save products to my account · P1

As a customer, I want to save a product for later across devices, so that I can come back when I am ready to buy.

**Depends on:** ACC-06, CAT-07
**Prototype coverage:** Existing browser-only favorites; cross-device persistence is new.

**Acceptance criteria**

- Saving/removing a product is owned by the customer and safe to repeat; the same product is not saved twice.
- My collection is available on another signed-in device and has a clear empty state.
- Existing browser-only favorites can be imported once on sign-in with explicit handling for unavailable products.

#### ENG-02 · Understand unavailable saved products · P1

As a customer, I want to see when saved products become unavailable, so that my saved list stays trustworthy.

**Depends on:** ENG-01, INV-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A saved product that becomes out of stock remains identifiable with an unavailable label and cannot bypass normal stock checks.
- An archived/deleted-from-sale product has a deliberate unavailable row or removal notice instead of a broken detail route.
- Saving does not reserve inventory or freeze a price, and displayed prices use current catalogue data.

#### ENG-03 · Leave and moderate purchase-based reviews · P2

As a customer, I want to review a product I purchased, so that other shoppers can learn from real purchase experience.

**Depends on:** ORD-05, ACC-06
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Only an eligible purchaser can leave a review under the documented one-review-per-product policy; ratings and text are validated.
- A customer can edit/remove their own review, and aggregate ratings use only visible eligible reviews.
- An administrator can hide abusive/spam content with an audited reason without altering the customer’s rating into a more favorable one.

#### ENG-04 · Apply a promotional code · P2

As a customer, I want to apply a valid offer before payment, so that the reviewed total reflects the offer.

**Depends on:** CHK-03
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A managed code has explicit value, eligibility, dates, usage limits and stacking rules; expired/ineligible codes explain rejection.
- The server computes and snapshots the discount, and usage limits remain correct under concurrent checkouts and retries.
- Cancellation/refund and quote expiry use a defined usage-release/allocation policy; the total cannot become invalid or negative.

#### ENG-05 · Manage homepage selections · P2

As an administrator, I want to curate featured products and campaign collections, so that the homepage can evolve without code changes.

**Depends on:** ADM-06
**Prototype coverage:** Existing hard-coded homepage edit; managed content is new.

**Acceptance criteria**

- I can choose/order published products for named homepage collections with a start/end schedule if scheduling is enabled.
- Drafts and archived items never leak through a campaign; an empty collection falls back intentionally.
- Featured placement never changes product price, availability or eligibility rules.

#### ENG-06 · View useful store metrics · P2

As the store owner, I want to see a small sales and operations summary, so that I can understand the project’s behavior.

**Depends on:** PAY-02, ADM-07, ADM-10
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A selected date range shows paid orders, gross captured amount, successful refunds, net captured amount and low-stock variants with explicitly defined meanings.
- Unpaid/failed orders and duplicate provider events do not inflate sales; sandbox activity is labeled as test activity.
- Metrics are administrator-only, bounded and reconciled to underlying orders; visits and conversion are not invented when no visit tracking exists.

### COM — Transactional communications

#### COM-01 · Receive an order confirmation · P1

As a customer, I want to receive a confirmation after verified payment, so that I can keep the order reference outside the website.

**Depends on:** PAY-02, ORD-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- A verified paid order schedules one logical confirmation containing reference, itemized purchase summary and a safe link to the order.
- Duplicate payment messages do not schedule duplicate logical emails; delivery uses a development inbox or explicit sandbox allowlist.
- A delivery failure does not roll back payment or stock and remains retryable and visible to the operator.

#### COM-02 · Receive fulfillment and refund updates · P1

As a customer, I want to receive important status changes, so that I do not need to keep checking the store.

**Depends on:** COM-01, ADM-08, ADM-10
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Shipping, cancellation and completed refund changes generate accurate messages using recorded state rather than optimistic button clicks.
- Messages exclude credentials, raw provider payloads and unneeded private data and do not become marketing subscriptions.
- Retrying a failed delivery preserves the same logical notification identity and cannot repeat the underlying business operation.

#### COM-03 · Inspect and retry failed notifications · P1

As the store operator, I want to see delivery failures and retry them, so that communications can recover without changing orders.

**Depends on:** COM-01
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- An authorized operator can see notification type, linked order, attempt time and delivery status without viewing unnecessary message secrets.
- A retry sends only an eligible unsent/failed notification and records its outcome; it cannot charge, refund or ship an order.
- Automatic retries have a documented limit/backoff and unresolved failures remain visible rather than retrying forever.

### QLT — Inclusive experience and customer control

#### QLT-01 · Shop with keyboard, assistive technology or a small screen · P0

As a shopper using different devices or access methods, I want to complete discovery and checkout without losing context, so that the store is usable beyond one desktop setup.

**Depends on:** CAT-07, BAG-02, CHK-04, ORD-02
**Prototype coverage:** Existing responsive shell; new screens must preserve its quality.

**Acceptance criteria**

- Core shopper and administrator controls work with keyboard navigation, visible focus, meaningful labels and appropriate dialog focus/escape behavior.
- Narrow layouts retain every essential shopping action without horizontal overflow, clipped totals or inaccessible variant choices.
- Validation and important status changes are available as text and programmatically associated/announced where appropriate; contrast and target sizes are checked against the declared accessibility target.

**Reference:** [W3C WAI form notifications](https://www.w3.org/WAI/tutorials/forms/notifications/) informs the form-feedback criterion, alongside the broader product accessibility target.

#### QLT-02 · Recover from loading and service errors · P0

As a shopper, I want to understand slow or failed actions and recover, so that I do not lose selections or create duplicate purchases.

**Depends on:** BAG-02, CHK-05, PAY-03, PAY-05
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Catalogue, bag, sign-in and checkout distinguish loading, validation failure, empty results and unavailable service without exposing stack traces.
- Valid form input and bag selections survive a retry where possible, while expired credentials/quotes trigger the correct revalidation.
- A timeout after submitting checkout leads to checking the existing attempt, not an unsafe new charge or a false success screen.

#### QLT-03 · Close my demo customer account · P1

As a customer, I want to close my account and remove optional profile data, so that I can control continued use of my personal information.

**Depends on:** ACC-06, ORD-02
**Prototype coverage:** New or extended UI.

**Acceptance criteria**

- Closure requires proof of access and explains which order records will remain under the explicitly chosen demo retention policy.
- Sessions are revoked and optional profile, saved-address and saved-item data are removed or anonymized as documented.
- Closure does not corrupt order/refund history or bypass unresolved payment operations; real-world retention/legal decisions are outside this sandbox policy.

## 5. Technical enablers — separate from user stories

These are implementation-support capabilities, not artificial “as a system, I want a database” stories. P0 enablers are part of MVP quality; their implementation can be small, provided the outcomes hold.

### EN-01 · Separate environments and protect secrets · P0

- Local/test/demo environments have separate configuration and test data; no live payment credentials are accepted in the demo.
- Secrets remain outside Git, browser bundles and logs; environment-variable names and setup instructions are documented.
- An example configuration contains placeholders only, and seed/admin/demo credentials are not production credentials.

### EN-02 · Secure authentication, requests and uploads · P0

- Authentication uses a maintained mechanism and secure credential/session handling; sensitive operations, session expiry and revocation are enforced server-side.
- All inputs and object/role permissions are validated; abuse controls cover sign-in/recovery/checkout, and the selected authentication mechanism has appropriate CSRF/CORS protections.
- User-controlled content cannot inject executable markup or data queries; any uploads added by ADM-03 receive format/content/size and access checks.

### EN-03 · Preserve transactional data integrity · P0

- Durable relationships and uniqueness enforce account email, SKU, checkout identity and processed-provider-event identity under the chosen normalization policy.
- Checkout holds, order creation, payment effects, refund limits and stock changes remain consistent under concurrent requests, crashes and retries; boundaries are documented.
- Monetary amounts retain currency and exact minor units; migrations are versioned and order snapshots remain readable after catalogue changes.

### EN-04 · Document the frontend/backend contract · P0

- A documented request/response contract covers supported operations, ownership rules, validation errors, bounded lists and status vocabulary.
- Client and server agree how loading, unauthenticated, forbidden, missing, conflicting and retryable failures are represented without leaking internals.
- The contract covers safe retry identities and concurrency outcomes; API style, URL layout and library choices remain implementation decisions.

### EN-05 · Test the consequential failure paths · P0

- Automated integration checks cover at least the last-unit race, atomic multi-line reservation, stock release/consume retry, altered price/owner/role and duplicate checkout.
- Provider scenarios cover invalid signature, wrong amount/currency, duplicate/out-of-order event, missed notification, late success after expiry and repeated refund.
- A repeatable end-to-end sandbox journey covers shopper purchase and administrator fulfillment, with no unexpected real payment or unrestricted email delivery.

### EN-06 · Recover background work after interruption · P0

- Reservation expiry and payment reconciliation are repeatable and resume after a process restart without relying on an open browser tab.
- Work has durable identity and a bounded retry/error path; a crash between an external effect and local acknowledgement cannot duplicate stock/refund/order effects.
- Notifications can use the same capability when enabled, without making email availability a prerequisite for paid-order persistence.

### EN-07 · Make failures diagnosable · P0

- A request/order/payment reference can connect a customer-visible failure to appropriate server diagnostics.
- Unresolved payment/refund exceptions, failed background work and integration failures are visible to the operator with a recovery action or documented procedure.
- Logs redact credentials, session/reset tokens, raw card data and unnecessary personal data; public responses expose no stack traces or secrets.

### EN-08 · Provide repeatable demo data and reset · P0

- A documented seed creates the four departments, varied product variants, useful stock states and sandbox shopper/admin fixtures.
- The developer can reset the dedicated demo environment repeatably without altering another environment or any live resources.
- The walkthrough demonstrates successful, failed, pending, out-of-stock and compensated-payment cases using synthetic people and addresses.

### EN-09 · Back up and restore durable state · P1

- A documented procedure backs up the demo’s durable catalogue, order and inventory data without exposing secrets.
- A restore is exercised in a separate test environment, with checks of representative order snapshots and stock relationships.
- Any unreconciled provider operations after restore have a clear recovery procedure; a backup is not considered verified until a restore succeeds.

### EN-10 · Deliver a reproducible application · P0

- A clean checkout can be configured, migrated, seeded and started using documented commands; frontend and backend revisions are compatible.
- Automated checks run for proposed changes, and deployments fail visibly when required configuration or migrations are missing.
- The deployed demo exposes a health/readiness signal, preserves persistent data across normal application restarts, and has a documented recovery/rollback approach.

### EN-11 · Define and check a modest performance budget · P1

- A documented benchmark uses a named dataset, environment and modest concurrency level instead of an unsupported scale claim.
- Catalogue endpoints are bounded, common discovery paths are measured, and large image uploads are not delivered as unrestricted originals.
- The actual measurements and accepted limits are recorded after choosing the stack/host; this backlog does not invent production throughput targets.

## 6. Backend business rules and lifecycles

The following is a proposed behavior contract, not a database schema. Treat the names as shared vocabulary; choose implementation mechanics after agreeing on the rules.

### Keep payment, order and fulfillment separate

| Record / dimension | Relevant states | Rule |
|---|---|---|
| Order lifecycle | awaiting-payment, confirmed, cancelled, needs-review | A confirmation needs verified payment plus valid stock allocation. Needs-review blocks shipping. Historical orders are not deleted. |
| Payment attempt | new, pending, succeeded, failed, cancelled | Several historical attempts can exist, but at most one is active for an order. A failed attempt does not imply the customer has safely cancelled an unknown earlier attempt. |
| Refund | requested/pending, succeeded, failed | A request is not completed money movement. Aggregate pending and completed refunds cannot exceed captured value. Full refund is P0; partial refund is P1. |
| Fulfillment | unfulfilled, shipped, delivered | Only an eligible paid confirmed order can ship. Refund/cancellation rules must account for goods already shipped. |
| Reservation | active, consumed, released, expired | It can have only one final stock effect. Expiry/release must not be reversed by a stale payment message. |
| Return case (P1) | requested, approved/rejected, received, closed | Authorization, physical receipt, restock and refund are separate recorded decisions. |

### Inventory example: the last unit

For a variant, **available = on-hand − active reservations**. With one unit on hand, two simultaneous requests cannot both reserve it. Reserving 1 changes available from 1 to 0 without consuming physical on-hand stock. Verified payment consumes the reservation and reduces on-hand once. Expiry instead removes the reservation and restores availability without adding a new physical unit. A paid unfulfilled cancellation may later restore the original consumed unit once; a shipped return needs receipt/inspection first.

### State-transition rules that must hold

1. Browsing and ordinary bag edits do not reserve stock.
2. A reviewed checkout freezes item descriptions, chosen variants, prices, address, currency, delivery and total. Creating its stock hold is atomic across all lines.
3. A payment retry preserves the logical order and cannot create another active attempt while the previous result is unknown. A declined attempt may be retried only within the original hold lifetime; expiry requires a fresh quote/checkout.
4. A browser success page cannot prove payment. Authenticate provider results and verify their environment, order, amount and currency before applying any paid effect.
5. A successful payment with an active valid hold confirms the order and consumes stock once. Duplicate notifications do neither again. An older event does not undo newer verified state.
6. Cancellation versus payment and cancellation versus shipping are competing state changes. Only a valid transition wins; the losing request receives the resulting authoritative state.
7. An expired hold followed by a late capture cannot produce an unfulfillable paid order. Under D12 it enters needs-review, requests a full sandbox refund and closes only after verified compensation. Failed compensation stays visible.
8. A refund and a stock movement are different effects. A requested refund blocks shipping but changes no stock. For an unfulfilled order, verified full refund success cancels it and restores consumed stock once; an already-expired/released hold restores nothing. A failed refund remains blocked for explicit resolution. Shipped/delivered orders retain fulfillment history and restock only after return receipt/inspection.
9. Side effects such as stock consumption, refund requests and notifications have stable business identities. Processing retries must not duplicate those effects; a crash must leave recoverable evidence.
10. Old orders remain understandable when catalogue products are renamed, repriced or archived. Neither an address-book edit nor a current price lookup rewrites the order snapshot.
11. Verified purchase success removes only reviewed bag selections once, while retaining later additions, unrelated items and newly re-added selections. Pending, failed and expired attempts do not clear the bag.

### Information the backend will need to represent

Customer and access role; department/category; product; sellable variant/SKU and attributes; media reference; stock balance/adjustment; anonymous or account bag and bag lines; quote/checkout identity; stock reservation; order and immutable order lines/address/totals; payment attempts and verified provider references/events; refunds; fulfillment events; management audit records. Add saved items, address book, notification attempts, return cases, reviews and promotions only when their stories are selected. This is a conceptual inventory, not a required table-per-noun design.

## 7. A realistic student delivery sequence

Build one vertical journey at a time rather than implementing every database model first. Milestones are acceptance checkpoints, not promises of a particular number of weeks. Some infrastructure and audit instrumentation span slices.

### M1 — A real, managed catalogue

An administrator can prepare/publish products; a visitor browses, searches and inspects products supplied by the backend.

**Stories:** ACC-05, ADM-01, ADM-02, ADM-04, ADM-05, INV-04, ADM-06, CAT-01, CAT-02, CAT-03, CAT-04, CAT-05, CAT-06, CAT-07.
**Introduce / extend:** EN-01, EN-02, EN-03, EN-04, EN-08, EN-10.

### M2 — A customer and a durable bag

A shopper registers/signs in, retains selected variants and resumes their account bag; another account cannot access it.

**Stories:** ACC-01, ACC-02, ACC-03, ACC-04, ACC-06, INV-01, BAG-01, BAG-02, BAG-03, BAG-04, BAG-05.

### M3 — A trustworthy checkout before payment

The server produces a reviewed quote and durable pending order; competing checkouts cannot both obtain the last unit.

**Stories:** CHK-01, CHK-02, CHK-03, CHK-04, CHK-05, INV-02, INV-03, PAY-03, ORD-01.
**Introduce / extend:** EN-05, EN-06.

### M4 — The first complete sandbox purchase

A test payment succeeds, declines or stays pending accurately; orders, stock and the remaining bag stay correct after retries.

**Stories:** PAY-01, PAY-02, PAY-04, PAY-05, ORD-02, ORD-03, ORD-04, BAG-07.
**Introduce / extend:** EN-07.

### M5 — An operable, finished MVP

The owner handles paid orders, manual shipping, refunds and payment exceptions; key flows remain accessible and recoverable.

**Stories:** ADM-07, ADM-08, ADM-09, ADM-10, PAY-06, ORD-05, QLT-01, QLT-02.

### M6 — Useful account and operations depth

Choose the P1 stories that improve your portfolio story or learning goals: saved products, address book, guest checkout, communications, returns and restore exercises.


### M7 — Optional merchandising and growth

Only after the reliable shopping loop, consider reviews, codes, curated campaigns, reorder and accurate store metrics.


### MVP exit demonstration

The first complete version can be demonstrated with synthetic data from a clean documented setup: an admin publishes a variant with stock; a visitor finds it and builds a bag; the customer signs in without losing that bag; checkout produces server-calculated totals; a sandbox payment confirms one durable order and consumes stock once; the customer reopens the order; the admin records shipment/delivery. Then demonstrate decline/retry, last-unit contention, stale price, expired reservation, repeated provider notification and one full sandbox refund/late-payment compensation. A successful animation or provider redirect alone is not completion.

### Trim safely if time gets tight

Keep the P0 correctness and ownership rules. Trim optional breadth first: seeded images instead of uploads; manual fulfillment instead of carrier APIs; one currency/region; no P1 guest checkout, reviews, coupon engine or notifications. You can finish M1/M2 as useful intermediate portfolio milestones, but do not describe them as a complete payment-enabled ecommerce MVP.

## 8. Common definition of ready and done

### Before starting a story

- Confirm the referenced product policies that change its outcome, including any open provider/region/auth decisions.
- Identify its prerequisites, principal happy path, invalid inputs, ownership boundaries and meaningful retries/concurrent actions.
- Agree the frontend/backend contract and visible loading/error/empty/pending states before dividing tasks.
- Split a story further if it contains independently deliverable user outcomes; acceptance criteria are not an instruction to create one giant PR.

### Before calling a selected story done

- Its acceptance criteria hold through the actual frontend/backend path; no hard-coded success response substitutes for persistence or provider verification.
- Permission and input checks work when the UI is bypassed; consequential race/retry behavior is covered by appropriate integration tests.
- Persistent results survive normal refresh/restart; failures have a safe recovery path without exposing private data.
- New screens preserve the Common design system and remain usable on narrow screens and with a keyboard.
- Setup/configuration and any data migration are documented. Secrets, real personal information and provider credentials remain out of Git.
- Relevant tests/checks pass and the slice is reviewable through a repeatable demo. A green unit test alone does not prove a complete shopping flow.

## 9. Explicitly outside this project’s first scope

- Independent sellers, seller onboarding, commissions, escrow and payouts.
- Real-money transactions, live customer fulfillment, jurisdiction-specific tax/invoicing or claims of legal compliance.
- Multiple currencies, international delivery calculations, carrier label buying, multiple warehouses or inventory routing.
- Subscriptions, digital entitlements, auctions, gift cards, loyalty points, installment credit or a custom payment/card-vault system.
- AI recommendations, microservices, distributed search infrastructure or real-time synchronization unless a selected story demonstrates the need.

Going live later is a new release decision: replace synthetic catalogue/policies, verify image/product rights, select actual currency/market, review payment/tax/shipping/refund/privacy obligations, exercise restore and reconciliation procedures, and reassess security/accessibility. Sandbox readiness is not a claim of live-commerce readiness.

## 10. Prototype-to-backend traceability

| Current Common surface | Relevant stories | New work hidden behind the existing screen |
|---|---|---|
| Home, departments, search, catalogue | CAT-01–08, ADM-01–06, ENG-05 | Managed published data, consistent filtering/sorting, bounded results, valid variants. |
| Product details and size/color controls | CAT-07, INV-01, BAG-01, ADM-02 | Exact variant identity, stock availability, authoritative prices. |
| Bag drawer | BAG-01–07, ACC-06, CHK-05 | Ownership, durable account bag, merge, stale quantities/prices, safe retries and post-purchase selection handling. |
| Saved products | ENG-01/02 | Cross-device ownership and unavailable-item handling. |
| Checkout and confirmation | CHK-01–05, INV-02/03, PAY-01–06, ORD-01/02 | Trusted quote, reservation, durable order, real sandbox provider states, compensation. |
| Not yet designed: customer account/orders | ACC-01–10, ORD-02–06, RET-01/02, QLT-03 | Account flows, history, private access and customer service requests. |
| Not yet designed: admin workspace | ACC-05, ADM-01–10, INV-04, RET-03/04, ENG-05/06, COM-03 | Catalogue/stock management, fulfillment/refunds, exceptions and audit. |

## 11. Reference guidance

The product priorities and sample commercial rules above are PM proposals for this project, not requirements quoted from these sources. These primary references support the security, retry and accessibility considerations. Provider documentation must be rechecked when you select an integration.

- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) — Supports ACC-05/06 and EN-02: permission checks apply to individual requests and resources, with explicit authorization.
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) — Reference for selecting account, recovery, credential and session controls in ACC-01–04 and EN-02.
- [Stripe webhook documentation](https://docs.stripe.com/webhooks) — Concrete provider example for PAY-02/06: authenticated notifications, duplicate delivery and event-order handling. Stripe is an example, not a selected provider.
- [Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests) — Concrete provider example for safely retrying external operations in PAY-03 and ADM-10. Application order/stock deduplication is still required independently.
- [W3C WAI form notifications](https://www.w3.org/WAI/tutorials/forms/notifications/) — Supports QLT-01/02: understandable form feedback and programmatically associated/announced errors. This is not a complete accessibility-conformance checklist.
