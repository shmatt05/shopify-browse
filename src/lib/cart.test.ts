import { afterEach, describe, expect, it, vi } from 'vitest';
import { cartCount, cartReducer, cartTotal, checkLines, checkoutUrl, parseSharedCart, resolveSharedCart, shareUrl, type CartLine, type Carts } from './cart';
import { isCarts, readJson, writeJson } from './storage';
import type { Colorway } from './types';

const line = (variantId: number, qty = 1): CartLine => ({ variantId, qty, name: 'Dress', brand: 'B', color: 'Red', size: 'M', price: 10, compareAt: 20, image: null, handle: 'd', colorwayId: '1' });
const add = (carts: Carts, domain: string, l: CartLine) => cartReducer(carts, { type: 'add', domain, line: l });

describe('cart', () => {
  it('adds up repeats and keeps stores apart', () => {
    const carts = add(add(add({}, 'a.com', line(1)), 'a.com', line(1, 2)), 'b.com', line(2));
    expect(cartCount(carts['a.com']!)).toBe(3);
    expect(cartTotal(carts['a.com']!)).toBe(30);
    expect(carts['b.com']).toHaveLength(1);
  });
  it('removes a line at zero and forgets empty carts', () => {
    expect(cartReducer(add({}, 'a.com', line(1)), { type: 'setQty', domain: 'a.com', variantId: 1, qty: 0 })).toEqual({});
  });
  it('builds the store checkout link', () => {
    expect(checkoutUrl('a.com', [line(1, 2), line(5)])).toBe('https://a.com/cart/1:2,5:1');
  });
});

describe('shared carts', () => {
  it('round-trips through the link', () => {
    const url = new URL(shareUrl('https://app.test', 'a.com', [line(41, 2), line(42)]));
    expect(url.pathname).toBe('/cart/a.com');
    expect(parseSharedCart(url.searchParams.get('items'))).toEqual([{ variantId: 41, qty: 2 }, { variantId: 42, qty: 1 }]);
  });
  it('skips junk', () => {
    expect(parseSharedCart('1:1,abc,2:0,3:-1,:,4:2:9')).toEqual([{ variantId: 1, qty: 1 }]);
    expect(parseSharedCart(null)).toEqual([]);
  });
  it('marks sold-out and missing items instead of dropping them', () => {
    const items = [{ id: '1', name: 'Dress', brand: 'B', color: 'Red', images: [], handle: 'd', variants: [
      { id: 1, label: 'S', size: null, available: true, price: 5, compareAt: null }, { id: 2, label: 'M', size: null, available: false, price: 5, compareAt: null },
    ] }] as unknown as Colorway[];
    expect(resolveSharedCart([{ variantId: 1, qty: 1 }, { variantId: 2, qty: 1 }, { variantId: 3, qty: 1 }], items).map((r) => r.status)).toEqual(['available', 'sold-out', 'missing']);
  });
});

describe('checkLines', () => {
  const items = (price: number, available: boolean) => [{ id: '1', name: 'Dress', brand: 'B', color: 'Red', images: [], handle: 'd', variants: [{ id: 1, label: 'S', size: null, available, price, compareAt: null }] }] as unknown as Colorway[];
  it('uses today’s price and remembers the old one', () => {
    expect(checkLines([line(1, 2)], { complete: true, items: items(7, true) })[0]).toMatchObject({ line: { price: 7, qty: 2 }, soldOut: false, oldPrice: 10 });
  });
  it('flags sold-out and delisted items', () => {
    expect(checkLines([line(1)], { complete: true, items: items(10, false) })[0]).toMatchObject({ soldOut: true, oldPrice: null });
    expect(checkLines([line(9)], { complete: true, items: [] })[0]!.soldOut).toBe(true);
  });
  it('does not call an item sold out when the list is incomplete or not loaded', () => {
    expect(checkLines([line(9)], { complete: false, items: [] })[0]!.soldOut).toBe(false);
    expect(checkLines([line(9)], null)[0]!.soldOut).toBe(false);
  });
});

describe('storage', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('falls back when data is corrupt', () => {
    for (const bad of ['{oops', '[]', '{"a.com":[{"qty":1}]}', 'null']) {
      vi.stubGlobal('localStorage', { getItem: () => bad });
      expect(readJson('k', {}, isCarts)).toEqual({});
    }
  });
  it('keeps working when storage is switched off', () => {
    const no = () => { throw new Error('denied'); };
    vi.stubGlobal('localStorage', { getItem: no, setItem: no });
    expect(readJson('k', {}, isCarts)).toEqual({});
    expect(() => writeJson('k', 1)).not.toThrow();
  });
});
