import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProduct, colorToHex, buildFacets, filterProducts, sortProducts, findVariant, buildCheckoutUrl } from '../public/nununu/core.mjs';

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

const P = [
  { title: 'Tank A Dress', rawTitle: 'Kid | Tank A Dress | Black', category: 'A Dresses', ageGroup: 'Kid',
    colors: ['Black'], sizes: ['2-3 Years'], price: 8.99, inStock: true,
    variants: [{ color: 'Black', size: '2-3 Years', available: true }] },
  { title: 'Zip Hoodie', rawTitle: 'Kid | Zip Hoodie | Olive', category: 'Hoodies', ageGroup: 'Kid',
    colors: ['Olive'], sizes: ['4-5 Years'], price: 19.99, inStock: false,
    variants: [{ color: 'Olive', size: '4-5 Years', available: false }] },
];
const emptyFilters = () => ({ inStock: false, categories: new Set(), colors: new Set(), sizes: new Set(),
  ages: new Set(), priceMin: 0, priceMax: 100, search: '' });

test('filterProducts: no filters returns all', () => {
  assert.equal(filterProducts(P, emptyFilters()).length, 2);
});
test('filterProducts: inStock hides sold-out products', () => {
  const f = emptyFilters(); f.inStock = true;
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Tank A Dress']);
});
test('filterProducts: category is OR within group', () => {
  const f = emptyFilters(); f.categories = new Set(['Hoodies']);
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Zip Hoodie']);
});
test('filterProducts: groups AND together', () => {
  const f = emptyFilters(); f.categories = new Set(['Hoodies']); f.colors = new Set(['Black']);
  assert.equal(filterProducts(P, f).length, 0);
});
test('filterProducts: search matches title text', () => {
  const f = emptyFilters(); f.search = 'zip';
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Zip Hoodie']);
});
test('filterProducts: price range bounds', () => {
  const f = emptyFilters(); f.priceMin = 10;
  assert.deepEqual(filterProducts(P, f).map((p) => p.title), ['Zip Hoodie']);
});
test('filterProducts: size+inStock requires an available matching variant', () => {
  const f = emptyFilters(); f.inStock = true; f.sizes = new Set(['4-5 Years']);
  assert.equal(filterProducts(P, f).length, 0); // Zip Hoodie has the size but it is sold out
});

test('filterProducts: size+inStock excludes product whose requested size is only on a sold-out variant', () => {
  const prod = [{
    title: 'Mixed Tee', rawTitle: 'Kid | Mixed Tee | Black', category: 'Tops', ageGroup: 'Kid',
    colors: ['Black'], sizes: ['2-3 Years', '4-5 Years'], price: 9.99, inStock: true,
    variants: [
      { color: 'Black', size: '2-3 Years', available: true },   // in stock, but NOT the requested size
      { color: 'Black', size: '4-5 Years', available: false },  // requested size, but sold out
    ],
  }];
  const f = emptyFilters(); f.inStock = true; f.sizes = new Set(['4-5 Years']);
  assert.equal(filterProducts(prod, f).length, 0); // excluded: 4-5 Years only on a sold-out variant
  const f2 = emptyFilters(); f2.inStock = false; f2.sizes = new Set(['4-5 Years']);
  assert.equal(filterProducts(prod, f2).length, 1); // included when not requiring stock
});

const S = [
  { title: 'A', price: 20, discountPct: 10, createdAt: '2021-01-01' },
  { title: 'B', price: 5, discountPct: 80, createdAt: '2024-06-01' },
  { title: 'C', price: 12, discountPct: 50, createdAt: '2023-01-01' },
];

test('sortProducts does not mutate input', () => {
  const copy = [...S];
  sortProducts(S, 'price-asc');
  assert.deepEqual(S.map((p) => p.title), copy.map((p) => p.title));
});
test('sortProducts price-asc / price-desc', () => {
  assert.deepEqual(sortProducts(S, 'price-asc').map((p) => p.title), ['B', 'C', 'A']);
  assert.deepEqual(sortProducts(S, 'price-desc').map((p) => p.title), ['A', 'C', 'B']);
});
test('sortProducts newest by createdAt desc', () => {
  assert.deepEqual(sortProducts(S, 'newest').map((p) => p.title), ['B', 'C', 'A']);
});
test('sortProducts discount desc', () => {
  assert.deepEqual(sortProducts(S, 'discount').map((p) => p.title), ['B', 'C', 'A']);
});

test('normalizeProduct keeps the Shopify variant id', () => {
  const p = normalizeProduct({
    id: 1, handle: 'h', title: 'Kid | Thing | Black', product_type: 'T',
    options: [{ name: 'Color', values: ['Black'] }, { name: 'Size', values: ['2'] }],
    variants: [{ id: 99001, option1: 'Black', option2: '2', price: '5', available: true }],
    images: [],
  }, 'd');
  assert.equal(p.variants[0].id, 99001);
});

test('findVariant matches by color + size, null when absent', () => {
  const prod = { variants: [
    { id: 1, color: 'Black', size: '2', available: true },
    { id: 2, color: 'Black', size: '3', available: false },
    { id: 3, color: 'Red', size: '2', available: true },
  ] };
  assert.equal(findVariant(prod, 'Black', '2').id, 1);
  assert.equal(findVariant(prod, 'Red', '2').id, 3);
  assert.equal(findVariant(prod, 'Black', '99'), null);
});

test('findVariant ignores color when none is given (single/no-color products)', () => {
  const prod = { variants: [{ id: 7, color: null, size: 'OS', available: true }] };
  assert.equal(findVariant(prod, null, 'OS').id, 7);
});

test('buildCheckoutUrl builds a Shopify cart permalink', () => {
  assert.equal(
    buildCheckoutUrl([111, 222], '260-sample-sale.myshopify.com'),
    'https://260-sample-sale.myshopify.com/cart/111:1,222:1');
  assert.equal(buildCheckoutUrl([], 'x'), '');
  assert.equal(buildCheckoutUrl(null, 'x'), '');
});

test('buildFacets size/color counts are availability-aware when inStock is set', () => {
  const products = [{
    category: 'Boots', ageGroup: 'Kid', price: 5,
    colors: ['Black'], sizes: ['35-36', '37-38'],
    variants: [
      { color: 'Black', size: '35-36', available: false },
      { color: 'Black', size: '37-38', available: true },
    ],
  }];
  // default (offered): 35-36 is counted
  assert.equal(buildFacets(products).sizes.find((s) => s.value === '35-36').count, 1);
  // inStock-aware: 35-36 has no available variant -> not counted
  const f = buildFacets(products, { inStock: true });
  assert.equal((f.sizes.find((s) => s.value === '35-36') || { count: 0 }).count, 0);
  assert.equal(f.sizes.find((s) => s.value === '37-38').count, 1);
  assert.equal(f.colors.find((c) => c.value === 'Black').count, 1);
});
