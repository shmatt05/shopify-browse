import { describe, expect, it } from 'vitest';
import { STORE_260, groupStyles, normalizeProducts } from './normalize';
import type { RawProduct } from './types';

let nextId = 1;
/** Builds a raw product in the shape 260 publishes. */
function raw(title: string, over: Partial<RawProduct> & { sizes?: string[] } = {}): RawProduct {
  const id = nextId++;
  const { sizes = ['S', 'M'], ...rest } = over;
  const color = title.split('|').at(-1)!.trim();
  return {
    id, title, handle: `p-${id}`, vendor: 'Montce', product_type: 'Tops', tags: [],
    published_at: '2026-12-18T10:00:00-05:00',
    options: [{ name: 'Color', values: [color] }, { name: 'Size', values: sizes }],
    variants: sizes.map((s, i) => ({
      id: id * 100 + i, option1: color, option2: s, available: true, price: '40.00', compare_at_price: '100.00',
    })),
    images: [{ src: `https://cdn/${id}.jpg` }],
    ...rest,
  };
}
const one = (r: RawProduct, domain = STORE_260) => normalizeProducts([r], domain).items[0]!;

describe('reading 260 titles', () => {
  it('splits department, name and color', () => {
    const p = one(raw('Womens | Astor Flat | Whiskey', { vendor: 'Yosi Samra', product_type: 'Flats' }));
    expect(p).toMatchObject({ department: 'Women', name: 'Astor Flat', color: 'Whiskey', category: 'Shoes', discount: 60 });
  });
  it('handles titles with no department', () => {
    const p = one(raw('Rae Top - 100% Sand-Washed Silk | Vintage Creme'));
    expect(p).toMatchObject({ department: null, name: 'Rae Top - 100% Sand-Washed Silk', color: 'Vintage Creme' });
  });
  it('drops style codes from names', () => {
    expect(one(raw('Women | Hoodie Alaya 8525038 | Light Pink')).name).toBe('Hoodie Alaya');
  });
  it('reads the department from tags when the title has none', () => {
    expect(one(raw('Cozy Hat | Red', { tags: ['Men', 'Hats'] })).department).toBe('Men');
  });
  it('treats girls and boys as kids', () => {
    expect(one(raw('Girls | Party Dress | Red')).department).toBe('Kids');
  });
});

describe('what counts as a shop item on 260', () => {
  it('keeps passes apart and drops price tags and shipping insurance', () => {
    const { items, passes } = normalizeProducts([
      raw('[IC] MCM Line Pass, Broadway', { product_type: 'Event' }),
      raw('Rag & Bone - Sandals', { vendor: '260 Sample Sale', images: [] }),
      raw('ShipInsure Package Protection', { product_type: 'Package Protection' }),
      raw('Women | Broome Dress | Mist'),
    ], STORE_260);
    expect(items.map((i) => i.name)).toEqual(['Broome Dress']);
    expect(passes.map((p) => p.name)).toEqual(['MCM']);
  });
  it('keeps a brand uploaded before its photos', () => {
    expect(normalizeProducts([raw('Early Coat', { vendor: 'Rudsak', images: [] })], STORE_260).items).toHaveLength(1);
  });
  it('keeps everything on other stores, even without photos', () => {
    expect(normalizeProducts([raw('Plain Mug', { images: [] })], 'mugs.myshopify.com').items).toHaveLength(1);
  });
});

describe('prices', () => {
  it('ignores a compare-at price below the real price', () => {
    const r = raw('Women | Coat | Red');
    r.variants!.forEach((v) => { v.compare_at_price = '10.00'; });
    expect(one(r)).toMatchObject({ compareAt: null, discount: 0 });
  });
  it('shows the lowest price somebody can still buy', () => {
    const r = raw('Women | Coat | Red');
    Object.assign(r.variants![0]!, { price: '5.00', available: false });
    expect(one(r).price).toBe(40);
  });
  it('survives missing or broken fields', () => {
    const { items } = normalizeProducts([{ id: 9, title: 'Odd', handle: 'odd', variants: [{ id: 1, price: 'free' }] }], 'x.com');
    expect(items[0]).toMatchObject({ price: 0, inStock: false, images: [] });
  });
});

describe('grouping colors into styles', () => {
  it('puts colors of one style on one card', () => {
    const { items } = normalizeProducts([raw('Women | Petal Top | Red'), raw('Women | Petal Top | Blue')], STORE_260);
    const styles = groupStyles(items);
    expect(styles).toHaveLength(1);
    expect(styles[0]!.colorways.map((c) => c.color)).toEqual(['Red', 'Blue']);
  });
  it('never joins two brands or two departments', () => {
    const { items } = normalizeProducts([
      raw('Women | Classic Tee | Red'), raw('Women | Classic Tee | Red', { vendor: 'Forever 21' }), raw('Men | Classic Tee | Red'),
    ], STORE_260);
    expect(groupStyles(items)).toHaveLength(3);
  });
  it('splits a multi-color product into colors with their own photos', () => {
    const r = raw('Runner', { sizes: [] });
    r.options = [{ name: 'Colour', values: ['Red', 'Blue'] }, { name: 'Size', values: ['8'] }];
    r.variants = [
      { id: 1, option1: 'Red', option2: '8', price: '10', available: true },
      { id: 2, option1: 'Blue', option2: '8', price: '10', available: false },
    ];
    r.images = [{ src: 'red.jpg', variant_ids: [1] }, { src: 'blue.jpg', variant_ids: [2] }];
    const { items } = normalizeProducts([r], 'shoes.com');
    expect(items.map((i) => [i.color, i.images[0], i.inStock])).toEqual([['Red', 'red.jpg', true], ['Blue', 'blue.jpg', false]]);
    expect(groupStyles(items)).toHaveLength(1);
  });
  it('does not join same-named products on other stores', () => {
    const { items } = normalizeProducts([raw('Gift Card'), raw('Gift Card')], 'x.com');
    expect(groupStyles(items)).toHaveLength(2);
  });
});
