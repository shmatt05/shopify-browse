# nununu Sample-Sale Browser Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone, client-side storefront that browses NUNUNU-brand products from the `260-sample-sale.myshopify.com` Shopify store with faceted filtering, sorting, and a quick-view detail.

**Architecture:** Vanilla JS, no build step. Pure data logic (normalize/filter/sort/facets/color) lives in an ES module `public/nununu/core.mjs` and is unit-tested with `node --test`. A thin `app.js` does JSONP fetch + DOM wiring. Markup in `index.html`, styles in `styles.css`. Existing app untouched.

**Tech Stack:** HTML/CSS/vanilla JS (ES modules in the browser), JSONP for cross-origin Shopify fetch, `node:test` for unit tests, `serve` for local preview (already a devDependency).

---

## File structure

```
public/nununu/
  index.html      storefront markup (top filter bar + grid + modal)
  styles.css      storefront styling
  app.js          bootstrap: JSONP fetch, normalize, render, wire events, URL state
  core.mjs        PURE logic: normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex
test/
  core.test.mjs   node:test unit tests for core.mjs
```

Served at `/nununu/`. The existing app (`public/index.html`, `public/script.js`, `public/styles.css`) is not modified.

**Data shape reference (real sample from the store):**
```json
{
  "id": 123, "handle": "kid-tank-a-dress-vintage-grey",
  "title": "Kid | Tank A Dress | Vintage Grey",
  "vendor": "NUNUNU", "product_type": "A Dresses", "created_at": "2023-04-01T00:00:00-04:00",
  "options": [{"name":"Color","values":["Vintage Grey"]},{"name":"Size","values":["2-3 Years","4-5 Years"]}],
  "variants": [
    {"option1":"Vintage Grey","option2":"2-3 Years","price":"8.99","compare_at_price":"29.00","available":true},
    {"option1":"Vintage Grey","option2":"4-5 Years","price":"8.99","compare_at_price":"29.00","available":false}
  ],
  "images": [{"src":"https://cdn.shopify.com/.../a.jpg"},{"src":"https://cdn.shopify.com/.../b.jpg"}]
}
```

---

## Task 1: Scaffold files and page shell

**Files:**
- Create: `public/nununu/index.html`
- Create: `public/nununu/styles.css`
- Create: `public/nununu/app.js`

- [ ] **Step 1: Create `public/nununu/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>nununu — Sample Sale</title>
  <meta name="description" content="Browse NUNUNU kids' sample-sale products with full filtering.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css?v=1">
</head>
<body>
  <header class="nn-header">
    <div class="nn-logo">nununu<span>sample sale</span></div>
    <input id="search" class="nn-search" type="search" placeholder="Search products…" autocomplete="off">
    <select id="sort" class="nn-sort">
      <option value="newest">Newest</option>
      <option value="price-asc">Price: Low to High</option>
      <option value="price-desc">Price: High to Low</option>
      <option value="discount">Biggest Discount</option>
    </select>
  </header>

  <div id="filter-bar" class="nn-filter-bar"><!-- chip filters injected by app.js --></div>
  <div id="active-filters" class="nn-active-filters"></div>

  <main class="nn-main">
    <div id="status" class="nn-status">Loading nununu products…</div>
    <div id="grid" class="nn-grid"></div>
    <div id="load-more-wrap" class="nn-load-more-wrap hidden">
      <button id="load-more" class="nn-load-more">Load more</button>
    </div>
  </main>

  <div id="modal-backdrop" class="nn-modal-backdrop hidden">
    <div id="modal" class="nn-modal" role="dialog" aria-modal="true"></div>
  </div>

  <script type="module" src="app.js?v=1"></script>
</body>
</html>
```

- [ ] **Step 2: Create `public/nununu/styles.css`** with the base theme (full styling is refined in Task 9–10; this establishes the shell so the page renders).

```css
:root{
  --bg:#faf8f4; --card:#fff; --ink:#1c1a17; --muted:#8a857d;
  --line:#ece7df; --accent:#111; --sale:#c0392b; --chip:#fff;
}
*{box-sizing:border-box}
body{margin:0;font-family:'Poppins',system-ui,sans-serif;background:var(--bg);color:var(--ink)}
.hidden{display:none !important}
.nn-header{display:flex;align-items:center;gap:16px;padding:14px 20px;background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:20}
.nn-logo{font-weight:700;letter-spacing:2px;font-size:18px}
.nn-logo span{display:block;font-size:9px;letter-spacing:3px;color:var(--muted);font-weight:400;text-transform:uppercase}
.nn-search{flex:1;max-width:420px;background:#f4f1ec;border:1px solid var(--line);border-radius:22px;padding:9px 16px;font:inherit;font-size:13px}
.nn-sort{border:1px solid var(--line);border-radius:18px;padding:8px 12px;font:inherit;font-size:12px;background:#fff}
.nn-filter-bar{display:flex;flex-wrap:wrap;gap:8px;padding:12px 20px;background:#fbf9f5;border-bottom:1px solid var(--line);position:relative;z-index:10}
.nn-active-filters{display:flex;flex-wrap:wrap;gap:6px;padding:0 20px}
.nn-main{padding:16px 20px 60px}
.nn-status{color:var(--muted);font-size:13px;padding:8px 0}
.nn-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
@media(max-width:1000px){.nn-grid{grid-template-columns:repeat(3,1fr)}}
@media(max-width:680px){.nn-grid{grid-template-columns:repeat(2,1fr)}.nn-header{flex-wrap:wrap}}
.nn-load-more-wrap{display:flex;justify-content:center;padding:28px 0}
.nn-load-more{background:var(--accent);color:#fff;border:none;border-radius:22px;padding:11px 28px;font:inherit;font-size:13px;cursor:pointer}
```

- [ ] **Step 3: Create `public/nununu/app.js`** placeholder so the page loads without console errors.

```js
import { normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex } from './core.mjs';

const STORE = '260-sample-sale';
const STORE_DOMAIN = `${STORE}.myshopify.com`;

document.getElementById('status').textContent = 'app.js loaded — fetch wiring added in Task 8.';
// eslint-disable-next-line no-unused-vars
void [normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex, STORE_DOMAIN];
```

- [ ] **Step 4: Verify the page serves**

Run: `cd ~/development/shopify-browser && npx serve public -l 5055 >/tmp/nn.log 2>&1 & sleep 2 && curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5055/nununu/ && kill %1`
Expected: `200`. (core.mjs does not exist yet, so the browser module import would 404 — that's fine; it's created in Task 2. This step only confirms the HTML is served.)

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/index.html public/nununu/styles.css public/nununu/app.js
git commit -m "Scaffold nununu browser page shell"
```

---

## Task 2: `normalizeProduct` (core, TDD)

**Files:**
- Create: `public/nununu/core.mjs`
- Create: `test/core.test.mjs`

- [ ] **Step 1: Write the failing test** — create `test/core.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProduct } from '../public/nununu/core.mjs';

const RAW = {
  id: 123, handle: 'kid-tank-a-dress-vintage-grey',
  title: 'Kid | Tank A Dress | Vintage Grey',
  vendor: 'NUNUNU', product_type: 'A Dresses', created_at: '2023-04-01T00:00:00-04:00',
  options: [{ name: 'Color', values: ['Vintage Grey'] }, { name: 'Size', values: ['2-3 Years', '4-5 Years'] }],
  variants: [
    { option1: 'Vintage Grey', option2: '2-3 Years', price: '8.99', compare_at_price: '29.00', available: true },
    { option1: 'Vintage Grey', option2: '4-5 Years', price: '8.99', compare_at_price: '29.00', available: false },
  ],
  images: [{ src: 'https://cdn/a.jpg' }, { src: 'https://cdn/b.jpg' }],
};

test('normalizeProduct extracts a clean view model', () => {
  const p = normalizeProduct(RAW, '260-sample-sale.myshopify.com');
  assert.equal(p.id, 123);
  assert.equal(p.title, 'Tank A Dress');        // middle segment, color stripped
  assert.equal(p.ageGroup, 'Kid');
  assert.equal(p.category, 'A Dresses');
  assert.deepEqual(p.colors, ['Vintage Grey']);
  assert.deepEqual(p.sizes, ['2-3 Years', '4-5 Years']);
  assert.equal(p.price, 8.99);
  assert.equal(p.compareAt, 29);
  assert.equal(p.discountPct, 69);              // round((1 - 8.99/29) * 100)
  assert.equal(p.inStock, true);                // first variant available
  assert.deepEqual(p.images, ['https://cdn/a.jpg', 'https://cdn/b.jpg']);
  assert.equal(p.productUrl, 'https://260-sample-sale.myshopify.com/products/kid-tank-a-dress-vintage-grey');
  assert.equal(p.variants[1].available, false);
  assert.equal(p.variants[1].size, '4-5 Years');
});

test('normalizeProduct handles a 2-segment title and no compare price', () => {
  const p = normalizeProduct({
    id: 9, handle: 'h', title: 'Newborn | Booties', vendor: 'NUNUNU', product_type: 'Boots', created_at: '2022-01-01',
    options: [{ name: 'Color', values: ['Black'] }, { name: 'Size', values: ['NB'] }],
    variants: [{ option1: 'Black', option2: 'NB', price: '5.00', compare_at_price: null, available: false }],
    images: [],
  }, 'd');
  assert.equal(p.title, 'Booties');
  assert.equal(p.ageGroup, 'Newborn');
  assert.equal(p.compareAt, null);
  assert.equal(p.discountPct, 0);
  assert.equal(p.inStock, false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: FAIL — cannot find module `../public/nununu/core.mjs`.

- [ ] **Step 3: Write minimal implementation** — create `public/nununu/core.mjs`:

```js
// Pure data logic for the nununu browser. No DOM, no globals.

function optionIndex(options, name) {
  return options.findIndex((o) => (o.name || '').toLowerCase() === name);
}

export function normalizeProduct(raw, storeDomain) {
  const parts = String(raw.title || '').split('|').map((s) => s.trim()).filter(Boolean);
  const ageGroup = parts.length > 1 ? parts[0] : '';
  let title;
  if (parts.length >= 3) title = parts.slice(1, -1).join(' ');
  else if (parts.length === 2) title = parts[1];
  else title = parts[0] || String(raw.title || '');

  const options = raw.options || [];
  const colorIdx = optionIndex(options, 'color');
  const sizeIdx = optionIndex(options, 'size');

  const variants = (raw.variants || []).map((v) => ({
    color: colorIdx >= 0 ? v[`option${colorIdx + 1}`] : null,
    size: sizeIdx >= 0 ? v[`option${sizeIdx + 1}`] : null,
    price: parseFloat(v.price),
    compareAt: v.compare_at_price ? parseFloat(v.compare_at_price) : null,
    available: !!v.available,
  }));

  const colors = colorIdx >= 0 ? (options[colorIdx].values || []) : [...new Set(variants.map((v) => v.color).filter(Boolean))];
  const sizes = sizeIdx >= 0 ? (options[sizeIdx].values || []) : [...new Set(variants.map((v) => v.size).filter(Boolean))];

  const prices = variants.map((v) => v.price).filter((n) => !Number.isNaN(n));
  const price = prices.length ? Math.min(...prices) : 0;
  const rep = variants.find((v) => v.price === price) || variants[0] || {};
  const compareAt = rep.compareAt && rep.compareAt > price ? rep.compareAt : null;
  const discountPct = compareAt ? Math.round((1 - price / compareAt) * 100) : 0;

  return {
    id: raw.id,
    handle: raw.handle,
    title,
    rawTitle: String(raw.title || ''),
    ageGroup,
    category: raw.product_type || '',
    colors,
    sizes,
    variants,
    price,
    compareAt,
    discountPct,
    inStock: variants.some((v) => v.available),
    images: (raw.images || []).map((i) => i.src),
    createdAt: raw.created_at || '',
    productUrl: `https://${storeDomain}/products/${raw.handle}`,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/core.mjs test/core.test.mjs
git commit -m "Add normalizeProduct with tests"
```

---

## Task 3: `colorToHex` (core, TDD)

**Files:**
- Modify: `public/nununu/core.mjs`
- Modify: `test/core.test.mjs`

- [ ] **Step 1: Add failing tests** — append to `test/core.test.mjs`:

```js
import { colorToHex } from '../public/nununu/core.mjs';

test('colorToHex maps known names and falls back by keyword', () => {
  assert.equal(colorToHex('Black'), '#111111');
  assert.equal(colorToHex('Heather Grey'), '#b8b3aa');
  assert.equal(colorToHex('Powder Pink'), '#f4c6d3');
  assert.equal(colorToHex('Black x Silver').toLowerCase(), '#111111'); // first token wins
  assert.equal(colorToHex('Some Unknown Olive Thing'), '#6b7a4f');     // keyword fallback
  assert.equal(colorToHex('Totally Unknown'), '#d8d2c6');              // default
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: FAIL — `colorToHex` is not exported.

- [ ] **Step 3: Implement** — append to `public/nununu/core.mjs`:

```js
const COLOR_MAP = {
  black: '#111111', white: '#ffffff', 'heather grey': '#b8b3aa', 'heather gray': '#b8b3aa',
  grey: '#9a948b', gray: '#9a948b', 'charcoal grey': '#454545', 'smokey grey': '#7d7a73',
  'vintage grey': '#a7a097', 'ice grey': '#d2cfc8', 'dusty heather grey': '#bdb6a8',
  graphite: '#3a3a3a', iron: '#5a5a5a', silver: '#c8c8c8', stone: '#cfc7b8',
  natural: '#e8e1d2', nude: '#e6cdb8', cream: '#f3ecd9', beige: '#e3d6bf',
  'powder pink': '#f4c6d3', pink: '#f3a6bd', 'hot pink': '#e84a86', 'lava pink': '#e98aa0',
  red: '#c0392b', orange: '#e07b39', yellow: '#e8c44d', 'dusty yellow': '#cbb56a',
  'lava yellow': '#d9b94a', 'hot lime': '#b5d33a', green: '#4f7a4f', olive: '#6b7a4f',
  'moss green': '#6f7a4a', 'rusty green': '#6a7350', blue: '#4a6b9a', 'dirty blue': '#6f86a0',
  denim: '#5a6b85', navy: '#2c3550', mocha: '#7a5a45', 'earth brown': '#6b4f3a', brown: '#6b4f3a',
};
const COLOR_KEYWORDS = ['black', 'white', 'grey', 'gray', 'pink', 'red', 'orange', 'yellow', 'lime',
  'green', 'olive', 'blue', 'denim', 'navy', 'mocha', 'brown', 'silver', 'natural', 'nude', 'cream', 'beige'];

export function colorToHex(name) {
  const n = String(name || '').toLowerCase().trim();
  const first = n.split(/\s+x\s+/)[0].trim(); // "black x silver" -> "black"
  if (COLOR_MAP[first]) return COLOR_MAP[first];
  if (COLOR_MAP[n]) return COLOR_MAP[n];
  for (const kw of COLOR_KEYWORDS) {
    if (n.includes(kw) && COLOR_MAP[kw]) return COLOR_MAP[kw];
  }
  return '#d8d2c6';
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/core.mjs test/core.test.mjs
git commit -m "Add colorToHex with tests"
```

---

## Task 4: `buildFacets` (core, TDD)

**Files:**
- Modify: `public/nununu/core.mjs`
- Modify: `test/core.test.mjs`

- [ ] **Step 1: Add failing test** — append to `test/core.test.mjs`:

```js
import { buildFacets } from '../public/nununu/core.mjs';

const SAMPLE = [
  { category: 'Leggings', colors: ['Black'], sizes: ['2-3 Years', '4-5 Years'], ageGroup: 'Kid', price: 8.99 },
  { category: 'Leggings', colors: ['Powder Pink'], sizes: ['2-3 Years'], ageGroup: 'Kid', price: 12.99 },
  { category: 'Hoodies', colors: ['Black', 'Heather Grey'], sizes: ['0-3 Months'], ageGroup: 'Newborn', price: 3.99 },
];

test('buildFacets counts each facet and orders sizes by age', () => {
  const f = buildFacets(SAMPLE);
  assert.deepEqual(f.categories, [{ value: 'Hoodies', count: 1 }, { value: 'Leggings', count: 2 }]); // alpha
  assert.deepEqual(f.colors[0], { value: 'Black', count: 2 });   // count desc
  assert.deepEqual(f.ages, [{ value: 'Kid', count: 2 }, { value: 'Newborn', count: 1 }]); // by AGE_GROUP_ORDER
  assert.deepEqual(f.sizes.map((s) => s.value), ['0-3 Months', '2-3 Years', '4-5 Years']); // age-ordered
  assert.equal(f.priceMin, 3.99);
  assert.equal(f.priceMax, 12.99);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: FAIL — `buildFacets` not exported.

- [ ] **Step 3: Implement** — append to `public/nununu/core.mjs`:

```js
export const AGE_GROUP_ORDER = ['Newborn', 'Kid', 'Girl', 'Men', 'Women', 'Unisex'];
export const SIZE_ORDER = [
  'NB', '0-3 Months', '3-6 Months', '0-6 Months', '6-12 Months', '12-18 Months', '18-24 Months',
  '1', '2', '3',
  '2-3 Years', '3-4 Years', '4-5 Years', '6-7 Years', '8-9 Years', '10-11 Years', '12-14 Years', '15-16 Years',
  'XS', 'S', 'S-M', 'M', 'L', 'L-XL', 'XL', 'XXL', 'OS',
];

function counted(map, orderFn) {
  const arr = [...map.entries()].map(([value, count]) => ({ value, count }));
  arr.sort(orderFn);
  return arr;
}
function tally(products, pick) {
  const m = new Map();
  for (const p of products) for (const v of [].concat(pick(p)).filter(Boolean)) m.set(v, (m.get(v) || 0) + 1);
  return m;
}
function orderByList(list) {
  return (a, b) => {
    const ia = list.indexOf(a.value), ib = list.indexOf(b.value);
    if (ia === -1 && ib === -1) return a.value.localeCompare(b.value);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  };
}

export function buildFacets(products) {
  const prices = products.map((p) => p.price).filter((n) => typeof n === 'number' && !Number.isNaN(n));
  return {
    categories: counted(tally(products, (p) => p.category), (a, b) => a.value.localeCompare(b.value)),
    colors: counted(tally(products, (p) => p.colors), (a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    sizes: counted(tally(products, (p) => p.sizes), orderByList(SIZE_ORDER)),
    ages: counted(tally(products, (p) => p.ageGroup), orderByList(AGE_GROUP_ORDER)),
    priceMin: prices.length ? Math.min(...prices) : 0,
    priceMax: prices.length ? Math.max(...prices) : 0,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/core.mjs test/core.test.mjs
git commit -m "Add buildFacets with tests"
```

---

## Task 5: `filterProducts` (core, TDD)

**Files:**
- Modify: `public/nununu/core.mjs`
- Modify: `test/core.test.mjs`

- [ ] **Step 1: Add failing test** — append to `test/core.test.mjs`:

```js
import { filterProducts } from '../public/nununu/core.mjs';

const P = [
  { title: 'Tank A Dress', rawTitle: 'Kid | Tank A Dress | Black', category: 'A Dresses', ageGroup: 'Kid',
    colors: ['Black'], sizes: ['2-3 Years'], price: 8.99, inStock: true,
    variants: [{ color: 'Black', size: '2-3 Years', available: true }] },
  { title: 'Zip Hoodie', rawTitle: 'Kid | Zip Hoodie | Olive', category: 'Hoodies', ageGroup: 'Kid',
    colors: ['Olive'], sizes: ['4-5 Years'], price: 19.99, inStock: false,
    variants: [{ color: 'Olive', size: '4-5 Years', available: false }] },
];
const emptyFilters = () => ({ inStock: false, categories: new Set(), colors: new Set(), sizes: new Set(),
  ages: new Set(), priceMin: 0, priceMax: 100, search: '' });

test('filterProducts: no filters returns all', () => {
  assert.equal(filterProducts(P, emptyFilters()).length, 2);
});
test('filterProducts: inStock hides sold-out products', () => {
  const f = emptyFilters(); f.inStock = true;
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Tank A Dress']);
});
test('filterProducts: category is OR within group', () => {
  const f = emptyFilters(); f.categories = new Set(['Hoodies']);
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Zip Hoodie']);
});
test('filterProducts: groups AND together', () => {
  const f = emptyFilters(); f.categories = new Set(['Hoodies']); f.colors = new Set(['Black']);
  assert.equal(filterProducts(P, f).length, 0);
});
test('filterProducts: search matches title text', () => {
  const f = emptyFilters(); f.search = 'zip';
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Zip Hoodie']);
});
test('filterProducts: price range bounds', () => {
  const f = emptyFilters(); f.priceMin = 10;
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Zip Hoodie']);
});
test('filterProducts: size+inStock requires an available matching variant', () => {
  const f = emptyFilters(); f.inStock = true; f.sizes = new Set(['4-5 Years']);
  assert.equal(filterProducts(P, f).length, 0); // Zip Hoodie has the size but it is sold out
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: FAIL — `filterProducts` not exported.

- [ ] **Step 3: Implement** — append to `public/nununu/core.mjs`:

```js
export function filterProducts(products, f) {
  const q = (f.search || '').toLowerCase().trim();
  return products.filter((p) => {
    if (f.inStock && !p.inStock) return false;
    if (f.categories.size && !f.categories.has(p.category)) return false;
    if (f.ages.size && !f.ages.has(p.ageGroup)) return false;
    if (typeof f.priceMin === 'number' && p.price < f.priceMin) return false;
    if (typeof f.priceMax === 'number' && p.price > f.priceMax) return false;
    if (q && !`${p.title} ${p.rawTitle}`.toLowerCase().includes(q)) return false;
    if (f.colors.size && !p.variants.some((v) => f.colors.has(v.color) && (!f.inStock || v.available))) return false;
    if (f.sizes.size && !p.variants.some((v) => f.sizes.has(v.size) && (!f.inStock || v.available))) return false;
    return true;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/core.mjs test/core.test.mjs
git commit -m "Add filterProducts with tests"
```

---

## Task 6: `sortProducts` (core, TDD)

**Files:**
- Modify: `public/nununu/core.mjs`
- Modify: `test/core.test.mjs`

- [ ] **Step 1: Add failing test** — append to `test/core.test.mjs`:

```js
import { sortProducts } from '../public/nununu/core.mjs';

const S = [
  { title: 'A', price: 20, discountPct: 10, createdAt: '2021-01-01' },
  { title: 'B', price: 5, discountPct: 80, createdAt: '2024-06-01' },
  { title: 'C', price: 12, discountPct: 50, createdAt: '2023-01-01' },
];

test('sortProducts does not mutate input', () => {
  const copy = [...S];
  sortProducts(S, 'price-asc');
  assert.deepEqual(S.map((p) => p.title), copy.map((p) => p.title));
});
test('sortProducts price-asc / price-desc', () => {
  assert.deepEqual(sortProducts(S, 'price-asc').map((p) => p.title), ['B', 'C', 'A']);
  assert.deepEqual(sortProducts(S, 'price-desc').map((p) => p.title), ['A', 'C', 'B']);
});
test('sortProducts newest by createdAt desc', () => {
  assert.deepEqual(sortProducts(S, 'newest').map((p) => p.title), ['B', 'C', 'A']);
});
test('sortProducts discount desc', () => {
  assert.deepEqual(sortProducts(S, 'discount').map((p) => p.title), ['B', 'C', 'A']);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: FAIL — `sortProducts` not exported.

- [ ] **Step 3: Implement** — append to `public/nununu/core.mjs`:

```js
export function sortProducts(products, sort) {
  const out = [...products];
  switch (sort) {
    case 'price-asc': out.sort((a, b) => a.price - b.price); break;
    case 'price-desc': out.sort((a, b) => b.price - a.price); break;
    case 'discount': out.sort((a, b) => b.discountPct - a.discountPct); break;
    case 'newest':
    default: out.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); break;
  }
  return out;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ~/development/shopify-browser && node --test test/core.test.mjs`
Expected: PASS (all core tests green).

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/core.mjs test/core.test.mjs
git commit -m "Add sortProducts with tests"
```

---

## Task 7: Add `test` script to package.json

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Add the test script.** Change the `"scripts"` block in `package.json` to:

```json
  "scripts": {
    "start": "serve public",
    "dev": "serve public",
    "test": "node --test test/"
  },
```

- [ ] **Step 2: Verify**

Run: `cd ~/development/shopify-browser && npm test`
Expected: PASS — all core tests run via `node --test test/`.

- [ ] **Step 3: Commit**

```bash
cd ~/development/shopify-browser
git add package.json
git commit -m "Add npm test script for core unit tests"
```

---

## Task 8: JSONP fetch + normalize + grid render

**Files:**
- Modify: `public/nununu/app.js`

Replace the placeholder `app.js` from Task 1 with the data + render layer. This task wires fetching, normalization, and initial grid render (no filters yet — that is Task 9).

- [ ] **Step 1: Replace `public/nununu/app.js`** with:

```js
import { normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex } from './core.mjs';

const STORE = '260-sample-sale';
const STORE_DOMAIN = `${STORE}.myshopify.com`;
const PAGE_SIZE = 250;
const BATCH = 40; // cards rendered per "Load more"

const state = {
  all: [],            // normalized NUNUNU products
  facets: null,
  filtered: [],
  rendered: 0,
  filters: { inStock: true, categories: new Set(), colors: new Set(), sizes: new Set(),
    ages: new Set(), priceMin: 0, priceMax: Infinity, search: '' },
  sort: 'newest',
};

const els = {
  status: document.getElementById('status'),
  grid: document.getElementById('grid'),
  loadMoreWrap: document.getElementById('load-more-wrap'),
  loadMore: document.getElementById('load-more'),
  search: document.getElementById('search'),
  sort: document.getElementById('sort'),
};

// ---- JSONP fetch (one page per script tag; no CORS) ----
function fetchPage(page) {
  return new Promise((resolve) => {
    const cb = `__nnCb_${page}_${Date.now()}`;
    const script = document.createElement('script');
    const timeout = setTimeout(() => { cleanup(); resolve(null); }, 20000);
    function cleanup() {
      clearTimeout(timeout);
      delete window[cb];
      if (script.parentNode) script.parentNode.removeChild(script);
    }
    window[cb] = (data) => { cleanup(); resolve(data && data.products ? data.products : []); };
    script.onerror = () => { cleanup(); resolve(null); };
    script.src = `https://${STORE_DOMAIN}/products.json?limit=${PAGE_SIZE}&page=${page}&callback=${cb}`;
    document.body.appendChild(script);
  });
}

async function loadAll() {
  const raw = [];
  let page = 1;
  while (true) {
    els.status.textContent = `Loading nununu products… (${raw.length} so far)`;
    const products = await fetchPage(page);
    if (products === null) { // hard error
      if (raw.length === 0) { els.status.textContent = 'Could not load products. '; return null; }
      break; // partial: keep what we have
    }
    raw.push(...products);
    if (products.length < PAGE_SIZE) break;
    page += 1;
  }
  return raw;
}

function init(rawProducts) {
  state.all = rawProducts
    .filter((p) => (p.vendor || '').toLowerCase() === 'nununu')
    .map((p) => normalizeProduct(p, STORE_DOMAIN));
  state.facets = buildFacets(state.all);
  state.filters.priceMin = state.facets.priceMin;
  state.filters.priceMax = state.facets.priceMax;
  applyAndRender();
}

// ---- render ----
function applyAndRender() {
  state.filtered = sortProducts(filterProducts(state.all, state.filters), state.sort);
  state.rendered = 0;
  els.grid.innerHTML = '';
  els.status.textContent = `Showing ${state.filtered.length} of ${state.all.length} products`;
  renderNextBatch();
}

function renderNextBatch() {
  const slice = state.filtered.slice(state.rendered, state.rendered + BATCH);
  const frag = document.createDocumentFragment();
  for (const p of slice) frag.appendChild(card(p));
  els.grid.appendChild(frag);
  state.rendered += slice.length;
  els.loadMoreWrap.classList.toggle('hidden', state.rendered >= state.filtered.length);
}

function card(p) {
  const el = document.createElement('article');
  el.className = 'nn-card';
  const img = p.images[0] || '';
  const img2 = p.images[1] || img;
  const swatches = p.colors.slice(0, 5)
    .map((c) => `<span title="${c}" style="background:${colorToHex(c)}"></span>`).join('');
  const badge = p.discountPct > 0 ? `<span class="nn-badge">-${p.discountPct}%</span>` : '';
  const compare = p.compareAt ? `<s>$${p.compareAt.toFixed(2)}</s>` : '';
  el.innerHTML = `
    <div class="nn-img" data-img2="${img2}">
      ${badge}
      <img loading="lazy" src="${img}" alt="${p.title}">
    </div>
    <div class="nn-swatches">${swatches}</div>
    <div class="nn-card-meta">
      <div class="nn-card-ttl">${p.title}</div>
      <div class="nn-card-price">$${p.price.toFixed(2)} ${compare}</div>
    </div>`;
  const imgEl = el.querySelector('img');
  el.querySelector('.nn-img').addEventListener('mouseenter', () => { imgEl.src = img2; });
  el.querySelector('.nn-img').addEventListener('mouseleave', () => { imgEl.src = img; });
  el.addEventListener('click', () => openModal(p));
  return el;
}

// openModal is defined in Task 10; stub so Task 8 runs standalone.
function openModal(p) { window.open(p.productUrl, '_blank', 'noopener'); }

// ---- events ----
els.loadMore.addEventListener('click', renderNextBatch);
els.sort.addEventListener('change', () => { state.sort = els.sort.value; applyAndRender(); });
let searchTimer;
els.search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { state.filters.search = els.search.value; applyAndRender(); }, 200);
});

// expose for later tasks
window.__nn = { state, applyAndRender, openModal };

// ---- boot ----
loadAll().then((raw) => { if (raw) init(raw); });
```

- [ ] **Step 2: Add card/badge/swatch styles** — append to `public/nununu/styles.css`:

```css
.nn-card{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;cursor:pointer;transition:box-shadow .15s,transform .15s}
.nn-card:hover{box-shadow:0 6px 20px rgba(0,0,0,.08);transform:translateY(-2px)}
.nn-img{position:relative;aspect-ratio:1/1;background:#f0ece4;overflow:hidden}
.nn-img img{width:100%;height:100%;object-fit:cover;display:block}
.nn-badge{position:absolute;top:8px;left:8px;background:var(--accent);color:#fff;font-size:10px;font-weight:600;padding:3px 8px;border-radius:12px;z-index:2}
.nn-swatches{display:flex;gap:4px;padding:8px 10px 0}
.nn-swatches span{width:12px;height:12px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}
.nn-card-meta{padding:4px 12px 14px}
.nn-card-ttl{font-size:12px;font-weight:500;line-height:1.35;margin-bottom:4px}
.nn-card-price{font-size:12px;color:var(--sale);font-weight:600}
.nn-card-price s{color:var(--muted);font-weight:400;margin-left:6px}
```

- [ ] **Step 3: Manual verification in the app**

Run: `cd ~/development/shopify-browser && npx serve public -l 5055 >/tmp/nn.log 2>&1 &`
Then open `http://localhost:5055/nununu/` in a browser. Expected: status shows "Showing 1151 of 1151 products" (with `inStock` default ON it will be fewer — roughly the in-stock subset), a grid of nununu cards with images, discount badges, swatches, and a working "Load more". Stop the server with `kill %1` when done.

- [ ] **Step 4: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/app.js public/nununu/styles.css
git commit -m "Fetch NUNUNU products via JSONP and render product grid"
```

---

## Task 9: Filter bar, facet counts, active-filter chips, URL state

**Files:**
- Modify: `public/nununu/app.js`
- Modify: `public/nununu/styles.css`

- [ ] **Step 1: Add the filter-bar module to `app.js`.** Insert this block immediately above the `// ---- boot ----` comment:

```js
// ---- filter bar ----
const filterBar = document.getElementById('filter-bar');
const activeWrap = document.getElementById('active-filters');

const GROUPS = [
  { key: 'categories', label: 'Category', facet: 'categories' },
  { key: 'colors', label: 'Color', facet: 'colors', swatch: true },
  { key: 'sizes', label: 'Size', facet: 'sizes' },
  { key: 'ages', label: 'Age', facet: 'ages' },
];

function buildFilterBar() {
  filterBar.innerHTML = '';

  // In-stock toggle
  const stock = document.createElement('button');
  stock.className = 'nn-chip nn-toggle';
  const paint = () => { stock.classList.toggle('on', state.filters.inStock); stock.textContent = state.filters.inStock ? '✓ In stock' : 'In stock'; };
  paint();
  stock.addEventListener('click', () => { state.filters.inStock = !state.filters.inStock; paint(); syncUrl(); applyAndRender(); refreshCounts(); });
  filterBar.appendChild(stock);

  // Multi-select dropdowns
  for (const g of GROUPS) filterBar.appendChild(dropdown(g));

  // Price chip (opens a tiny range popover)
  filterBar.appendChild(priceDropdown());
}

function dropdown(g) {
  const wrap = document.createElement('div');
  wrap.className = 'nn-dd';
  const btn = document.createElement('button');
  btn.className = 'nn-chip';
  wrap.appendChild(btn);
  const panel = document.createElement('div');
  panel.className = 'nn-dd-panel hidden';
  wrap.appendChild(panel);

  function label() {
    const n = state.filters[g.key].size;
    btn.textContent = n ? `${g.label} (${n})` : `${g.label} ▾`;
    btn.classList.toggle('on', n > 0);
  }
  function fill() {
    panel.innerHTML = '';
    for (const opt of state.facets[g.facet]) {
      const row = document.createElement('label');
      row.className = 'nn-dd-row';
      const checked = state.filters[g.key].has(opt.value) ? 'checked' : '';
      const sw = g.swatch ? `<span class="nn-dot" style="background:${colorToHex(opt.value)}"></span>` : '';
      row.innerHTML = `<input type="checkbox" ${checked}><span class="nn-dd-name">${sw}${opt.value}</span><span class="nn-dd-count">${opt.count}</span>`;
      row.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) state.filters[g.key].add(opt.value); else state.filters[g.key].delete(opt.value);
        label(); syncUrl(); applyAndRender(); renderActive(); refreshCounts();
      });
      panel.appendChild(row);
    }
  }
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nn-dd-panel').forEach((p) => { if (p !== panel) p.classList.add('hidden'); });
    if (panel.classList.contains('hidden')) fill();
    panel.classList.toggle('hidden');
  });
  wrap._refresh = () => { label(); if (!panel.classList.contains('hidden')) fill(); };
  label();
  return wrap;
}

function priceDropdown() {
  const wrap = document.createElement('div');
  wrap.className = 'nn-dd';
  const btn = document.createElement('button');
  btn.className = 'nn-chip';
  btn.textContent = 'Price ▾';
  const panel = document.createElement('div');
  panel.className = 'nn-dd-panel nn-price-panel hidden';
  const lo = state.facets.priceMin, hi = state.facets.priceMax;
  panel.innerHTML = `
    <div class="nn-price-row"><span>Min $<b id="pmin">${lo}</b></span><span>Max $<b id="pmax">${hi}</b></span></div>
    <input id="pminr" type="range" min="${lo}" max="${hi}" step="1" value="${lo}">
    <input id="pmaxr" type="range" min="${lo}" max="${hi}" step="1" value="${hi}">`;
  wrap.appendChild(btn); wrap.appendChild(panel);
  const pminr = panel.querySelector('#pminr'), pmaxr = panel.querySelector('#pmaxr');
  function update() {
    let a = Number(pminr.value), b = Number(pmaxr.value);
    if (a > b) [a, b] = [b, a];
    state.filters.priceMin = a; state.filters.priceMax = b;
    panel.querySelector('#pmin').textContent = a; panel.querySelector('#pmax').textContent = b;
    btn.classList.toggle('on', a > lo || b < hi);
    btn.textContent = (a > lo || b < hi) ? `Price $${a}–$${b}` : 'Price ▾';
    syncUrl(); applyAndRender();
  }
  pminr.addEventListener('input', update); pmaxr.addEventListener('input', update);
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nn-dd-panel').forEach((p) => { if (p !== panel) p.classList.add('hidden'); });
    panel.classList.toggle('hidden');
  });
  return wrap;
}

// recompute facet counts against the currently filtered set, while keeping every
// option visible (options not in the filtered set show count 0 rather than vanishing).
function refreshCounts() {
  const live = buildFacets(filterProducts(state.all, state.filters));
  const full = buildFacets(state.all);
  const merge = (fullArr, liveArr) => {
    const m = new Map(liveArr.map((o) => [o.value, o.count]));
    return fullArr.map((o) => ({ value: o.value, count: m.get(o.value) || 0 }));
  };
  state.facets = {
    categories: merge(full.categories, live.categories),
    colors: merge(full.colors, live.colors),
    sizes: merge(full.sizes, live.sizes),
    ages: merge(full.ages, live.ages),
    priceMin: full.priceMin, priceMax: full.priceMax,
  };
  filterBar.querySelectorAll('.nn-dd').forEach((w) => w._refresh && w._refresh());
}

function renderActive() {
  activeWrap.innerHTML = '';
  const chips = [];
  for (const g of GROUPS) for (const v of state.filters[g.key]) chips.push([g.key, v, v]);
  for (const [key, v, label] of chips) {
    const c = document.createElement('span');
    c.className = 'nn-active-chip';
    c.innerHTML = `${label} <i>×</i>`;
    c.addEventListener('click', () => {
      state.filters[key].delete(v);
      buildFilterBar(); syncUrl(); applyAndRender(); renderActive();
    });
    activeWrap.appendChild(c);
  }
  if (chips.length) {
    const clear = document.createElement('span');
    clear.className = 'nn-active-chip nn-clear';
    clear.textContent = 'Clear all';
    clear.addEventListener('click', () => {
      for (const g of GROUPS) state.filters[g.key].clear();
      buildFilterBar(); syncUrl(); applyAndRender(); renderActive();
    });
    activeWrap.appendChild(clear);
  }
}

// close dropdowns on outside click
document.addEventListener('click', (e) => {
  if (!e.target.closest('.nn-dd')) document.querySelectorAll('.nn-dd-panel').forEach((p) => p.classList.add('hidden'));
});

// ---- URL state ----
function syncUrl() {
  const q = new URLSearchParams();
  for (const g of GROUPS) if (state.filters[g.key].size) q.set(g.key, [...state.filters[g.key]].join('~'));
  if (!state.filters.inStock) q.set('instock', '0');
  if (state.filters.search) q.set('q', state.filters.search);
  if (state.sort !== 'newest') q.set('sort', state.sort);
  const s = q.toString();
  history.replaceState(null, '', s ? `?${s}` : location.pathname);
}
function readUrl() {
  const q = new URLSearchParams(location.search);
  for (const g of GROUPS) { const v = q.get(g.key); if (v) state.filters[g.key] = new Set(v.split('~')); }
  if (q.get('instock') === '0') state.filters.inStock = false;
  if (q.get('q')) { state.filters.search = q.get('q'); els.search.value = q.get('q'); }
  if (q.get('sort')) { state.sort = q.get('sort'); els.sort.value = q.get('sort'); }
}
```

- [ ] **Step 2: Wire the filter bar into `init()`.** In `app.js`, change the `init` function body so that after setting `state.facets` and the price bounds, it reads the URL and builds the bar. Replace:

```js
  state.facets = buildFacets(state.all);
  state.filters.priceMin = state.facets.priceMin;
  state.filters.priceMax = state.facets.priceMax;
  applyAndRender();
```
with:
```js
  state.facets = buildFacets(state.all);
  state.filters.priceMin = state.facets.priceMin;
  state.filters.priceMax = state.facets.priceMax;
  readUrl();
  buildFilterBar();
  renderActive();
  applyAndRender();
```

- [ ] **Step 3: Add filter-bar styles** — append to `public/nununu/styles.css`:

```css
.nn-chip{font:inherit;font-size:12px;color:var(--ink);background:var(--chip);border:1px solid var(--line);border-radius:18px;padding:7px 14px;cursor:pointer}
.nn-chip.on{background:var(--accent);color:#fff;border-color:var(--accent)}
.nn-dd{position:relative}
.nn-dd-panel{position:absolute;top:calc(100% + 6px);left:0;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.12);padding:8px;min-width:200px;max-height:320px;overflow:auto;z-index:30}
.nn-dd-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;font-size:12px;cursor:pointer}
.nn-dd-row:hover{background:#f6f3ee}
.nn-dd-name{flex:1;display:flex;align-items:center;gap:7px}
.nn-dd-count{color:var(--muted);font-size:11px}
.nn-dot{width:12px;height:12px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}
.nn-price-panel{min-width:240px}
.nn-price-row{display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px}
.nn-price-panel input[type=range]{width:100%}
.nn-active-chip{font-size:11px;background:#efe9df;border-radius:14px;padding:4px 10px;cursor:pointer;color:#444;margin:6px 0}
.nn-active-chip i{font-style:normal;color:#999;margin-left:2px}
.nn-active-chip.nn-clear{background:none;text-decoration:underline;color:var(--muted)}
```

- [ ] **Step 4: Manual verification**

Run: `cd ~/development/shopify-browser && npx serve public -l 5055 >/tmp/nn.log 2>&1 &`
Open `http://localhost:5055/nununu/`. Expected: filter chips (In stock, Category, Color, Size, Age, Price) appear. Selecting Category→Hoodies narrows the grid and shows an active chip; counts appear next to each option; toggling "In stock" changes the count; reloading the page with `?categories=Hoodies` keeps the filter applied. `kill %1` when done.

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/app.js public/nununu/styles.css
git commit -m "Add faceted filter bar, counts, active chips, and URL state"
```

---

## Task 10: Quick-view modal

**Files:**
- Modify: `public/nununu/app.js`
- Modify: `public/nununu/styles.css`

- [ ] **Step 1: Replace the `openModal` stub in `app.js`** (the one-line `window.open` version from Task 8) with the full modal:

```js
const backdrop = document.getElementById('modal-backdrop');
const modal = document.getElementById('modal');

function openModal(p) {
  const gallery = p.images.map((src, i) =>
    `<img src="${src}" class="${i === 0 ? 'active' : ''}" data-i="${i}" loading="lazy" alt="${p.title}">`).join('');
  const thumbs = p.images.map((src, i) =>
    `<button class="nn-thumb ${i === 0 ? 'active' : ''}" data-i="${i}"><img src="${src}" alt=""></button>`).join('');
  const colorDots = p.colors.map((c) =>
    `<span class="nn-dot" title="${c}" style="background:${colorToHex(c)}"></span>`).join('');
  // size availability: a size is available if any variant with that size is available
  const sizeCells = p.sizes.map((s) => {
    const avail = p.variants.some((v) => v.size === s && v.available);
    return `<span class="nn-size ${avail ? '' : 'out'}">${s}</span>`;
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
        <div class="nn-modal-cat">${p.ageGroup} · ${p.category}</div>
        <h2 class="nn-modal-ttl">${p.title}</h2>
        <div class="nn-modal-price">$${p.price.toFixed(2)} ${compare}</div>
        <div class="nn-modal-label">Colors</div>
        <div class="nn-modal-colors">${colorDots || '<span class="nn-muted">—</span>'}</div>
        <div class="nn-modal-label">Sizes <span class="nn-muted">(greyed = sold out)</span></div>
        <div class="nn-modal-sizes">${sizeCells || '<span class="nn-muted">—</span>'}</div>
        <a class="nn-buy" href="${p.productUrl}" target="_blank" rel="noopener">View on 260 Sample Sale →</a>
      </div>
    </div>`;

  // gallery switching
  const mains = modal.querySelectorAll('.nn-gallery-main img');
  modal.querySelectorAll('.nn-thumb').forEach((t) => t.addEventListener('click', () => {
    const i = t.dataset.i;
    modal.querySelectorAll('.nn-thumb').forEach((x) => x.classList.toggle('active', x === t));
    mains.forEach((m) => m.classList.toggle('active', m.dataset.i === i));
  }));
  modal.querySelector('.nn-modal-close').addEventListener('click', closeModal);
  backdrop.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
function closeModal() { backdrop.classList.add('hidden'); document.body.style.overflow = ''; }
backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
```

- [ ] **Step 2: Add modal styles** — append to `public/nununu/styles.css`:

```css
.nn-modal-backdrop{position:fixed;inset:0;background:rgba(20,18,15,.55);display:flex;align-items:center;justify-content:center;z-index:50;padding:20px}
.nn-modal{background:#fff;border-radius:16px;max-width:880px;width:100%;max-height:90vh;overflow:auto;position:relative}
.nn-modal-close{position:absolute;top:12px;right:14px;border:none;background:rgba(255,255,255,.85);font-size:22px;line-height:1;width:34px;height:34px;border-radius:50%;cursor:pointer;z-index:3}
.nn-modal-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:0}
@media(max-width:680px){.nn-modal-grid{grid-template-columns:1fr}}
.nn-gallery{padding:16px}
.nn-gallery-main{position:relative;aspect-ratio:1/1;background:#f0ece4;border-radius:12px;overflow:hidden}
.nn-gallery-main img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .2s}
.nn-gallery-main img.active{opacity:1}
.nn-thumbs{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.nn-thumb{width:54px;height:54px;border-radius:8px;overflow:hidden;border:2px solid transparent;background:none;padding:0;cursor:pointer}
.nn-thumb.active{border-color:var(--accent)}
.nn-thumb img{width:100%;height:100%;object-fit:cover}
.nn-modal-info{padding:28px 28px 28px 12px}
.nn-modal-cat{font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--muted)}
.nn-modal-ttl{font-size:22px;margin:6px 0 10px}
.nn-modal-price{font-size:18px;color:var(--sale);font-weight:600;margin-bottom:18px}
.nn-modal-price s{color:var(--muted);font-weight:400;margin-left:8px}
.nn-modal-label{font-size:11px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);margin:14px 0 8px}
.nn-modal-colors{display:flex;gap:8px;flex-wrap:wrap}
.nn-modal-colors .nn-dot{width:22px;height:22px}
.nn-modal-sizes{display:flex;gap:8px;flex-wrap:wrap}
.nn-size{border:1px solid var(--line);border-radius:8px;padding:6px 12px;font-size:12px}
.nn-size.out{color:#c9c4bb;text-decoration:line-through;background:#f6f4f0}
.nn-buy{display:inline-block;margin-top:24px;background:var(--accent);color:#fff;text-decoration:none;border-radius:22px;padding:12px 24px;font-size:13px}
.nn-muted{color:var(--muted);font-size:11px;text-transform:none;letter-spacing:0}
```

- [ ] **Step 3: Manual verification**

Run: `cd ~/development/shopify-browser && npx serve public -l 5055 >/tmp/nn.log 2>&1 &`
Open `http://localhost:5055/nununu/`, click a card. Expected: modal opens with image gallery (thumbnails switch the main image), color dots, a size grid with sold-out sizes greyed/struck, price, and a "View on 260 Sample Sale →" button that opens the real product page in a new tab. Esc and backdrop click close it. `kill %1` when done.

- [ ] **Step 4: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/app.js public/nununu/styles.css
git commit -m "Add quick-view modal with gallery and size availability"
```

---

## Task 11: Error and empty states

**Files:**
- Modify: `public/nununu/app.js`

- [ ] **Step 1: Add a retry-capable error state.** In `app.js`, replace the boot block at the bottom:

```js
loadAll().then((raw) => { if (raw) init(raw); });
```
with:
```js
function showFatal() {
  els.status.innerHTML = 'Could not load products from the store. ';
  const retry = document.createElement('button');
  retry.className = 'nn-chip';
  retry.textContent = 'Retry';
  retry.addEventListener('click', () => { els.status.textContent = 'Loading nununu products…'; boot(); });
  els.status.appendChild(retry);
}
function boot() { loadAll().then((raw) => { if (raw && raw.length) init(raw); else showFatal(); }); }
boot();
```

- [ ] **Step 2: Add an empty-results message.** In `applyAndRender()`, after computing `state.filtered` and clearing the grid, add an empty state. Replace:

```js
  els.status.textContent = `Showing ${state.filtered.length} of ${state.all.length} products`;
  renderNextBatch();
```
with:
```js
  els.status.textContent = `Showing ${state.filtered.length} of ${state.all.length} products`;
  if (state.filtered.length === 0) {
    els.grid.innerHTML = '<div class="nn-empty">No products match these filters.<br><button class="nn-chip" id="nn-clear-empty">Clear filters</button></div>';
    els.loadMoreWrap.classList.add('hidden');
    const btn = document.getElementById('nn-clear-empty');
    if (btn) btn.addEventListener('click', () => {
      for (const g of GROUPS) state.filters[g.key].clear();
      state.filters.search = ''; els.search.value = '';
      state.filters.priceMin = state.facets.priceMin; state.filters.priceMax = state.facets.priceMax;
      buildFilterBar(); renderActive(); syncUrl(); applyAndRender();
    });
    return;
  }
  renderNextBatch();
```

- [ ] **Step 3: Add empty-state style** — append to `public/nununu/styles.css`:

```css
.nn-empty{grid-column:1/-1;text-align:center;color:var(--muted);padding:60px 0;font-size:14px}
.nn-empty button{margin-top:14px}
```

- [ ] **Step 4: Manual verification**

Run: `cd ~/development/shopify-browser && npx serve public -l 5055 >/tmp/nn.log 2>&1 &`
Open `http://localhost:5055/nununu/`, search for `zzzzz`. Expected: "No products match these filters." with a working Clear-filters button. `kill %1` when done.

- [ ] **Step 5: Commit**

```bash
cd ~/development/shopify-browser
git add public/nununu/app.js public/nununu/styles.css
git commit -m "Add error retry and empty-results states"
```

---

## Task 12: Final verification and link from the existing app

**Files:**
- Modify: `public/index.html`

- [ ] **Step 1: Run the full unit suite**

Run: `cd ~/development/shopify-browser && npm test`
Expected: PASS — all `core.mjs` tests green.

- [ ] **Step 2: Add a discoverable link from the existing browser to the nununu store.** In `public/index.html`, inside the `<header>` block (right after the `<h1>…</h1>` line), add:

```html
            <a href="/nununu/" class="nununu-link">nununu sample sale →</a>
```

- [ ] **Step 3: End-to-end smoke test**

Run: `cd ~/development/shopify-browser && npx serve public -l 5055 >/tmp/nn.log 2>&1 &`
Open `http://localhost:5055/nununu/`. Verify in order: products load; "In stock" defaults on; pick Category + Color + Size together and confirm the grid narrows and counts/active-chips update; change Sort to "Biggest Discount" and confirm reordering; open a product modal and click through to the real product page; reload with filters in the URL and confirm they persist. `kill %1` when done.

- [ ] **Step 4: Commit**

```bash
cd ~/development/shopify-browser
git add public/index.html
git commit -m "Link existing browser to nununu sample-sale store"
```

---

## Done criteria

- `npm test` passes (all `core.mjs` logic covered).
- `/nununu/` loads ~1,151 NUNUNU products, defaults to in-stock only, and supports Category/Color/Size/Age/Price/Search filters with live counts, four sort orders, a quick-view modal, shareable URL state, and graceful error/empty states.
- The existing app is unchanged except for one added link.
