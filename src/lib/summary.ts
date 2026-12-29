import { CATEGORY_ORDER } from './taxonomy';
import type { Colorway, Department } from './types';

export interface BrandSummary { brand: string; styles: number; from: number; typicalDiscount: number; addedOn: string; photos: string[] }

function groupBy(items: Colorway[], keyOf: (c: Colorway) => string): Map<string, Colorway[]> {
  const groups = new Map<string, Colorway[]>();
  for (const c of items) {
    const key = keyOf(c);
    const group = groups.get(key);
    if (group) group.push(c); else groups.set(key, [c]);
  }
  return groups;
}
const median = (ns: number[]) => [...ns].sort((a, b) => a - b)[Math.floor(ns.length / 2)] ?? 0;
/** Picks photos of different kinds of things, so a tile shows a brand's range. */
function variedPhotos(items: Colorway[], count: number): string[] {
  const seen = new Set<string>();
  const first = items.filter((c) => c.images[0] && !seen.has(c.category) && seen.add(c.category));
  return [...new Set([...first, ...items].map((c) => c.images[0]).filter((s): s is string => Boolean(s)))].slice(0, count);
}

/** Sums up each brand with something in stock, biggest first. */
export function summarizeBrands(items: Colorway[]): BrandSummary[] {
  const byBrand = groupBy(items.filter((c) => c.inStock), (c) => c.brand);
  return [...byBrand].map(([brand, list]) => ({
    brand,
    styles: new Set(list.map((c) => c.styleKey)).size,
    from: Math.min(...list.map((c) => c.price)),
    typicalDiscount: median(list.map((c) => c.discount)),
    addedOn: list.reduce((latest, c) => (c.addedAt > latest ? c.addedAt : latest), '').slice(0, 10),
    photos: variedPhotos(list, 3),
  })).sort((a, b) => b.styles - a.styles);
}

export interface CategorySummary { category: string; styles: number; photo: string | null }
/** Categories in one department, with a photo of something open to buy. */
export function summarizeCategories(items: Colorway[], department: Department, isUpcoming: (brand: string) => boolean): CategorySummary[] {
  const list = items.filter((c) => c.inStock && c.department === department);
  return CATEGORY_ORDER.flatMap((category) => {
    const inside = list.filter((c) => c.category === category);
    const cover = inside.find((c) => c.images[0] && !isUpcoming(c.brand)) ?? inside[0];
    return inside.length ? [{ category, styles: new Set(inside.map((c) => c.styleKey)).size, photo: cover?.images[0] ?? null }] : [];
  });
}

/** Finds alternatives: same kind of thing, closest in color and price, no more than half from one brand. */
export function findSimilar(item: Colorway, items: Colorway[], count: number, isUpcoming: (brand: string) => boolean): Colorway[] {
  const score = (c: Colorway) =>
    (c.families.some((f) => item.families.includes(f)) ? 0 : 1) + Math.abs(Math.log((c.price + 5) / (item.price + 5))) + (isUpcoming(c.brand) ? 0.7 : 0);
  const ranked = items
    .filter((c) => c.inStock && c.styleKey !== item.styleKey && c.category === item.category && c.department === item.department && c.images[0])
    .map((c) => ({ c, s: score(c) })).sort((a, b) => a.s - b.s);
  const styles = new Set<string>();
  const perBrand = new Map<string, number>();
  const picked: Colorway[] = [];
  for (const { c } of ranked) {
    const used = perBrand.get(c.brand) ?? 0;
    if (styles.has(c.styleKey) || used >= Math.ceil(count / 2)) continue;
    styles.add(c.styleKey);
    perBrand.set(c.brand, used + 1);
    if (picked.push(c) === count) break;
  }
  return picked;
}

export interface Drop { date: string; brand: string; items: Colorway[] }
/** Groups arrivals by day and brand, newest first. */
export function findDrops(items: Colorway[]): Drop[] {
  const groups = groupBy(items.filter((c) => c.inStock && c.addedAt), (c) => `${c.addedAt.slice(0, 10)}|${c.brand}`);
  return [...groups].map(([key, list]) => ({ date: key.slice(0, 10), brand: key.slice(11), items: list }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.items.length - a.items.length);
}
