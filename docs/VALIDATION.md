# Prototype validation

Validated in Chrome on 9 November 2026 at desktop 1440×1000 and mobile 390×844 viewports. Browser captures and design-engine runtime state remain local and are excluded from Git.

## Functional checks

- Search returns matching catalogue items; unmatched searches show a recovery action.
- Department and price filters narrow the catalogue. Price sorting produces an ascending sequence from $38 to $249.
- Saved products survive a reload and appear in the saved collection.
- Clothing with sizes requires a selection before adding to the bag.
- Bag quantities update prices and totals: a $89 item changes from $89 to $178 and back to $89 when incremented and decremented.
- Sample delivery is $5 below $100, and $0 from $100. A $89 bag totals $94; a $178 bag has free sample delivery.
- Removing the last item shows the empty-bag state. Escape closes the bag dialog.
- Demo checkout accepts the supplied sample details, shows confirmation, and clears the bag. It creates no real order and collects no payment.
- Mobile department navigation, filters, product detail, bag, and checkout were exercised. Checked views have no horizontal overflow.
- The keyboard skip link keeps the current route and moves focus to content.
- No browser console errors were observed during the checked flows.

## Visual and source checks

- Product images and the custom campaign image load from local assets.
- Archivo is the self-hosted variable font rather than a single static weight.
- The mobile campaign headline fits two deliberate lines.
- Product-gallery sizing is responsive: 676.656×696.953px in the checked desktop layout and 345×345px in the checked mobile layout.
- The design detector was run once. Its four small-footer-text findings were corrected; source contains no font-size declarations below 11px. This is not a claim of a complete accessibility audit.
- Impeccable's provenance scan reports 11 rasters and 0 missing provenance records. Stock image origins and the campaign generation prompt are also retained as readable sidecars.
- JavaScript syntax is checked with `npm run check`; `git diff --check` validates source whitespace.
- Reviewed staged paths and scanned source for common credential patterns. Environment files, hosting identity, credentials, runtime state, caches, and QA screenshots are excluded.
- Independent design and source review returned **ship** after the product-image correction and validation of the replacement desktop/mobile captures. The review is scoped to supplied captures, current source, and the interaction checks above.

## Deliberate limits

This is a frontend UI concept. Catalogue content, prices, and policies are illustrative. It does not include authentication, inventory services, order storage, payment processing, taxes, or carrier integration. Cross-browser coverage and a complete assistive-technology audit remain future work.
