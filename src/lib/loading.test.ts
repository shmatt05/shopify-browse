import { describe, expect, it, vi } from 'vitest';
import { LoadError, PAGE_SIZE, loadCatalog, preferCatalog, type FetchPage } from './catalog';
import { parseStoreAddress } from './store';
import type { Catalog, RawProduct } from './types';

describe('parseStoreAddress', () => {
  it.each([
    ['some-store', 'some-store.myshopify.com'], [' Some-Store.myshopify.com ', 'some-store.myshopify.com'],
    ['https://some-store.myshopify.com/products.json?limit=1', 'some-store.myshopify.com'], ['https://kith.com/collections/x', 'kith.com'],
    ['www.nununuworld.com', 'www.nununuworld.com'], ['https://260samplesale.com/collections/montce', '260-sample-sale.myshopify.com'], ['https://admin.shopify.com/store/abc-1/products', 'abc-1.myshopify.com'],
  ])('%s', (input, want) => expect(parseStoreAddress(input)).toBe(want));
  it.each(['', 'javascript:alert(1)', 'localhost', 'http://localhost:3000', '127.0.0.1', 'http://10.0.0.1/', 'user@evil.com', 'two words', 'ftp://a.com', '[::1]', 'a..com'])(
    'rejects "%s"', (input) => expect(parseStoreAddress(input)).toBeNull());
});

const product = (id: number): RawProduct => ({ id, title: `P${id}`, handle: `p${id}`, images: [{ src: 'x' }], variants: [{ id, price: '1', available: true }] });
const pageOf = (page: number, size = PAGE_SIZE) => Array.from({ length: size }, (_, i) => product(page * 1000 + i));
const tick = () => new Promise((r) => setTimeout(r, 1));

describe('loadCatalog', () => {
  it('loads every page, never more than three at once', async () => {
    let active = 0; let peak = 0;
    const get: FetchPage = async (_, page) => { peak = Math.max(peak, ++active); await tick(); active--; return page <= 9 ? pageOf(page) : page === 10 ? pageOf(page, 7) : []; };
    const { catalog, reason } = await loadCatalog('x.com', { fetchPage: get });
    expect(catalog.items).toHaveLength(9 * PAGE_SIZE + 7);
    expect(catalog.complete).toBe(true);
    expect(reason).toBeUndefined();
    expect(peak).toBe(3);
  });
  it('stops asking as soon as the store refuses, and keeps what it has', async () => {
    const get = vi.fn<FetchPage>(async (_, page) => { await tick(); if (page >= 3) throw new LoadError('blocked'); return pageOf(page); });
    const { catalog, reason } = await loadCatalog('x.com', { fetchPage: get });
    expect(reason).toBe('blocked');
    expect(catalog).toMatchObject({ complete: false });
    expect(catalog.items).toHaveLength(2 * PAGE_SIZE);
    expect(get.mock.calls.length).toBeLessThanOrEqual(6);
  });
  it('retries a dropped connection once', async () => {
    const get = vi.fn<FetchPage>().mockRejectedValueOnce(new LoadError('unreachable')).mockResolvedValue([product(1)]);
    expect((await loadCatalog('x.com', { fetchPage: get, retryDelay: 0 })).catalog.items).toHaveLength(1);
    const dead = vi.fn<FetchPage>().mockRejectedValue(new LoadError('unreachable'));
    expect((await loadCatalog('x.com', { fetchPage: dead, retryDelay: 0 })).reason).toBe('unreachable');
    expect(dead).toHaveBeenCalledTimes(2);
  });
  it('counts a product once when the catalog shifts between pages', async () => {
    const get: FetchPage = async (_, page) => (page === 1 ? pageOf(1) : page === 2 ? [product(1000), product(1)] : []);
    expect((await loadCatalog('x.com', { fetchPage: get })).catalog.items).toHaveLength(PAGE_SIZE + 1);
  });
  it('stops when asked', async () => {
    const stop = new AbortController();
    const get: FetchPage = async (_, page) => { if (page === 2) stop.abort(); return pageOf(page); };
    expect((await loadCatalog('x.com', { fetchPage: get, signal: stop.signal })).reason).toBe('stopped');
  });
});

describe('preferCatalog', () => {
  const make = (complete: boolean, size: number) => ({ domain: 'x', fetchedAt: 0, complete, passes: [], items: Array(size).fill({}) }) as Catalog;
  it('never lets a partial load replace a complete one', () => {
    const full = make(true, 10);
    expect(preferCatalog(full, make(false, 50))).toBe(full);
  });
  it('takes a newer complete copy even when it is smaller', () => {
    const next = make(true, 3);
    expect(preferCatalog(make(true, 10), next)).toBe(next);
  });
});
