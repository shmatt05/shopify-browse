# nununu Sample-Sale Browser — Design

**Date:** 2026-06-11
**Status:** Approved

## Summary

A standalone, client-side product browser that presents **NUNUNU**-brand products
from the `260-sample-sale.myshopify.com` Shopify store as a modern ecommerce
storefront. It is independent from the existing Shopify Product Browser app — new
files only, the existing app is untouched. Layout: top filter-chip bar + wide
responsive product grid (Layout B).

## Data facts (measured 2026-06-11)

- Source store: `260-sample-sale.myshopify.com` (~5,047 products total).
- NUNUNU subset: **1,151 products** (`vendor === "NUNUNU"`, case-insensitive).
- Options present on every product: **Color** and **Size**.
- Categories (`product_type`): 64 values (Leggings, Long/Short Sleeved Shirts,
  Sweatshirts, Dresses, Hoodies, Jumpsuits, …).
- Colors: 97 values (Black, Heather Grey, Powder Pink, White, Natural, …).
- Sizes: age-based (0-3 Months → 12-14 Years) plus some numeric/letter sizes.
- Age/gender segment (first `|`-segment of the title): Kid, Newborn, Unisex,
  Girl, Women, Men.
- Price range: $3.99–$56.99. Every product has a compare-at (original) price.
- Sample sale: only ~2,861 of 8,220 variants are in stock. All have images.

## Decisions

- **Browse-only** — no cart/checkout. Card → in-app quick view → link out to the
  real buyable product page.
- **Hide sold-out by default** — "In stock" toggle ON by default; a product is
  shown when it has ≥1 available variant. Toggle off to reveal everything.
- **Vanilla JS, client-side, no build step** — matches the repo; deploys to
  Firebase as another static path.
- **Layout B** — top filter-chip bar + wide grid.

## File structure

```
public/nununu/
  index.html      storefront markup
  styles.css      storefront styling
  app.js          bootstrap: fetch, wire UI, render (thin DOM layer)
  core.js         PURE logic: normalize, filter, sort, buildFacets (unit-tested)
test/
  core.test.mjs   node:test unit tests for core.js
```

Served at `/nununu/`. Existing app files (`public/index.html`, `script.js`,
`styles.css`) are not modified.

## Data layer

1. Fetch all products from `260-sample-sale` via the proven **JSONP paging**
   technique used by the existing app (`products.json?limit=250&page=N&callback=…`),
   no CORS, no backend.
2. Keep only `vendor === "NUNUNU"` (case-insensitive).
3. Normalize each product into a view model:
   - `id`, `handle`, `productUrl` = `https://260-sample-sale.myshopify.com/products/{handle}`
   - `title` — cleaned (drop the leading age/gender segment, keep the product name)
   - `category` (`product_type`)
   - `ageGroup` (title segment 0)
   - `colors[]`, `sizes[]` (from options)
   - `variants[]` of `{ color, size, available, price, compareAt }`
   - `price` (min variant price), `compareAt`, `discountPct`
   - `images[]` (srcs), `createdAt`

## Filters & sort (top chip bar)

- **In stock** toggle — ON by default. Product shown if ≥1 variant available;
  sold-out colors/sizes greyed in the quick view.
- **Category** (multi, 64 values, with counts)
- **Color** (multi, swatch dropdown, best-effort name→hex map, fallback neutral dot)
- **Size** (multi, age-ordered)
- **Age** (Kid/Newborn/Unisex/Girl/Women/Men)
- **Price** range slider ($3.99–$56.99)
- **Search** box — title contains (debounced)
- **Sort** — Newest (created_at desc), Price ↑, Price ↓, Biggest discount
- Logic: **AND across groups, OR within a group.** Counts beside each option
  reflect the current filtered set (faceted-search style). Active filter state is
  serialized to the URL query string for shareable / back-button-friendly views.

## Grid, cards & detail

- Responsive grid: 4-up desktop → 3-up tablet → 2-up mobile.
- Rendered in **batches with a "Load More"** button; images `loading="lazy"`.
- **Card:** primary image (hover-swap to 2nd image if present), discount badge,
  color swatches, cleaned title, sale price with struck-through original.
- **Quick-view modal** on card click: image gallery, color options, size-
  availability grid (sold-out greyed), price, and a **"View on 260 Sample Sale →"**
  button opening the real product page in a new tab.

## Errors & empty states

- Store-fetch failure → friendly message + Retry.
- Zero matches → "No products match these filters" + Clear-filters action.
- Partial fetch (timeout on a late page) → show what loaded (mirrors existing app).

## Testing

- `core.js` holds all pure logic (`normalizeProduct`, `filterProducts`,
  `sortProducts`, `buildFacets`) and is covered by `node:test` unit tests, built
  test-first.
- `app.js` stays thin (DOM wiring + fetch), so the risky logic is verified without
  a browser.

## Out of scope (YAGNI)

- Cart / checkout / Shopify permalinks.
- Auth, persistence, server/back end.
- Modifying or sharing code with the existing browser app.
