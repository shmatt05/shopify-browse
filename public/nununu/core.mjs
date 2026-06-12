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
