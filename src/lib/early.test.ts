import { describe, expect, it } from 'vitest';
import { onlineSales, type Sale } from './events';

const NOW = new Date('2026-12-30T17:00:00Z');
const sale = (brand: string, over: Partial<Sale> = {}): Sale => ({ id: brand, kind: 'online', title: brand, brand, market: null, venue: null, url: '', image: null, note: null, listed: 'live', start: null, end: '2027-01-05', opensAt: null, address: null, hours: [], detailsAt: null, ...over });
const sales = [sale('Montce'), sale('RUDSAK', { listed: 'coming-soon', start: '2027-01-07', end: null }), sale('Alice+Olivia & Staud')];

describe('brands you can browse before their sale', () => {
  it('knows open, announced and unannounced brands', () => {
    const s = onlineSales(sales, NOW);
    expect(['Montce', 'Rudsak', 'Khaite'].map((b) => [s.isUpcoming(b), s.isUnannounced(b)])).toEqual([[false, false], [true, false], [true, true]]);
  });
  it('finds a brand inside a shared sale', () => {
    expect(onlineSales(sales, NOW).isUnannounced('Staud')).toBe(false);
  });
  it('claims nothing without a schedule, or from in-person sales only', () => {
    expect(onlineSales([], NOW).isUpcoming('Khaite')).toBe(false);
    expect(onlineSales([sale('Khaite', { kind: 'in-person' })], NOW).isUnannounced('Khaite')).toBe(false);
  });
});
