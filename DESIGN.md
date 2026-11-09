---
name: Common
description: A contemporary department store through the visual language of an art museum shop.
colors:
  paper: "#f8f7f3"
  white: "#fff"
  ink: "#242722"
  red: "#c73526"
  red-dark: "#a8281b"
  line: "#d8d9d1"
  muted: "#65685e"
  blue: "#e1e9ee"
  yellow: "#f7e9b0"
  green: "#e8eada"
  campaign-ground: "#f5e5ad"
  editorial-ground: "#dce4eb"
  product-ground: "#eeefea"
  summary-ground: "#eeefe7"
  footer-ground: "#292e27"
  search-border: "#c8ccc1"
  field-border: "#bfc4b7"
typography:
  display:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "clamp(60px, 6.45vw, 99px)"
    fontWeight: 650
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "64px"
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "36px"
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: "-0.04em"
  body:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
  metadata:
    fontFamily: "Archivo, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  square: "0"
  circle: "50%"
spacing:
  compact: "8px"
  control-gap: "12px"
  medium: "16px"
  field-gap: "18px"
  column-gap: "22px"
  group: "24px"
  inset: "25px"
  section-heading-gap: "28px"
  roomy: "30px"
  wide: "35px"
  desktop-gutter: "48px"
  section-top: "68px"
components:
  button-primary:
    backgroundColor: "{colors.red}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "14px 22px"
  button-primary-hover:
    backgroundColor: "{colors.red-dark}"
  button-dark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "14px 22px"
  button-light:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "14px 22px"
  button-light-hover:
    backgroundColor: "{colors.yellow}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "14px 22px"
  category-filter:
    backgroundColor: "transparent"
    rounded: "{rounded.square}"
    padding: "8px 16px"
  category-filter-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
  search-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "0 48px 0 17px"
    height: "44px"
  checkout-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "12px 13px"
    height: "46px"
  save-button:
    backgroundColor: "#fffffff0"
    rounded: "{rounded.circle}"
    width: "34px"
    height: "34px"
---

# Design System: Common

## Overview

**Creative North Star: "The Contemporary Museum Department Store"**

Common brings the precision of an art museum shop to a contemporary department store. Warm paper, tomato-red identity, emphatic Archivo lettering, hairline dividers, and generous margins hold different departments in one visual world. Product photography carries the variety; catalogue objects stay unboxed and their metadata reads like quiet gallery labels.

Shopping controls remain familiar and direct. Large campaign typography and singular still-life photography provide expression, while catalogue, product, bag, and checkout screens use the same restrained type and rectangular controls. This documents the implemented code-first, illustrative UI prototype; no image mockup composition was approved as a binding reference.

**Key Characteristics:**

- Warm paper and tomato-red identity with near-black reading text.
- Emphatic sans-serif headlines and compact gallery-like metadata.
- Square controls, open product grids, and fine structural rules.
- Photography-led campaign panels with restrained interface motion.

## Colors

Warm neutrals make room for expressive product photography and the red store identity. The frontmatter preserves the source color notation; custom-property names match the stylesheet.

### Primary

- **Tomato red** (`red`): wordmark, campaign title, primary shopping actions, active department links, saved hearts, selection, caret, and keyboard focus.
- **Deep tomato** (`red-dark`): hover fill for red and dark buttons.

### Secondary

- **Butter campaign ground** (`campaign-ground`): the opening campaign's warm photographic field.
- **Gallery blue** (`editorial-ground`): the clothing editorial panel, paired with its darker blue text.
- **Soft yellow** (`yellow`): the light button's hover fill.
- **Blue / green** (`blue`, `green`): declared root palette tokens; neither currently has a direct `var()` consumer. Their values do not replace the implemented campaign or editorial grounds.

### Neutral

- **Warm paper** (`paper`): page, header, drawer, caption, and quiet label surfaces.
- **White** (`white`): high-contrast button and count text.
- **Near-black ink** (`ink`): reading text, dark controls, selected category and size fills.
- **Gallery label grey** (`muted`): product brands, secondary copy, breadcrumbs, and supporting information.
- **Hairline grey** (`line`): navigation, content, control, and drawer divisions.
- **Object ground** (`product-ground`): product image backgrounds.
- **Order ground** (`summary-ground`): checkout order summary.
- **Deep green charcoal** (`footer-ground`): footer field.
- **Search / field border** (`search-border`, `field-border`): the distinct strokes of the search and checkout inputs.

The announcement has a pale green field; footer and editorial text use local, context-specific shades. Product swatches come from catalogue data and are not interface palette tokens.

## Typography

**Display and Body Font:** Archivo, with Arial and sans-serif fallbacks. The local normal-style variable font supports weights 400–900 and uses `font-display: swap`.

One family carries the system. Heavy, tight lettering establishes identity; lighter, smaller labels give objects and prices space. Headings balance their line wrapping. Paragraphs default to a maximum of 70 characters, with narrower campaign and product copy measures.

### Hierarchy

- **Display:** frontmatter `display` describes the desktop campaign. At widths through 1200px it becomes `7vw`; through 700px it uses `clamp(40px, 12.6vw, 54px)` with 0.97 line height and normal wrapping. At 1600px and above it resolves to 99px.
- **Headline:** page headings use `headline`, falling to 44px on mobile. Search headings use 48px desktop / 35px mobile. Product titles use 43px desktop, 36px through 1200px, 31px through 950px, and 36px through 700px.
- **Editorial headline:** 58px / 1.02 desktop, 48px through 1200px, 40px through 950px, and 44px on mobile.
- **Title:** section headings use `title`, then 30px through 950px and 28px / 1.1 through 700px. The mobile related-products section uses 26px.
- **Body:** the global base is `body`. Most supporting shopping copy uses 12–14px, with line heights from 1.6 to 1.8 where paragraphs need more air.
- **Label / metadata:** buttons and product titles use 13px; filters, variants, and details use 12px; brands, notes, badges, and compact metadata use 11px. Prices and quantity readouts use tabular numerals.
- **Wordmark:** red Archivo at 48px / 1, weight 800, tracking -0.04em; 43px through 1200px and 36px through 700px. The footer wordmark uses weight 700.

## Layout

The centered container is capped at 1512px. Desktop gutters are 48px per side, becoming 32px through 1200px and 18px through 700px. Content uses open grids and dividers rather than enclosing every item. The default section begins with 68px of top space, reducing to 50px through 950px and 37px on mobile.

The desktop header is sticky with a 92px main row and 47px minimum department row. Through 950px the main row is 83px and departments scroll horizontally. Through 700px the main header wraps to 116px: menu, wordmark, and shopping actions occupy the upper row, search fills the second, and departments expand beneath on demand.

The opening campaign divides 43% copy / 57% image, becoming 44% / 56% through 950px. Its minimum height is 480px by default, 430px through 1200px, 390px through 950px, and 555px from 1600px. On mobile it stacks copy above a 275px image. The four-part department rail becomes two columns. The two-column editorial becomes a single image-and-copy stack with a 260px image.

Home and related products use four equal columns with 38px row / 22px column gaps; mobile uses two columns with 27px / 13px gaps. Product visuals use a 1:1.12 aspect ratio, changing to 1:1.16 on mobile. The catalogue adds a 190px sidebar and three product columns; the sidebar narrows through 1200px and 950px, and products become two columns through 950px. On mobile filters collapse behind a toggle and appear as a two-column filter area.

Product detail uses a 1.16:1 gallery/information split and a 75px gap, becoming equal columns through 950px and one column through 700px. Checkout uses a 1.25:1 form/summary split with a 90px gap; on mobile the summary appears above the form. Its field grid retains two columns, with full-width email, address, and country fields. The bag is a full-height right-side drawer capped at 480px, filling narrow screens.

Images default to `max-width: 100%` and `height: auto`; explicit campaign, editorial, and product visual frames apply their own cover sizing. Preserve those image-specific aspect ratios and focal positions when extending the interface.

## Elevation & Depth

Depth comes mainly from tonal fields, photographic crops, and hairline divisions. Product cards have no enclosing shadow. Subtle shadows distinguish temporary feedback and the modal bag from the store beneath them.

### Shadow Vocabulary

- **Feedback shadow:** `0 14px 50px #26291f20`, exposed as `--shadow`, under the toast.
- **Drawer shadow:** `-12px 0 70px #22251b26`, attached to the bag drawer. Its modal backdrop is `#26291f55`.

Motion uses `cubic-bezier(0.16, 1, 0.3, 1)` for a quick, settling response. Route entry takes 0.35s with a 6px upward arrival; the bag enters over 0.3s from a 35px horizontal offset. Product hover scales imagery to 1.045 over 0.65s; quick-add rises over 0.3s. Buttons use 0.2s state transitions. Reduced-motion preference removes animations and transitions, disables smooth scrolling, and exposes quick-add without its translated entry.

## Shapes

Buttons, inputs, panels, image frames, and badges have square corners. Fine 1px borders divide information and outline controls. Circles are reserved for saved-item controls, color swatches, the bag count, small navigation dots, and confirmation feedback. Icons use simple unfilled strokes, generally 22px with a 1.5px stroke; individual controls adjust their size.

## Components

### Buttons

Direct rectangular actions pair a short label with a right-hand arrow or shopping icon. Standard buttons have a 48px minimum height, frontmatter padding, and a 35px content gap. Dark and red variants hover to deep tomato; light buttons hover to soft yellow. Outline buttons retain a transparent fill and hairline border. Disabled buttons have 0.4 opacity and a not-allowed cursor. Icon actions normally occupy 44px squares, with smaller mobile and product-specific variants.

Keyboard focus uses a 2px red outline offset by 5px on buttons, links, inputs, selects, and summaries; inputs reduce the offset to 1px and swatches to 2px. A focus-revealed skip link leads to main content. Keep visible labels or accessible names on icon-only actions.

### Category controls and variants

Category buttons are square, transparent, compact controls with a dark selected fill and white text; their inactive hover field is `#e6e8df`. Selection is also expressed with `aria-pressed`. Size options use 44px minimum width and 40px height, a hairline border, and the same dark selected state. Color swatches are 29px circles with a paper border and an ink outline when selected. Quantity controls are outlined rectangular groups with tabular readouts and disabled bounds.

### Product objects

Unboxed product cards place an image first and gallery-like metadata below: brand, product title, price, then swatch and color note. A quiet badge sits at top left; the circular save control sits at top right and fills red when saved. Desktop quick-add appears on card hover or focus within the card; it is hidden through 700px, where product detail supplies the purchase action. Products with sizes route to size selection before addition.

### Inputs / Fields

Search is transparent and square with a dedicated right-hand submit icon. Checkout fields are transparent, square, explicitly labelled, and 46px high. Invalid checkout inputs use a red border through `:user-invalid`; the browser supplies validation messages. Native radio inputs use the red accent. No additional custom error or disabled-field pattern is established.

### Navigation

The wordmark anchors persistent search and bag access. Department links use compact medium text with a red underline that grows from the left on hover or active state; active links also turn red and expose `aria-current`. Breadcrumbs use quiet 11px text. The mobile department toggle updates its accessible expanded state, while the same department links wrap below the header.

### Bag and feedback

The native modal dialog holds a divided heading, scrollable item list, quantity controls, and subtotal/action region. Opening the bag locks page scrolling. Escape and the close action dismiss it; the outside backdrop is also dismissible. The toast uses an ink background and paper-colored text, a subtle shadow, and a polite live status region. Empty states use a single icon, heading, short explanation, and clear route back to shopping.

## Do's and Don'ts

### Do:

- **Do** keep the warm paper, tomato-red identity, and Archivo family coherent across departments.
- **Do** let photography and unboxed objects carry catalogue variety.
- **Do** preserve the shared container, responsive grids, square controls, and fine divisions.
- **Do** carry keyboard focus, selected states, accessible names, and reduced-motion behavior into new controls.

### Don't:

- **Don't** replace the museum-store grammar with deal-tile walls or a beige luxury template.
- **Don't** turn every product into a raised, rounded container.
- **Don't** treat prototype product content or sample policies as verified commercial claims.
- **Don't** treat this code-first prototype as an approved image mockup composition.
