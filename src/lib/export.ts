import type { Style } from './types';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Builds a standalone page of the current view, for keeping or sending. */
export function exportPage(styles: Style[], domain: string, title: string, madeAt: Date): string {
  const cards = styles.flatMap((s) => s.colorways).map((c) => {
    const sizes = [...new Set(c.variants.filter((v) => v.available).map((v) => v.label))].join(', ');
    return `<a href="${esc(`https://${domain}/products/${encodeURIComponent(c.handle)}`)}">${c.images[0] ? `<img loading="lazy" src="${esc(c.images[0])}" alt="">` : ''}<b>${esc(c.brand)}</b><span>${esc(c.name)}${c.color ? `, ${esc(c.color)}` : ''}</span><span>$${c.price.toFixed(2)}${c.compareAt ? ` <s>$${c.compareAt.toFixed(2)}</s>` : ''}</span><small>${esc(sizes || 'Sold out')}</small></a>`;
  });
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>body{font:15px/1.4 system-ui;margin:24px;color:#111}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:24px 16px}a{color:inherit;text-decoration:none;display:grid;gap:2px;align-content:start}img{width:100%;aspect-ratio:3/4;object-fit:cover}small,s{color:#666}</style><h1>${esc(title)}</h1><p>${cards.length} items, saved ${esc(madeAt.toLocaleString('en-US'))}. Prices and stock change.</p><main>${cards.join('')}</main></html>`;
}
