import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProduct, colorToHex, buildFacets } from '../public/nununu/core.mjs';

const RAW = {
  id: 123, handle: 'kid-tank-a-dress-vintage-grey',
  title: 'Kid | Tank A Dress | Vintage Grey',
  vendor: 'NUNUNU', product_type: 'A Dresses', created_at: '2023-04-01T00:00:00-04:00',
  options: [{ name: 'Color', values: ['Vintage Grey'] }, { name: 'Size', values: ['2-3 Years', '4-5 Years'] }],
  variants: [
    { option1: 'Vintage Grey', option2: '2-3 Years', price: '8.99', compare_at_price: '29.00', available: true },
    { option1: 'Vintage Grey', option2: '4-5 Years', price: '8.99', compare_at_price: '29.00', available: false },
  ],
  images: [{ src: 'https://cdn/a.jpg' }, { src: 'https://cdn/b.jpg' }],
};

test('normalizeProduct extracts a clean view model', () => {
  const p = normalizeProduct(RAW, '260-sample-sale.myshopify.com');
  assert.equal(p.id, 123);
  assert.equal(p.title, 'Tank A Dress');        // middle segment, color stripped
  assert.equal(p.ageGroup, 'Kid');
  assert.equal(p.category, 'A Dresses');
  assert.deepEqual(p.colors, ['Vintage Grey']);
  assert.deepEqual(p.sizes, ['2-3 Years', '4-5 Years']);
  assert.equal(p.price, 8.99);
  assert.equal(p.compareAt, 29);
  assert.equal(p.discountPct, 69);              // round((1 - 8.99/29) * 100)
  assert.equal(p.inStock, true);                // first variant available
  assert.deepEqual(p.images, ['https://cdn/a.jpg', 'https://cdn/b.jpg']);
  assert.equal(p.productUrl, 'https://260-sample-sale.myshopify.com/products/kid-tank-a-dress-vintage-grey');
  assert.equal(p.variants[1].available, false);
  assert.equal(p.variants[1].size, '4-5 Years');
});

test('normalizeProduct handles a 2-segment title and no compare price', () => {
  const p = normalizeProduct({
    id: 9, handle: 'h', title: 'Newborn | Booties', vendor: 'NUNUNU', product_type: 'Boots', created_at: '2022-01-01',
    options: [{ name: 'Color', values: ['Black'] }, { name: 'Size', values: ['NB'] }],
    variants: [{ option1: 'Black', option2: 'NB', price: '5.00', compare_at_price: null, available: false }],
    images: [],
  }, 'd');
  assert.equal(p.title, 'Booties');
  assert.equal(p.ageGroup, 'Newborn');
  assert.equal(p.compareAt, null);
  assert.equal(p.discountPct, 0);
  assert.equal(p.inStock, false);
});

test('normalizeProduct: all-NaN prices yield price 0 and no false discount; src-less images dropped', () => {
  const p = normalizeProduct({
    id: 1, handle: 'x', title: 'Kid | Thing | Black', product_type: 'T',
    options: [{ name: 'Color', values: ['Black'] }, { name: 'Size', values: ['2'] }],
    variants: [{ option1: 'Black', option2: '2', price: 'TBD', compare_at_price: '50.00', available: false }],
    images: [{}, { src: 'https://cdn/ok.jpg' }],
  }, 'd');
  assert.equal(p.price, 0);
  assert.equal(p.compareAt, null);
  assert.equal(p.discountPct, 0);
  assert.deepEqual(p.images, ['https://cdn/ok.jpg']);
});

test('colorToHex maps known names and falls back by keyword', () => {
  assert.equal(colorToHex('Black'), '#111111');
  assert.equal(colorToHex('Heather Grey'), '#b8b3aa');
  assert.equal(colorToHex('Powder Pink'), '#f4c6d3');
  assert.equal(colorToHex('Black x Silver').toLowerCase(), '#111111'); // first token wins
  assert.equal(colorToHex('Some Unknown Olive Thing'), '#6b7a4f');     // keyword fallback
  assert.equal(colorToHex('Totally Unknown'), '#d8d2c6');              // default
});

const SAMPLE = [
  { category: 'Leggings', colors: ['Black'], sizes: ['2-3 Years', '4-5 Years'], ageGroup: 'Kid', price: 8.99 },
  { category: 'Leggings', colors: ['Powder Pink'], sizes: ['2-3 Years'], ageGroup: 'Kid', price: 12.99 },
  { category: 'Hoodies', colors: ['Black', 'Heather Grey'], sizes: ['0-3 Months'], ageGroup: 'Newborn', price: 3.99 },
];

test('buildFacets counts each facet and orders sizes by age', () => {
  const f = buildFacets(SAMPLE);
  assert.deepEqual(f.categories, [{ value: 'Hoodies', count: 1 }, { value: 'Leggings', count: 2 }]); // alpha
  assert.deepEqual(f.colors[0], { value: 'Black', count: 2 });   // count desc
  assert.deepEqual(f.ages, [{ value: 'Newborn', count: 1 }, { value: 'Kid', count: 2 }]); // by AGE_GROUP_ORDER (Newborn first)
  assert.deepEqual(f.sizes.map((s) => s.value), ['0-3 Months', '2-3 Years', '4-5 Years']); // age-ordered
  assert.equal(f.priceMin, 3.99);
  assert.equal(f.priceMax, 12.99);
});
