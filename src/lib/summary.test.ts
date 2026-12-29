import { describe, expect, it } from 'vitest';
import { findDrops, findSimilar, summarizeBrands, summarizeCategories } from './summary';
import type { Colorway } from './types';

let n = 0;
const make = (over: Partial<Colorway> = {}): Colorway => ({
  id: String(++n), productId: n, handle: '', styleKey: `s${n}`, name: 'Top', brand: 'A', color: 'Red', families: ['Red'], department: 'Women', category: 'Tops', type: '',
  variants: [], price: 20, compareAt: 40, discount: 50, inStock: true, images: [`${n}.jpg`], addedAt: '2026-12-18T10:00:00-05:00', ...over,
});
const never = () => false;

describe('summaries', () => {
  it('counts styles, not colors, and leaves out sold-out brands', () => {
    const got = summarizeBrands([make({ styleKey: 'x', price: 12 }), make({ styleKey: 'x' }), make({ brand: 'Gone', inStock: false })]);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ brand: 'A', styles: 1, from: 12, typicalDiscount: 50, addedOn: '2026-12-18' });
  });
  it('prefers a photo from a sale that is open', () => {
    const got = summarizeCategories([make({ brand: 'Soon', images: ['soon.jpg'] }), make({ images: ['open.jpg'] })], 'Women', (b) => b === 'Soon');
    expect(got).toEqual([{ category: 'Tops', styles: 2, photo: 'open.jpg' }]);
  });
  it('groups arrivals by day and brand, newest first', () => {
    const got = findDrops([make(), make({ addedAt: '2026-12-20T01:00:00Z' }), make({ brand: 'B|C' })]);
    expect(got.map((d) => [d.date, d.brand])).toEqual([['2026-12-20', 'A'], ['2026-12-18', 'A'], ['2026-12-18', 'B|C']]);
  });
  it('suggests the same kind of thing, nearest first, from more than one brand', () => {
    const it0 = make({ price: 50 });
    const list = [it0, ...Array.from({ length: 6 }, () => make({ price: 50 })), make({ brand: 'B', price: 90 }), make({ category: 'Shoes' }), make({ department: 'Men' }), make({ inStock: false })];
    const got = findSimilar(it0, list, 4, never);
    expect(got.map((c) => c.brand)).toEqual(['A', 'A', 'B']);
    expect(got).not.toContain(it0);
  });
});
