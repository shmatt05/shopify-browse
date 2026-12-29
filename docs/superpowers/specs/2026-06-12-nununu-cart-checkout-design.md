# nununu Browser — Cart & Checkout

**Date:** 2026-06-12
**Status:** Approved
**Builds on:** 2026-06-11-nununu-browser-design.md

## Summary

Add a cart + Shopify checkout to the nununu browser. Users select a size (and
color) in the quick-view modal, add the variant to an in-memory cart, then copy a
shareable Shopify checkout link or open checkout directly. Mirrors the mechanism
already used by the parent app (`public/script.js`).

## Decisions

- **Add-to-cart lives in the quick-view modal** (the nununu app's product surface),
  not an inline variant table.
- **One of each** — each variant is added at most once (quantity 1). Adding an
  existing variant is a no-op; removing takes it out. Permalink uses `:1` per item.
- **In-memory only** — no persistence (matches the reference).

## The Shopify checkout mechanism (from the reference)

Checkout permalink format:

```
https://260-sample-sale.myshopify.com/cart/{variantId}:1,{variantId}:1,...
```

A comma-separated list of `variantId:quantity` pairs. Opening it loads Shopify's
cart pre-filled and ready to check out. The parent app builds this in
`buildCheckoutUrl()` and uses it for both "Copy Link" (clipboard) and "Checkout"
(`window.open`).

The nununu app's normalized variants currently drop the Shopify variant `id`, which
the permalink requires — so `normalizeProduct` must include it.

## File structure

```
public/nununu/core.mjs     + variant `id` in normalized variants
                           + buildCheckoutUrl(variantIds, storeDomain)  (pure, tested)
public/nununu/cart.js      NEW — cart Map + drawer rendering + add/remove/clear/
                           copy/checkout (DOM module; imports buildCheckoutUrl)
public/nununu/app.js       modal: selectable sizes/colors + "Add to cart" -> cart.add()
public/nununu/index.html   + cart sidebar + floating cart button markup
public/nununu/styles.css   + cart drawer / button / feedback styles
test/core.test.mjs         + buildCheckoutUrl tests + variant-id assertion
```

Splitting the cart into its own `cart.js` keeps `app.js` focused and under ~500
lines, and gives the cart one clear responsibility with a small interface
(`mountCart()`, `addToCart(item)`).

## core.mjs changes

1. `normalizeProduct`: each normalized variant gains `id: v.id` (Shopify numeric
   variant id). Existing fields (`color`, `size`, `price`, `compareAt`, `available`)
   unchanged.
2. New pure function `buildCheckoutUrl(variantIds, storeDomain)`:
   - Input: array of variant ids (numbers or strings), store domain.
   - Output: `https://{storeDomain}/cart/{id}:1,{id}:1,...`
   - Empty array → returns `''` (callers treat empty cart as no-op).

Both covered by `node:test`.

## cart.js (new DOM module)

- State: `Map<variantIdString, { id, productTitle, color, size, price, image }>`.
- `addToCart(item)`: `cart.set(String(item.id), item)` (no-op if present), then
  re-render drawer + badge.
- `removeFromCart(id)`, `clearCart()`.
- Drawer render: line items (image, product title, "Color · Size", price, remove
  ×), footer Total = sum of prices, actions Clear / Copy Link / Checkout.
- Floating cart button with count badge; hidden when cart empty.
- Copy Link: `navigator.clipboard.writeText(url)` with a `textarea + execCommand`
  fallback; flashes "Copied!". Checkout: `window.open(url, '_blank')`.
- Uses `buildCheckoutUrl([...cart.keys()→ids], STORE_DOMAIN)`.
- Exposes `mountCart()` (wires DOM + events once) and `addToCart(item)`.

## app.js modal changes

- Size cells: available sizes become selectable buttons (single-select);
  sold-out sizes stay greyed and non-selectable.
- Color dots: selectable when `product.colors.length > 1`; auto-selected when a
  single color.
- "Add to cart" button: disabled until a size (and color) is selected. On click,
  find the variant where `v.color === selectedColor && v.size === selectedSize`,
  then call `addToCart({ id: v.id, productTitle: p.title, color: selectedColor,
  size: selectedSize, price: v.price, image: p.images[0] })`, and flash "Added ✓".
- The existing "View on 260 Sample Sale →" link remains as a secondary action.

## index.html / styles.css

- Add a cart sidebar (`#nn-cart`), a floating cart toggle button (`#nn-cart-btn`)
  with a badge, mirroring the parent app's structure but with `nn-` classes.
- Styles for the drawer (slide-in), floating button, badge, line items, and the
  Copy/Checkout/Clear actions, consistent with the existing nununu theme.

## Data flow

modal "Add to cart" → resolve variant by color+size → `addToCart(item)` →
`cart.set` → re-render drawer + badge. Checkout/Copy →
`buildCheckoutUrl([...ids], STORE_DOMAIN)` → `window.open` / clipboard.

## Error & edge cases

- No size/color selected → "Add to cart" disabled.
- Variant not found for the selected combo → ignore (should not happen; every
  color×size in `colors`/`sizes` has a variant).
- Empty cart → Copy/Checkout are no-ops; floating button + drawer hidden.
- Clipboard API unavailable/blocked → `textarea + document.execCommand('copy')`
  fallback.

## Testing

- `core.mjs`: variant `id` presence + `buildCheckoutUrl` (including empty input)
  covered by `node:test`.
- Cart drawer behavior (add → badge increments, remove, total, copy-link URL,
  checkout URL) verified in a real browser via headless Chrome, as with the rest
  of the app.

## Out of scope (YAGNI)

- Quantities greater than 1.
- Cart persistence / localStorage.
- Real payment/checkout (handed off to Shopify's cart page).
