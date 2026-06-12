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
