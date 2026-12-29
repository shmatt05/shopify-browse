import { groupStyles } from './normalize';
import { COLOR_ORDER, CATEGORY_ORDER, sizeKeyInfo } from './taxonomy';
import type { Colorway, Style, Variant } from './types';

export type SortKey = 'mix' | 'newest' | 'price-asc' | 'price-desc' | 'discount' | 'name';
export type ListGroup = 'brands' | 'departments' | 'categories' | 'types' | 'sizes' | 'colors';

export interface Filters extends Record<ListGroup, string[]> {
  q: string;
  min: number | null;
  max: number | null;
  minDiscount: number | null;
  inStock: boolean;
  mySizes: boolean;
  status: 'open' | 'soon' | null;
  sort: SortKey;
}

export const EMPTY_FILTERS: Filters = {
  q: '', brands: [], departments: [], categories: [], types: [], sizes: [], colors: [],
  min: null, max: null, minDiscount: null, inStock: true, mySizes: false, status: null, sort: 'mix',
};

export interface FilterContext {
  mySizes: string[];
  /** Brands whose online sale has not opened yet. */
  isUpcoming: (brand: string) => boolean;
}

const haystacks = new WeakMap<Colorway, string>();
function haystack(c: Colorway): string {
  let text = haystacks.get(c);
  if (!text) {
    text = ` ${[c.brand, c.name, c.color, c.type, c.category, c.department].join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
    haystacks.set(c, text);
  }
  return text;
}

const LIST_VALUES: Record<Exclude<ListGroup, 'sizes'>, (c: Colorway) => string[]> = {
  brands: (c) => [c.brand],
  departments: (c) => (c.department ? [c.department] : []),
  categories: (c) => [c.category],
  types: (c) => (c.type ? [c.type] : []),
  colors: (c) => c.families,
};

/** Variants that satisfy stock, size, price and markdown all at once. */
function matchingVariants(c: Colorway, f: Filters, ctx: FilterContext, skip?: ListGroup): Variant[] {
  const picked = skip === 'sizes' ? [] : f.sizes;
  return c.variants.filter((v) => {
    if (f.inStock && !v.available) return false;
    if (picked.length && !v.size?.keys.some((k) => picked.includes(k))) return false;
    if (f.mySizes && ctx.mySizes.length && v.size && !v.size.oneSize && !v.size.keys.some((k) => ctx.mySizes.includes(k))) return false;
    if (f.min !== null && v.price < f.min) return false;
    if (f.max !== null && v.price > f.max) return false;
    if (f.minDiscount !== null && (v.compareAt ? 1 - v.price / v.compareAt : 0) * 100 < f.minDiscount) return false;
    return true;
  });
}

function matchesItem(c: Colorway, f: Filters, ctx: FilterContext, tokens: string[], skip?: ListGroup): boolean {
  if (f.status && (f.status === 'soon') !== ctx.isUpcoming(c.brand)) return false;
  for (const group of Object.keys(LIST_VALUES) as (keyof typeof LIST_VALUES)[]) {
    if (group !== skip && f[group].length && !LIST_VALUES[group](c).some((v) => f[group].includes(v))) return false;
  }
  return tokens.every((t) => haystack(c).includes(` ${t}`));
}

const tokensOf = (q: string) => q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Colors that match every filter. A card then only shows the colors asked for. */
export function filterItems(items: Colorway[], f: Filters, ctx: FilterContext): Colorway[] {
  const tokens = tokensOf(f.q);
  return items.filter((c) => matchesItem(c, f, ctx, tokens) && matchingVariants(c, f, ctx).length > 0);
}

const byDate = (a: Style, b: Style) => (b.lead.addedAt > a.lead.addedAt ? 1 : b.lead.addedAt < a.lead.addedAt ? -1 : 0);

/** Alternates between brands so one huge sale can't bury the rest. Open sales come first. */
function mixBrands(styles: Style[], ctx: FilterContext): Style[] {
  const queues = new Map<string, Style[]>();
  for (const s of [...styles].sort(byDate)) queues.set(s.lead.brand, [...(queues.get(s.lead.brand) ?? []), s]);
  const deal = (qs: Style[][]) => {
    const out: Style[] = [];
    for (let i = 0, more = true; more; i++) {
      more = false;
      for (const q of qs) if (q[i]) { out.push(q[i]!); more = true; }
    }
    return out;
  };
  const all = [...queues.values()];
  return [...deal(all.filter((q) => !ctx.isUpcoming(q[0]!.lead.brand))), ...deal(all.filter((q) => ctx.isUpcoming(q[0]!.lead.brand)))];
}

/** Sorts cards without changing the input. */
export function sortStyles(styles: Style[], key: SortKey, ctx: FilterContext): Style[] {
  const low = (s: Style) => Math.min(...s.colorways.map((c) => c.price));
  const high = (s: Style) => Math.max(...s.colorways.map((c) => c.discount));
  switch (key) {
    case 'newest': return [...styles].sort(byDate);
    case 'price-asc': return [...styles].sort((a, b) => low(a) - low(b));
    case 'price-desc': return [...styles].sort((a, b) => low(b) - low(a));
    case 'discount': return [...styles].sort((a, b) => high(b) - high(a));
    case 'name': return [...styles].sort((a, b) => a.lead.name.localeCompare(b.lead.name));
    default: return mixBrands(styles, ctx);
  }
}

/** Filters, groups colors into cards, and sorts. */
export function browse(items: Colorway[], f: Filters, ctx: FilterContext): Style[] {
  return sortStyles(groupStyles(filterItems(items, f, ctx)), f.sort, ctx);
}

export interface FacetOption { value: string; count: number }
export type Facets = Record<ListGroup, FacetOption[]>;

/** Counts cards per option. Each group ignores its own selection, so you can widen it. */
export function facetCounts(items: Colorway[], f: Filters, ctx: FilterContext): Facets {
  const tokens = tokensOf(f.q);
  const count = (group: ListGroup): FacetOption[] => {
    const seen = new Map<string, Set<string>>(f[group].map((v) => [v, new Set()]));
    for (const c of items) {
      if (!matchesItem(c, f, ctx, tokens, group)) continue;
      const variants = matchingVariants(c, f, ctx, group);
      if (!variants.length) continue;
      const values = group === 'sizes' ? variants.flatMap((v) => v.size?.keys ?? []) : LIST_VALUES[group](c);
      for (const v of new Set(values)) (seen.get(v) ?? seen.set(v, new Set()).get(v)!).add(c.styleKey);
    }
    return [...seen].map(([value, keys]) => ({ value, count: keys.size }));
  };
  const fixed = (order: string[]) => (a: FacetOption, b: FacetOption) => order.indexOf(a.value) - order.indexOf(b.value);
  const popular = (a: FacetOption, b: FacetOption) => b.count - a.count || a.value.localeCompare(b.value);
  return {
    brands: count('brands').sort(popular),
    departments: count('departments').sort(fixed(['Women', 'Men', 'Kids', 'Unisex'])),
    categories: count('categories').sort(fixed(CATEGORY_ORDER)),
    types: count('types').sort(popular),
    sizes: count('sizes').sort((a, b) => sizeKeyInfo(a.value).order - sizeKeyInfo(b.value).order),
    colors: count('colors').sort(fixed(COLOR_ORDER)),
  };
}

const LIST_PARAMS: Record<ListGroup, string> = {
  brands: 'brand', departments: 'dept', categories: 'cat', types: 'type', sizes: 'size', colors: 'color',
};
const SORTS: SortKey[] = ['mix', 'newest', 'price-asc', 'price-desc', 'discount', 'name'];

/** Writes filters as URL parameters, leaving out anything at its default. */
export function filtersToParams(f: Partial<Filters>): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  for (const [group, name] of Object.entries(LIST_PARAMS) as [ListGroup, string][]) f[group]?.forEach((v) => p.append(name, v));
  if (f.min != null) p.set('min', String(f.min));
  if (f.max != null) p.set('max', String(f.max));
  if (f.minDiscount != null) p.set('off', String(f.minDiscount));
  if (f.inStock === false) p.set('stock', 'all');
  if (f.mySizes) p.set('mine', '1');
  if (f.status) p.set('sale', f.status);
  if (f.sort && f.sort !== 'mix') p.set('sort', f.sort);
  return p;
}

/** Reads filters back from a URL, ignoring anything that makes no sense. */
export function paramsToFilters(p: URLSearchParams): Filters {
  const number = (name: string) => {
    const n = parseFloat(p.get(name) ?? '');
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const list = (name: string) => [...new Set(p.getAll(name).filter(Boolean))];
  const sort = p.get('sort') as SortKey;
  const status = p.get('sale');
  return {
    q: p.get('q') ?? '',
    brands: list('brand'), departments: list('dept'), categories: list('cat'), types: list('type'), sizes: list('size'), colors: list('color'),
    min: number('min'), max: number('max'), minDiscount: number('off'),
    inStock: p.get('stock') !== 'all',
    mySizes: p.get('mine') === '1',
    status: status === 'open' || status === 'soon' ? status : null,
    sort: SORTS.includes(sort) ? sort : 'mix',
  };
}
