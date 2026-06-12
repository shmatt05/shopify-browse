import { normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex, findVariant } from './core.mjs';
import { mountCart, addToCart } from './cart.js';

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

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let __cbSeq = 0;

// ---- JSONP fetch (one page per script tag; no CORS) ----
function fetchPage(page) {
  return new Promise((resolve) => {
    const cb = `__nnCb_${page}_${__cbSeq++}`;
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
  readUrl();
  buildFilterBar();
  renderActive();
  refreshCounts();
  applyAndRender();
}

// ---- render ----
function applyAndRender() {
  state.filtered = sortProducts(filterProducts(state.all, state.filters), state.sort);
  state.rendered = 0;
  els.grid.innerHTML = '';
  els.status.textContent = `Showing ${state.filtered.length} of ${state.all.length} products`;
  if (state.filtered.length === 0) {
    els.grid.innerHTML = '<div class="nn-empty">No products match these filters.<br><button class="nn-chip" id="nn-clear-empty">Clear filters</button></div>';
    els.loadMoreWrap.classList.add('hidden');
    const btn = document.getElementById('nn-clear-empty');
    if (btn) btn.addEventListener('click', () => {
      for (const g of GROUPS) state.filters[g.key].clear();
      state.filters.search = ''; els.search.value = '';
      state.filters.priceMin = state.facets.priceMin; state.filters.priceMax = state.facets.priceMax;
      buildFilterBar(); renderActive(); syncUrl(); applyAndRender(); refreshCounts();
    });
    return;
  }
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
    .map((c) => `<span title="${esc(c)}" style="background:${esc(colorToHex(c))}"></span>`).join('');
  const badge = p.discountPct > 0 ? `<span class="nn-badge">-${p.discountPct}%</span>` : '';
  const compare = p.compareAt ? `<s>$${p.compareAt.toFixed(2)}</s>` : '';
  el.innerHTML = `
    <div class="nn-img">
      ${badge}
      <img loading="lazy" src="${esc(img)}" alt="${esc(p.title)}">
    </div>
    <div class="nn-swatches">${swatches}</div>
    <div class="nn-card-meta">
      <div class="nn-card-ttl">${esc(p.title)}</div>
      <div class="nn-card-price">$${p.price.toFixed(2)} ${compare}</div>
    </div>`;
  const imgEl = el.querySelector('img');
  if (img2 !== img) {
    const imgDiv = el.querySelector('.nn-img');
    imgDiv.addEventListener('mouseenter', () => { imgEl.src = img2; });
    imgDiv.addEventListener('mouseleave', () => { imgEl.src = img; });
  }
  el.addEventListener('click', () => openModal(p));
  return el;
}

const backdrop = document.getElementById('modal-backdrop');
const modal = document.getElementById('modal');
let __modalLastFocus = null;

function openModal(p) {
  const gallery = p.images.map((src, i) =>
    `<img src="${esc(src)}" class="${i === 0 ? 'active' : ''}" data-i="${i}" loading="lazy" alt="${esc(p.title)}">`).join('');
  const thumbs = p.images.map((src, i) =>
    `<button class="nn-thumb ${i === 0 ? 'active' : ''}" data-i="${i}"><img src="${esc(src)}" alt=""></button>`).join('');
  const colorBtns = p.colors.map((c, i) =>
    `<button class="nn-dot nn-color-opt${(p.colors.length === 1 || i === 0) ? ' sel' : ''}" data-color="${esc(c)}" title="${esc(c)}" style="background:${esc(colorToHex(c))}"></button>`).join('');
  const sizeBtns = p.sizes.map((s) =>
    `<button class="nn-size nn-size-opt" data-size="${esc(s)}">${esc(s)}</button>`).join('');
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
  function paintSizes() {
    modal.querySelectorAll('.nn-size-opt').forEach((b) => {
      const avail = p.variants.some((v) => v.size === b.dataset.size && (selColor == null || v.color === selColor) && v.available);
      b.classList.toggle('out', !avail);
      b.disabled = !avail;
    });
  }
  function refreshAdd() {
    const v = selSize ? findVariant(p, selColor, selSize) : null;
    const ok = !!(v && v.available);
    addBtn.disabled = !ok;
    addBtn.textContent = !selSize ? 'Select a size' : (ok ? 'Add to cart' : 'Unavailable');
  }
  modal.querySelectorAll('.nn-color-opt').forEach((b) => b.addEventListener('click', () => {
    selColor = b.dataset.color;
    modal.querySelectorAll('.nn-color-opt').forEach((x) => x.classList.toggle('sel', x === b));
    selSize = null;
    modal.querySelectorAll('.nn-size-opt').forEach((x) => x.classList.remove('sel'));
    paintSizes();
    refreshAdd();
  }));
  modal.querySelectorAll('.nn-size-opt').forEach((b) => b.addEventListener('click', () => {
    if (b.disabled) return;
    selSize = b.dataset.size;
    modal.querySelectorAll('.nn-size-opt').forEach((x) => x.classList.toggle('sel', x === b));
    refreshAdd();
  }));
  addBtn.addEventListener('click', () => {
    const v = findVariant(p, selColor, selSize);
    if (!v || !v.available) return;
    addToCart({ id: v.id, productTitle: p.title, color: selColor, size: selSize, price: v.price, image: p.images[0] || '' });
    addBtn.textContent = 'Added ✓';
    addBtn.disabled = true;
    setTimeout(() => { addBtn.disabled = false; addBtn.textContent = 'Add to cart'; }, 1400);
  });
  paintSizes();
  refreshAdd();

  modal.querySelector('.nn-modal-close').addEventListener('click', closeModal);
  __modalLastFocus = document.activeElement;
  backdrop.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  modal.querySelector('.nn-modal-close').focus();
}
function closeModal() {
  backdrop.classList.add('hidden');
  document.body.style.overflow = '';
  if (__modalLastFocus && typeof __modalLastFocus.focus === 'function') { __modalLastFocus.focus(); __modalLastFocus = null; }
}
backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !backdrop.classList.contains('hidden')) closeModal(); });

// ---- events ----
els.loadMore.addEventListener('click', renderNextBatch);
els.sort.addEventListener('change', () => { state.sort = els.sort.value; syncUrl(); applyAndRender(); });
let searchTimer;
els.search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { state.filters.search = els.search.value; syncUrl(); applyAndRender(); }, 200);
});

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
      const sw = g.swatch ? `<span class="nn-dot" style="background:${esc(colorToHex(opt.value))}"></span>` : '';
      row.innerHTML = `<input type="checkbox" ${checked}><span class="nn-dd-name">${sw}${esc(opt.value)}</span><span class="nn-dd-count">${opt.count}</span>`;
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
    if (a > b) { [a, b] = [b, a]; pminr.value = a; pmaxr.value = b; }
    state.filters.priceMin = a; state.filters.priceMax = b;
    panel.querySelector('#pmin').textContent = a; panel.querySelector('#pmax').textContent = b;
    btn.classList.toggle('on', a > lo || b < hi);
    btn.textContent = (a > lo || b < hi) ? `Price $${a}–$${b}` : 'Price ▾';
    syncUrl(); applyAndRender(); refreshCounts();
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
  const live = buildFacets(filterProducts(state.all, state.filters), { inStock: state.filters.inStock });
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
    c.innerHTML = `${esc(label)} <i>×</i>`;
    c.addEventListener('click', () => {
      state.filters[key].delete(v);
      buildFilterBar(); syncUrl(); applyAndRender(); renderActive(); refreshCounts();
    });
    activeWrap.appendChild(c);
  }
  if (chips.length) {
    const clear = document.createElement('span');
    clear.className = 'nn-active-chip nn-clear';
    clear.textContent = 'Clear all';
    clear.addEventListener('click', () => {
      for (const g of GROUPS) state.filters[g.key].clear();
      buildFilterBar(); syncUrl(); applyAndRender(); renderActive(); refreshCounts();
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

// ---- boot ----
function showFatal() {
  els.status.innerHTML = 'Could not load products from the store. ';
  const retry = document.createElement('button');
  retry.className = 'nn-chip';
  retry.textContent = 'Retry';
  retry.addEventListener('click', () => { els.status.textContent = 'Loading nununu products…'; boot(); });
  els.status.appendChild(retry);
}
function boot() { loadAll().then((raw) => { if (raw && raw.length) init(raw); else showFatal(); }); }
mountCart();
boot();
