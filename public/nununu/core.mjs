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
    id: v.id,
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
  const compareAt = price > 0 && rep.compareAt && rep.compareAt > price ? rep.compareAt : null;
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
    images: (raw.images || []).map((i) => i.src).filter(Boolean),
    createdAt: raw.created_at || '',
    productUrl: `https://${storeDomain}/products/${raw.handle}`,
  };
}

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

export function buildFacets(products, opts = {}) {
  const inStock = !!opts.inStock;
  const prices = products.map((p) => p.price).filter((n) => typeof n === 'number' && !Number.isNaN(n));
  const pickColors = inStock
    ? (p) => [...new Set((p.variants || []).filter((v) => v.available).map((v) => v.color).filter(Boolean))]
    : (p) => p.colors;
  const pickSizes = inStock
    ? (p) => [...new Set((p.variants || []).filter((v) => v.available).map((v) => v.size).filter(Boolean))]
    : (p) => p.sizes;
  return {
    categories: counted(tally(products, (p) => p.category), (a, b) => a.value.localeCompare(b.value)),
    colors: counted(tally(products, pickColors), (a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    sizes: counted(tally(products, pickSizes), orderByList(SIZE_ORDER)),
    ages: counted(tally(products, (p) => p.ageGroup), orderByList(AGE_GROUP_ORDER)),
    priceMin: prices.length ? Math.min(...prices) : 0,
    priceMax: prices.length ? Math.max(...prices) : 0,
  };
}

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

export function findVariant(product, color, size) {
  return (product.variants || []).find(
    (v) => v.size === size && (color == null || v.color === color)) || null;
}

export function buildCheckoutUrl(variantIds, storeDomain) {
  if (!variantIds || !variantIds.length) return '';
  return `https://${storeDomain}/cart/${variantIds.map((id) => `${id}:1`).join(',')}`;
}
