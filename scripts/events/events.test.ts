import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brandKey, groupSales, saleStatus, saleToIcs, todayHours, type Sale } from '../../src/lib/events';
import { parseListing, parseSalePage } from './parse';

const page = (name: string) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
const TODAY = '2026-12-29';
const inPerson = parseListing(page('in-person'), 'in-person', TODAY);
const online = parseListing(page('online'), 'online', TODAY);
const find = (list: Sale[], id: string) => list.find((s) => s.id === id)!;

describe('reading the listings', () => {
  it('finds every in-person sale with its city', () => {
    expect(inPerson).toHaveLength(17);
    expect(inPerson.every((s) => s.market && s.start && s.image?.startsWith('https://'))).toBe(true);
    expect(find(inPerson, 'hugo-boss-flagship-ny')).toMatchObject({ brand: 'Hugo Boss', venue: 'Flagship', market: 'ny', start: '2026-12-22', end: '2027-01-03' });
  });
  it('puts January openings in the coming year', () => {
    expect(find(inPerson, 'todd-snyder-flagship-ny').start).toBe('2027-01-13');
  });
  it('finds online sales, open and upcoming', () => {
    expect(online).toHaveLength(13);
    expect(find(online, 'online-montce')).toMatchObject({ listed: 'live', end: '2027-01-05' });
    expect(find(online, 'online-rudsak')).toMatchObject({ listed: 'coming-soon', start: '2027-01-07', opensAt: '11:00 AM' });
    expect(online.some((s) => brandKey(s.brand) === brandKey('Belle and Bloom'))).toBe(true);
  });
  it('fails loudly when the page has no sales', () => {
    expect(() => parseListing('<main></main>', 'online', TODAY)).toThrow(/layout may have changed/);
  });
  it('reads dates, address and hours from a sale page', () => {
    const details = parseSalePage(page('sale'))!;
    expect(details).toMatchObject({ start: '2026-12-22', end: '2027-01-03', address: '261 Fifth Avenue, New York, NY 10016' });
    expect(details.hours).toHaveLength(9);
    expect(parseSalePage('<main></main>')).toBeNull();
  });
});

describe('where a sale stands', () => {
  const boss: Sale = { ...find(inPerson, 'hugo-boss-flagship-ny'), ...parseSalePage(page('sale'))! };
  const la: Sale = { ...boss, market: 'la', start: '2027-01-06', end: '2027-01-10' };
  it('changes at midnight where the sale is, not where you are', () => {
    expect(saleStatus(la, new Date('2027-01-06T06:00:00Z'))).toBe('upcoming'); // 10pm on the 5th in LA
    expect(saleStatus(la, new Date('2027-01-06T09:00:00Z'))).toBe('live');
    expect(saleStatus(la, new Date('2027-01-11T07:00:00Z'))).toBe('live'); // still the 10th in LA
    expect(saleStatus(la, new Date('2027-01-11T09:00:00Z'))).toBe('ended');
  });
  it('opens online sales at their hour', () => {
    const rudsak = find(online, 'online-rudsak');
    expect(saleStatus(rudsak, new Date('2027-01-07T15:59:00Z'))).toBe('upcoming');
    expect(saleStatus(rudsak, new Date('2027-01-07T16:01:00Z'))).toBe('live');
  });
  it('knows the hours for today, across New Year', () => {
    expect(todayHours(boss, new Date('2026-12-29T17:00:00Z'))).toBe('11AM - 7PM');
    expect(todayHours(boss, new Date('2027-01-01T17:00:00Z'))).toBe('Closed');
    expect(todayHours(boss, new Date('2027-01-03T17:00:00Z'))).toBe('11AM - 5PM');
    expect(todayHours(boss, new Date('2027-02-01T17:00:00Z'))).toBeNull();
  });
  it('lists what ends first and what opens first', () => {
    const { live, upcoming } = groupSales(inPerson, new Date('2026-12-29T17:00:00Z'));
    expect(live).toHaveLength(9);
    expect(upcoming[0]!.id).toBe('gorski-chicago');
    expect(live.at(-1)!.end).toBe('2027-01-17');
  });
  it('makes an all-day calendar entry that covers the last day', () => {
    const ics = saleToIcs(boss)!;
    expect(ics).toContain('DTSTART;VALUE=DATE:20261222');
    expect(ics).toContain('DTEND;VALUE=DATE:20270104');
    expect(ics).toContain('LOCATION:261 Fifth Avenue\\, New York\\, NY 10016');
  });
});
