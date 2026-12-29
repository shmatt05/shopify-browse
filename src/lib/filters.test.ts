import { describe, expect, it } from 'vitest';
import { EMPTY_FILTERS, browse, facetCounts, filterItems, filtersToParams, paramsToFilters, type Filters } from './filters';
import { parseSize } from './taxonomy';
import type { Colorway } from './types';

let n = 1;
type V = [size: string | null, available: boolean, price?: number];
function item(over: Partial<Colorway> & { v?: V[] } = {}): Colorway {
  const id = n++;
  const { v = [['M', true]], ...rest } = over;
  const category = rest.category ?? 'Tops';
  return {
    id: String(id), productId: id, handle: `h${id}`, styleKey: `s${id}`, name: `Item ${id}`, brand: 'Montce', color: 'Red', families: ['Red'],
    department: 'Women', category, type: 'Tops', price: v[0]![2] ?? 40, compareAt: 100, discount: 60, inStock: v.some((x) => x[1]),
    images: [], addedAt: '2026-12-18', ...rest,
    variants: v.map(([s, available, price = 40], i) => ({ id: id * 10 + i, label: s ?? '', size: parseSize(s, category, 'Women'), available, price, compareAt: 100 })),
  };
}
const f = (over: Partial<Filters>): Filters => ({ ...EMPTY_FILTERS, ...over });
const ctx = { mySizes: [] as string[], isUpcoming: (b: string) => b === 'RUDSAK' };
const ids = (xs: Colorway[]) => xs.map((x) => x.id);

describe('filterItems', () => {
  it('needs size, stock and price to match on one variant', () => {
    const soldOutM = item({ v: [['M', false], ['L', true]] });
    const pricyM = item({ v: [['M', true, 90], ['L', true, 10]] });
    const good = item({ v: [['M', true, 20]] });
    expect(ids(filterItems([soldOutM, pricyM, good], f({ sizes: ['c:M'], max: 50 }), ctx))).toEqual([good.id]);
  });
  it('hides sold-out items unless asked', () => {
    const gone = item({ v: [['M', false]] });
    expect(filterItems([gone], f({}), ctx)).toHaveLength(0);
    expect(filterItems([gone], f({ inStock: false }), ctx)).toHaveLength(1);
  });
  it('matches a shoe 8 only against shoes', () => {
    const shoe = item({ category: 'Shoes', v: [['8', true]] });
    const dress = item({ category: 'Dresses & jumpsuits', v: [['8', true]] });
    expect(ids(filterItems([shoe, dress], f({ sizes: ['s:8'] }), ctx))).toEqual([shoe.id]);
  });
  it('searches from the start of words, so "men" does not find women', () => {
    const w = item({ department: 'Women' }); const m = item({ department: 'Men' });
    expect(ids(filterItems([w, m], f({ q: 'men' }), ctx))).toEqual([m.id]);
    expect(filterItems([item({ name: 'Broome Dress', color: 'Mist' })], f({ q: 'mist broo' }), ctx)).toHaveLength(1);
  });
  it('filters by whether the sale has opened', () => {
    const soon = item({ brand: 'RUDSAK' }); const open = item();
    expect(ids(filterItems([soon, open], f({ status: 'soon' }), ctx))).toEqual([soon.id]);
    expect(ids(filterItems([soon, open], f({ status: 'open' }), ctx))).toEqual([open.id]);
  });
});

describe('my sizes', () => {
  const mine = { ...ctx, mySizes: ['c:M'] };
  it('keeps my size, one-size and unsized items, and hides the rest', () => {
    const list = [item({ v: [['M/L', true]] }), item({ v: [['OS', true]] }), item({ v: [[null, true]] }), item({ v: [['S', true]] }), item({ category: 'Shoes', v: [['8', true]] })];
    expect(ids(filterItems(list, f({ mySizes: true }), mine))).toEqual(ids(list.slice(0, 3)));
  });
  it('does nothing until sizes are picked', () => {
    expect(filterItems([item({ v: [['S', true]] })], f({ mySizes: true }), ctx)).toHaveLength(1);
  });
});

describe('browse', () => {
  it('shows only the matching colors of a style, with one of them in front', () => {
    const red = item({ styleKey: 'x' }); const blue = item({ styleKey: 'x', color: 'Navy', families: ['Blue'] });
    const [style] = browse([red, blue], f({ colors: ['Blue'] }), ctx);
    expect(style!.lead.id).toBe(blue.id);
    expect(style!.colorways).toHaveLength(1);
  });
  it('mixes brands and puts unopened sales last', () => {
    const list = [item({ brand: 'RUDSAK' }), item({ brand: 'A' }), item({ brand: 'A' }), item({ brand: 'B' })];
    expect(browse(list, f({}), ctx).map((s) => s.lead.brand)).toEqual(['A', 'B', 'A', 'RUDSAK']);
  });
  it('sorts by price', () => {
    expect(browse([item({ v: [['M', true, 30]] }), item({ v: [['M', true, 10]] })], f({ sort: 'price-asc' }), ctx).map((s) => s.lead.price)).toEqual([10, 30]);
  });
});

describe('facetCounts', () => {
  it('counts styles, ignores its own group, and respects the others', () => {
    const list = [item({ brand: 'A', styleKey: 'x' }), item({ brand: 'A', styleKey: 'x' }), item({ brand: 'B', families: ['Blue'] })];
    const facets = facetCounts(list, f({ brands: ['A'] }), ctx);
    expect(facets.brands).toEqual([{ value: 'A', count: 1 }, { value: 'B', count: 1 }]);
    expect(facets.colors).toEqual([{ value: 'Red', count: 1 }]);
  });
  it('keeps a selected option visible at zero so it can be cleared', () => {
    expect(facetCounts([item()], f({ brands: ['Gone'] }), ctx).brands).toContainEqual({ value: 'Gone', count: 0 });
  });
  it('counts only sizes that are in stock', () => {
    expect(facetCounts([item({ v: [['M', true], ['L', false]] })], f({}), ctx).sizes).toEqual([{ value: 'c:M', count: 1 }]);
  });
});

describe('URL state', () => {
  it('round-trips everything', () => {
    const full = f({
      q: 'wool coat', brands: ['belle & bloom', 'A+B'], departments: ['Women'], categories: ['Swim'], types: ['Coats'], sizes: ['c:M', 's:8.5'],
      colors: ['Black'], min: 10, max: 99.5, minDiscount: 50, inStock: false, mySizes: true, status: 'open', sort: 'price-asc',
    });
    expect(paramsToFilters(new URLSearchParams(filtersToParams(full).toString()))).toEqual(full);
  });
  it('gives defaults for an empty or nonsense URL', () => {
    expect(paramsToFilters(new URLSearchParams('min=abc&max=-4&sort=zzz&sale=x&brand='))).toEqual(EMPTY_FILTERS);
    expect(filtersToParams(EMPTY_FILTERS).toString()).toBe('');
  });
});
