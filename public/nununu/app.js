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
    .map((c) => `<span title="${esc(c)}" style="background:${esc(colorToHex(c))}"></span>`).join('');
  const badge = p.discountPct > 0 ? `<span class="nn-badge">-${p.discountPct}%</span>` : '';
  const compare = p.compareAt ? `<s>$${p.compareAt.toFixed(2)}</s>` : '';
  el.innerHTML = `
    <div class="nn-img" data-img2="${esc(img2)}">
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
