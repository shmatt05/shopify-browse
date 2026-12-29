import type { Colorway, Variant } from './types';

export interface CartLine {
  variantId: number;
  qty: number;
  name: string;
  brand: string;
  color: string;
  size: string;
  price: number;
  compareAt: number | null;
  image: string | null;
  handle: string;
  colorwayId: string;
}
/** One cart per store, because each store checks out separately. */
export type Carts = Record<string, CartLine[]>;

export type CartAction =
  | { type: 'add'; domain: string; line: CartLine }
  | { type: 'merge'; domain: string; lines: CartLine[] }
  | { type: 'setQty'; domain: string; variantId: number; qty: number }
  | { type: 'clear'; domain: string }
  | { type: 'load'; carts: Carts };

const MAX_QTY = 20;
const clampQty = (n: number) => Math.min(MAX_QTY, Math.max(0, Math.floor(n) || 0));

/** Updates carts without changing the previous state. */
export function cartReducer(carts: Carts, action: CartAction): Carts {
  if (action.type === 'load') return action.carts;
  const lines = carts[action.domain] ?? [];
  const put = (next: CartLine[]): Carts => {
    const { [action.domain]: _, ...others } = carts;
    return next.length ? { ...others, [action.domain]: next } : others;
  };
  const addOne = (list: CartLine[], line: CartLine) =>
    list.some((l) => l.variantId === line.variantId)
      ? list.map((l) => (l.variantId === line.variantId ? { ...line, qty: clampQty(l.qty + line.qty) } : l))
      : [...list, { ...line, qty: clampQty(line.qty) }];
  switch (action.type) {
    case 'add': return put(addOne(lines, action.line));
    case 'merge': return put(action.lines.reduce(addOne, lines));
    case 'setQty': {
      const qty = clampQty(action.qty);
      return put(lines.flatMap((l) => (l.variantId !== action.variantId ? [l] : qty ? [{ ...l, qty }] : [])));
    }
    case 'clear': return put([]);
  }
}

/** Builds a cart line from what is on screen. */
export function toLine(c: Colorway, v: Variant, qty = 1): CartLine {
  return {
    variantId: v.id, qty, name: c.name, brand: c.brand, color: c.color, size: v.label, price: v.price, compareAt: v.compareAt,
    image: c.images[0] ?? null, handle: c.handle, colorwayId: c.id,
  };
}

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty * l.price, 0);

const pairs = (lines: { variantId: number; qty: number }[]) => lines.map((l) => `${l.variantId}:${l.qty}`).join(',');
/** The store's own link that opens a prefilled cart. */
export const checkoutUrl = (domain: string, lines: { variantId: number; qty: number }[]) => `https://${domain}/cart/${pairs(lines)}`;
export interface CheckedLine { line: CartLine; soldOut: boolean; oldPrice: number | null }
/** Brings saved cart lines up to date with the store. Without a full catalog, lines stay as they were. */
export function checkLines(lines: CartLine[], catalog: { complete: boolean; items: Colorway[] } | null): CheckedLine[] {
  if (!catalog) return lines.map((line) => ({ line, soldOut: false, oldPrice: null }));
  return resolveSharedCart(lines, catalog.items).map((r, i) => {
    const old = lines[i]!;
    if (r.status === 'missing') return { line: old, soldOut: catalog.complete, oldPrice: null };
    return { line: r.line, soldOut: r.status === 'sold-out', oldPrice: r.line.price !== old.price ? old.price : null };
  });
}
/** A link that opens this cart in the app. */
export const shareUrl = (origin: string, domain: string, lines: { variantId: number; qty: number }[]) => `${origin}/cart/${domain}?items=${pairs(lines)}`;

export interface SharedItem { variantId: number; qty: number }
/** Reads a shared cart from its link, skipping anything malformed. */
export function parseSharedCart(items: string | null): SharedItem[] {
  const out = new Map<number, number>();
  for (const part of (items ?? '').split(',').slice(0, 200)) {
    const m = /^(\d{1,16}):(\d{1,3})$/.exec(part.trim());
    const qty = m ? clampQty(Number(m[2])) : 0;
    if (m && qty) out.set(Number(m[1]), qty);
  }
  return [...out].map(([variantId, qty]) => ({ variantId, qty }));
}

export type SharedLine = { status: 'available' | 'sold-out'; line: CartLine } | { status: 'missing'; variantId: number; qty: number };
/** Matches a shared cart to the live catalog. Nothing is dropped silently. */
export function resolveSharedCart(shared: SharedItem[], items: Colorway[]): SharedLine[] {
  const wanted = new Set(shared.map((s) => s.variantId));
  const found = new Map<number, [Colorway, Variant]>();
  for (const c of items) for (const v of c.variants) if (wanted.has(v.id)) found.set(v.id, [c, v]);
  return shared.map(({ variantId, qty }) => {
    const hit = found.get(variantId);
    return hit ? { status: hit[1].available ? 'available' : 'sold-out', line: toLine(hit[0], hit[1], qty) } : { status: 'missing', variantId, qty };
  });
}
