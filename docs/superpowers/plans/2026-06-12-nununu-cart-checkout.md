# nununu Cart & Checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a cart + Shopify checkout to the nununu browser — select size/color in the quick-view modal, add to an in-memory cart, then copy a Shopify checkout permalink or open checkout.

**Architecture:** Pure logic (variant `id`, `findVariant`, `buildCheckoutUrl`) lives in `core.mjs` and is unit-tested. A new DOM module `cart.js` owns the cart Map + slide-in drawer + floating button + copy/checkout actions. `app.js`'s modal gains selectable sizes/colors and an "Add to cart" button that resolves the variant and calls `cart.addToCart()`.

**Tech Stack:** Vanilla JS ES modules (no build), `node:test`, `serve` for local preview, headless Chrome for browser verification.

---

## File structure

```
public/nununu/core.mjs    + variant `id`; + findVariant(); + buildCheckoutUrl()   (pure, tested)
public/nununu/cart.js     NEW — cart Map + drawer UI + add/remove/clear/copy/checkout
public/nununu/app.js      modal: selectable sizes/colors + "Add to cart"; mountCart() at boot
public/nununu/index.html  + cart sidebar + floating cart button markup
public/nununu/styles.css  + cart drawer / button / modal-picker styles
test/core.test.mjs        + variant-id, findVariant, buildCheckoutUrl tests
```

**Checkout permalink:** `https://260-sample-sale.myshopify.com/cart/{variantId}:1,{variantId}:1,...`

---

## Task 1: core.mjs — variant id, findVariant, buildCheckoutUrl (TDD)

**Files:**
- Modify: `public/nununu/core.mjs`
- Modify: `test/core.test.mjs`

- [ ] **Step 1: Add failing tests** — append to `test/core.test.mjs`. Also add `findVariant` and `buildCheckoutUrl` to the EXISTING top-of-file `import { ... } from '../public/nununu/core.mjs';` line (do not create a duplicate import; `normalizeProduct` is already imported there).

```js
test('normalizeProduct keeps the Shopify variant id', () => {
  const p = normalizeProduct({
    id: 1, handle: 'h', title: 'Kid | Thing | Black', product_type: 'T',
    options: [{ name: 'Color', values: ['Black'] }, { name: 'Size', values: ['2'] }],
    variants: [{ id: 99001, option1: 'Black', option2: '2', price: '5', available: true }],
    images: [],
  }, 'd');
  assert.equal(p.variants[0].id, 99001);
});

test('findVariant matches by color + size, null when absent', () => {
  const prod = { variants: [
    { id: 1, color: 'Black', size: '2', available: true },
    { id: 2, color: 'Black', size: '3', available: false },
    { id: 3, color: 'Red', size: '2', available: true },
  ] };
  assert.equal(findVariant(prod, 'Black', '2').id, 1);
  assert.equal(findVariant(prod, 'Red', '2').id, 3);
  assert.equal(findVariant(prod, 'Black', '99'), null);
});

test('findVariant ignores color when none is given (single/no-color products)', () => {
  const prod = { variants: [{ id: 7, color: null, size: 'OS', available: true }] };
  assert.equal(findVariant(prod, null, 'OS').id, 7);
});

test('buildCheckoutUrl builds a Shopify cart permalink', () => {
  assert.equal(
    buildCheckoutUrl([111, 222], '260-sample-sale.myshopify.com'),
    'https://260-sample-sale.myshopify.com/cart/111:1,222:1');
  assert.equal(buildCheckoutUrl([], 'x'), '');
  assert.equal(buildCheckoutUrl(null, 'x'), '');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL — `findVariant`/`buildCheckoutUrl` are not exported (and the variant-id assertion fails because `id` isn't on the normalized variant yet).

- [ ] **Step 3: Implement.**

(3a) In `public/nununu/core.mjs`, add `id: v.id,` as the first field of the normalized variant object. Change:
```js
  const variants = (raw.variants || []).map((v) => ({
    color: colorIdx >= 0 ? v[`option${colorIdx + 1}`] : null,
```
to:
```js
  const variants = (raw.variants || []).map((v) => ({
    id: v.id,
    color: colorIdx >= 0 ? v[`option${colorIdx + 1}`] : null,
```

(3b) Append these two exports to the end of `public/nununu/core.mjs`:
```js
export function findVariant(product, color, size) {
  return (product.variants || []).find(
    (v) => v.size === size && (color == null || v.color === color)) || null;
}

export function buildCheckoutUrl(variantIds, storeDomain) {
  if (!variantIds || !variantIds.length) return '';
  return `https://${storeDomain}/cart/${variantIds.map((id) => `${id}:1`).join(',')}`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`
Expected: PASS (all prior tests + the 4 new ones).

- [ ] **Step 5: Commit**

```bash
git add public/nununu/core.mjs test/core.test.mjs
git commit -m "Add variant id, findVariant, and buildCheckoutUrl to core"
```

---

## Task 2: Cart markup + styles

**Files:**
- Modify: `public/nununu/index.html`
- Modify: `public/nununu/styles.css`

- [ ] **Step 1: Add the cart markup to `index.html`.** Immediately BEFORE the `<script type="module" src="app.js?v=1"></script>` line, insert:

```html
  <button id="nn-cart-btn" class="nn-cart-btn hidden" aria-label="Open cart">
    <span class="nn-cart-ico">🛒</span><span id="nn-cart-badge" class="nn-cart-badge">0</span>
  </button>
  <aside id="nn-cart" class="nn-cart hidden" aria-label="Cart">
    <div class="nn-cart-head">
      <h3>My Cart</h3>
      <button id="nn-cart-close" class="nn-cart-close" aria-label="Close cart">×</button>
    </div>
    <div id="nn-cart-items" class="nn-cart-items"></div>
    <div class="nn-cart-foot">
      <div class="nn-cart-total-row"><span>Total</span><span id="nn-cart-total">$0.00</span></div>
      <div class="nn-cart-actions">
        <button id="nn-cart-clear" class="nn-cart-act nn-cart-clear">Clear</button>
        <button id="nn-cart-copy" class="nn-cart-act nn-cart-copy">Copy Link</button>
        <button id="nn-cart-checkout" class="nn-cart-act nn-cart-checkout">Checkout</button>
      </div>
    </div>
  </aside>
```

- [ ] **Step 2: Append cart styles to `styles.css`:**

```css
.nn-cart-btn{position:fixed;right:20px;bottom:20px;z-index:40;background:var(--accent);color:#fff;border:none;border-radius:30px;padding:12px 18px;font-size:18px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.18);display:flex;align-items:center;gap:8px}
.nn-cart-badge{background:var(--sale);color:#fff;font-size:12px;font-weight:700;min-width:20px;height:20px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;padding:0 6px}
.nn-cart{position:fixed;top:0;right:0;height:100vh;width:340px;max-width:92vw;background:#fff;border-left:1px solid var(--line);box-shadow:-8px 0 30px rgba(0,0,0,.12);z-index:60;display:flex;flex-direction:column;transition:transform .25s}
.nn-cart.hidden{transform:translateX(110%);display:flex !important}
.nn-cart-head{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid var(--line)}
.nn-cart-head h3{margin:0;font-size:16px}
.nn-cart-close{border:none;background:none;font-size:22px;line-height:1;cursor:pointer;color:var(--muted)}
.nn-cart-items{flex:1;overflow:auto;padding:12px 16px}
.nn-cart-empty{color:var(--muted);text-align:center;padding:48px 0;font-size:13px}
.nn-cart-item{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.nn-cart-item img,.nn-cart-noimg{width:54px;height:54px;border-radius:8px;object-fit:cover;background:#f0ece4;flex:none}
.nn-cart-item-info{flex:1;min-width:0}
.nn-cart-item-ttl{font-size:12px;font-weight:500;line-height:1.3}
.nn-cart-item-var{font-size:11px;color:var(--muted);margin:2px 0}
.nn-cart-item-price{font-size:12px;color:var(--sale);font-weight:600}
.nn-cart-item-rm{border:none;background:none;font-size:18px;color:var(--muted);cursor:pointer;align-self:flex-start}
.nn-cart-foot{border-top:1px solid var(--line);padding:16px 20px}
.nn-cart-total-row{display:flex;justify-content:space-between;font-weight:600;margin-bottom:12px}
.nn-cart-actions{display:flex;gap:8px}
.nn-cart-act{flex:1;border:1px solid var(--line);background:#fff;border-radius:18px;padding:9px 0;font:inherit;font-size:12px;cursor:pointer}
.nn-cart-checkout{background:var(--accent);color:#fff;border-color:var(--accent)}
.nn-cart-copy.copied{background:#2e7d32;color:#fff;border-color:#2e7d32}
```

NOTE: `.nn-cart.hidden` keeps the drawer in the layout (`display:flex`) but slides it off-screen with `transform`, so the open/close transition animates. The floating button uses the base `.hidden{display:none}` rule (no transform) so it is fully removed when the cart is empty.

- [ ] **Step 3: Verify the page still serves**

Run: `npx serve public -l 5062 >/tmp/nnc.log 2>&1 & sleep 2 && curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5062/nununu/ && kill %1`
Expected: `200`. (Cart button is hidden until the cart logic is wired in Task 3.)

- [ ] **Step 4: Commit**

```bash
git add public/nununu/index.html public/nununu/styles.css
git commit -m "Add cart sidebar and floating button markup + styles"
```

---

## Task 3: cart.js module + mount into app.js

**Files:**
- Create: `public/nununu/cart.js`
- Modify: `public/nununu/app.js`

- [ ] **Step 1: Create `public/nununu/cart.js`:**

```js
import { buildCheckoutUrl } from './core.mjs';

const STORE_DOMAIN = '260-sample-sale.myshopify.com';

const cart = new Map(); // variantId(string) -> { id, productTitle, color, size, price, image }
let els = null;

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// One-of-each: setting the same id again just overwrites with identical data.
export function addToCart(item) {
  cart.set(String(item.id), item);
  render();
}

function removeFromCart(id) { cart.delete(String(id)); render(); }
function clearCart() { cart.clear(); render(); }

function total() {
  let t = 0;
  for (const it of cart.values()) t += Number(it.price) || 0;
  return t;
}

function variantIds() { return [...cart.values()].map((it) => it.id); }

function render() {
  const count = cart.size;
  els.badge.textContent = count;
  els.btn.classList.toggle('hidden', count === 0);
  if (count === 0) els.cart.classList.add('hidden');

  if (count === 0) {
    els.items.innerHTML = '<div class="nn-cart-empty">Your cart is empty</div>';
  } else {
    els.items.innerHTML = [...cart.values()].map((it) => `
      <div class="nn-cart-item">
        ${it.image ? `<img src="${esc(it.image)}" alt="${esc(it.productTitle)}">` : '<div class="nn-cart-noimg"></div>'}
        <div class="nn-cart-item-info">
          <div class="nn-cart-item-ttl">${esc(it.productTitle)}</div>
          <div class="nn-cart-item-var">${esc([it.color, it.size].filter(Boolean).join(' · '))}</div>
          <div class="nn-cart-item-price">$${(Number(it.price) || 0).toFixed(2)}</div>
        </div>
        <button class="nn-cart-item-rm" data-id="${esc(it.id)}" aria-label="Remove">×</button>
      </div>`).join('');
    els.items.querySelectorAll('.nn-cart-item-rm').forEach((b) =>
      b.addEventListener('click', () => removeFromCart(b.dataset.id)));
  }
  els.total.textContent = `$${total().toFixed(2)}`;
}

function copyLink() {
  if (!cart.size) return;
  const url = buildCheckoutUrl(variantIds(), STORE_DOMAIN);
  const done = () => {
    els.copy.classList.add('copied');
    els.copy.textContent = 'Copied!';
    setTimeout(() => { els.copy.classList.remove('copied'); els.copy.textContent = 'Copy Link'; }, 1500);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else {
    fallbackCopy(url, done);
  }
}

function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } finally { document.body.removeChild(ta); }
}

function checkout() {
  if (!cart.size) return;
  window.open(buildCheckoutUrl(variantIds(), STORE_DOMAIN), '_blank', 'noopener');
}

export function mountCart() {
  els = {
    btn: document.getElementById('nn-cart-btn'),
    badge: document.getElementById('nn-cart-badge'),
    cart: document.getElementById('nn-cart'),
    close: document.getElementById('nn-cart-close'),
    items: document.getElementById('nn-cart-items'),
    total: document.getElementById('nn-cart-total'),
    clear: document.getElementById('nn-cart-clear'),
    copy: document.getElementById('nn-cart-copy'),
    checkout: document.getElementById('nn-cart-checkout'),
  };
  els.btn.addEventListener('click', () => els.cart.classList.toggle('hidden'));
  els.close.addEventListener('click', () => els.cart.classList.add('hidden'));
  els.clear.addEventListener('click', clearCart);
  els.copy.addEventListener('click', copyLink);
  els.checkout.addEventListener('click', checkout);
  render();
}
```

- [ ] **Step 2: Mount the cart in `app.js`.** Add this import directly below the existing `import { ... } from './core.mjs';` line at the top of `public/nununu/app.js`:

```js
import { mountCart, addToCart } from './cart.js';
```

Then call `mountCart()` once. In `app.js`, find the boot section near the bottom:
```js
function boot() { loadAll().then((raw) => { if (raw && raw.length) init(raw); else showFatal(); }); }
boot();
```
and change it to:
```js
function boot() { loadAll().then((raw) => { if (raw && raw.length) init(raw); else showFatal(); }); }
mountCart();
boot();
```

(`addToCart` is imported now and used in Task 4; it is harmless to import early.)

- [ ] **Step 3: Verify the page serves and cart.js loads as a module**

Run: `npx serve public -l 5062 >/tmp/nnc.log 2>&1 & sleep 2 && curl -s -o /dev/null -w "page %{http_code}\n" http://localhost:5062/nununu/ && curl -s -o /dev/null -w "cart.js %{http_code} %{content_type}\n" http://localhost:5062/nununu/cart.js && kill %1`
Expected: page `200`; `cart.js 200 application/javascript`.

- [ ] **Step 4: Commit**

```bash
git add public/nununu/cart.js public/nununu/app.js
git commit -m "Add cart.js module and mount it in app"
```

---

## Task 4: Modal — selectable sizes/colors + Add to cart

**Files:**
- Modify: `public/nununu/app.js`
- Modify: `public/nununu/styles.css`

- [ ] **Step 1: Add `findVariant` to the core import in `app.js`.** Change the existing first import line:
```js
import { normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex } from './core.mjs';
```
to add `findVariant`:
```js
import { normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex, findVariant } from './core.mjs';
```

- [ ] **Step 2: Replace the entire `openModal` function** in `app.js` with this version (it makes colors/sizes selectable and adds the "Add to cart" button; gallery + close + focus logic preserved):

```js
function openModal(p) {
  const gallery = p.images.map((src, i) =>
    `<img src="${esc(src)}" class="${i === 0 ? 'active' : ''}" data-i="${i}" loading="lazy" alt="${esc(p.title)}">`).join('');
  const thumbs = p.images.map((src, i) =>
    `<button class="nn-thumb ${i === 0 ? 'active' : ''}" data-i="${i}"><img src="${esc(src)}" alt=""></button>`).join('');
  const colorBtns = p.colors.map((c, i) =>
    `<button class="nn-dot nn-color-opt${(p.colors.length === 1 || i === 0) ? ' sel' : ''}" data-color="${esc(c)}" title="${esc(c)}" style="background:${esc(colorToHex(c))}"></button>`).join('');
  const sizeBtns = p.sizes.map((s) => {
    const avail = p.variants.some((v) => v.size === s && v.available);
    return `<button class="nn-size nn-size-opt${avail ? '' : ' out'}" data-size="${esc(s)}"${avail ? '' : ' disabled'}>${esc(s)}</button>`;
  }).join('');
  const compare = p.compareAt ? `<s>$${p.compareAt.toFixed(2)}</s>` : '';
  const badge = p.discountPct > 0 ? `<span class="nn-badge">-${p.discountPct}%</span>` : '';

  modal.innerHTML = `
    <button class="nn-modal-close" aria-label="Close">×</button>
    <div class="nn-modal-grid">
      <div class="nn-gallery">
        <div class="nn-gallery-main">${badge}${gallery}</div>
        <div class="nn-thumbs">${thumbs}</div>
      </div>
      <div class="nn-modal-info">
        <div class="nn-modal-cat">${esc(p.ageGroup)} · ${esc(p.category)}</div>
        <h2 class="nn-modal-ttl">${esc(p.title)}</h2>
        <div class="nn-modal-price">$${p.price.toFixed(2)} ${compare}</div>
        <div class="nn-modal-label">Color</div>
        <div class="nn-modal-colors">${colorBtns || '<span class="nn-muted">—</span>'}</div>
        <div class="nn-modal-label">Size <span class="nn-muted">(greyed = sold out)</span></div>
        <div class="nn-modal-sizes">${sizeBtns || '<span class="nn-muted">—</span>'}</div>
        <button class="nn-add" id="nn-add" disabled>Select a size</button>
        <a class="nn-buy nn-buy-secondary" href="${esc(p.productUrl)}" target="_blank" rel="noopener">View on 260 Sample Sale →</a>
      </div>
    </div>`;

  // gallery switching
  const mains = modal.querySelectorAll('.nn-gallery-main img');
  modal.querySelectorAll('.nn-thumb').forEach((t) => t.addEventListener('click', () => {
    const i = t.dataset.i;
    modal.querySelectorAll('.nn-thumb').forEach((x) => x.classList.toggle('active', x === t));
    mains.forEach((m) => m.classList.toggle('active', m.dataset.i === i));
  }));

  // size/color selection + add to cart
  let selColor = p.colors.length ? p.colors[0] : null;
  let selSize = null;
  const addBtn = modal.querySelector('#nn-add');
  function refreshAdd() {
    const v = selSize ? findVariant(p, selColor, selSize) : null;
    const ok = !!(v && v.available);
    addBtn.disabled = !ok;
    addBtn.textContent = !selSize ? 'Select a size' : (ok ? 'Add to cart' : 'Unavailable');
  }
  modal.querySelectorAll('.nn-color-opt').forEach((b) => b.addEventListener('click', () => {
    selColor = b.dataset.color;
    modal.querySelectorAll('.nn-color-opt').forEach((x) => x.classList.toggle('sel', x === b));
    refreshAdd();
  }));
  modal.querySelectorAll('.nn-size-opt:not(.out)').forEach((b) => b.addEventListener('click', () => {
    selSize = b.dataset.size;
    modal.querySelectorAll('.nn-size-opt').forEach((x) => x.classList.toggle('sel', x === b));
    refreshAdd();
  }));
  addBtn.addEventListener('click', () => {
    const v = findVariant(p, selColor, selSize);
    if (!v || !v.available) return;
    addToCart({ id: v.id, productTitle: p.title, color: selColor, size: selSize, price: v.price, image: p.images[0] || '' });
    addBtn.textContent = 'Added ✓';
    setTimeout(() => { addBtn.textContent = 'Add to cart'; }, 1400);
  });
  refreshAdd();

  modal.querySelector('.nn-modal-close').addEventListener('click', closeModal);
  __modalLastFocus = document.activeElement;
  backdrop.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  modal.querySelector('.nn-modal-close').focus();
}
```

- [ ] **Step 3: Append modal-picker styles to `styles.css`:**

```css
.nn-color-opt{width:22px;height:22px;border:2px solid transparent;cursor:pointer;padding:0}
.nn-color-opt.sel{border-color:var(--accent);box-shadow:0 0 0 1px #fff inset}
.nn-size-opt{cursor:pointer;background:#fff;font:inherit}
.nn-size-opt.sel{background:var(--accent);color:#fff;border-color:var(--accent)}
.nn-size-opt.out{cursor:not-allowed}
.nn-add{display:block;width:100%;margin-top:20px;background:var(--accent);color:#fff;border:none;border-radius:22px;padding:13px 0;font:inherit;font-size:14px;cursor:pointer}
.nn-add:disabled{background:#cfc8bd;cursor:not-allowed}
.nn-buy-secondary{display:inline-block;margin-top:12px;background:none;color:var(--ink);border:1px solid var(--line);padding:9px 18px;font-size:12px}
.nn-buy-secondary:hover{background:#f6f3ee}
```

NOTE: `.nn-color-opt` and `.nn-size-opt` reuse the existing `.nn-dot` / `.nn-size` base rules from earlier; these rules only add the selectable/selected affordances. The secondary "View on…" link overrides the solid `.nn-buy` button styling to look secondary.

- [ ] **Step 4: Verify the page serves**

Run: `npx serve public -l 5062 >/tmp/nnc.log 2>&1 & sleep 2 && curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5062/nununu/ && kill %1`
Expected: `200`. (Interactive add-to-cart is verified in Task 5 / by the controller in a real browser.)

- [ ] **Step 5: Commit**

```bash
git add public/nununu/app.js public/nununu/styles.css
git commit -m "Add size/color selection and Add-to-cart to the quick-view modal"
```

---

## Task 5: Verification

**Files:** none (verification + any final fix-up commit).

- [ ] **Step 1: Run the full unit suite**

Run: `npm test`
Expected: PASS — all core tests including the new variant-id / findVariant / buildCheckoutUrl tests.

- [ ] **Step 2: Headless smoke test.** Serve, then render in headless Chrome and confirm the page still loads products and the cart button exists in the DOM.

```bash
npx serve public -l 5062 >/tmp/nnc.log 2>&1 &
sleep 2
UD=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-sandbox \
  --user-data-dir="$UD" --virtual-time-budget=50000 \
  --dump-dom "http://localhost:5062/nununu/" > /tmp/nncart.html 2>/dev/null
grep -o '<div id="status"[^>]*>[^<]*</div>' /tmp/nncart.html | head -1
grep -c 'id="nn-cart-btn"' /tmp/nncart.html
grep -c 'id="nn-cart-checkout"' /tmp/nncart.html
kill %1
```
Expected: status shows "Showing 1151 of 1151 products"; both greps print `1` (cart button + checkout button present). No products-load regression.

- [ ] **Step 3: Confirm done criteria**

- `npm test` green.
- Page loads, grid renders, cart markup present.
- (Controller performs an interactive click-through in a real browser: open a product → pick a size → "Add to cart" → floating cart badge increments → open drawer → "Copy Link" yields `https://260-sample-sale.myshopify.com/cart/<id>:1` → "Checkout" opens that URL.)

- [ ] **Step 4: Commit** (only if Step 2/3 required a fix; otherwise nothing to commit)

```bash
git add -A
git commit -m "Cart & checkout verification fixups"
```

---

## Done criteria

- `npm test` passes (variant id, `findVariant`, `buildCheckoutUrl` covered).
- In the quick-view modal, selecting an available size (and color when >1) enables "Add to cart"; adding shows the floating cart button with a count badge.
- The cart drawer lists items with image/title/color·size/price and a remove ×, shows a total, and offers Clear / Copy Link / Checkout.
- Copy Link puts `https://260-sample-sale.myshopify.com/cart/{id}:1,...` on the clipboard; Checkout opens it.
- Existing browse/filter/sort/modal behavior is unchanged.
