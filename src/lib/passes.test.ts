import { describe, expect, it } from 'vitest';
import type { Sale } from './events';
import { newPassIds, openPasses, passUrl, readPass, sortPasses } from './passes';
import type { RawProduct } from './types';

let id = 1;
function raw(title: string, created: string, slots: [string, string, boolean?][]): RawProduct {
  const n = id++;
  return { id: n, title, handle: `h${n}`, product_type: 'Event', created_at: `${created}T10:00:00-05:00`, variants: slots.map(([a, b, ok = true], i) => ({ id: n * 100 + i, option1: a, option2: b, available: ok, price: '0.00' })) };
}
const sale = (over: Partial<Sale>): Sale => ({ id: 's', kind: 'in-person', title: '', brand: 'Todd Snyder', market: 'ny', venue: 'Flagship', url: '', image: null, note: null, listed: 'live', start: '2027-01-13', end: '2027-01-17', opensAt: null, address: '261 Fifth Avenue', hours: [], detailsAt: null, ...over });
const NOW = new Date('2026-12-29T17:00:00Z');
const todd = () => readPass(raw('[IC] Todd Snyder VIP + Line Pass, Flagship', '2026-12-23', [
  ['VIP: January 13th', '[VIP] 10:00AM - 11:00AM'], ['Line Pass : January 13th - January 16th', '[Line Pass] 11:00AM - 12:00PM', false], ['Line Pass : January 13th - January 16th', '[Line Pass] 12:30PM - 1:30PM'],
]));

describe('readPass', () => {
  it('separates who, where, when and what kind', () => {
    const p = todd();
    expect(p).toMatchObject({ name: 'Todd Snyder', place: 'Flagship', members: true });
    expect(p.slots.map((s) => [s.kind, s.start, s.end, s.time, s.available])).toEqual([
      ['VIP', '2027-01-13', '2027-01-13', '10 AM to 11 AM', true], ['Line pass', '2027-01-13', '2027-01-16', '11 AM to 12 PM', false], ['Line pass', '2027-01-13', '2027-01-16', '12:30 PM to 1:30 PM', true],
    ]);
  });
  it('knows non-member and early access passes', () => {
    expect(readPass(raw('MCM Early Access, Broadway', '2026-12-16', [['Early Access: December 22nd', '9:00AM - 10:00AM']]))).toMatchObject({ name: 'MCM', members: false, slots: [{ kind: 'Early access' }] });
  });
});

describe('openPasses', () => {
  it('gives the sale, the address and the open slots', () => {
    const [got] = openPasses([todd()], [sale({})], NOW);
    expect(got).toMatchObject({ market: 'ny', address: '261 Fifth Avenue', open: 2 });
    expect(got!.sales).toHaveLength(1);
    expect(got!.windows.map((w) => [w.kind, w.open])).toEqual([['VIP', 1], ['Line pass', 1]]);
  });
  it('drops passes that are over, even when the store still lists them as available', () => {
    const old = readPass(raw('[IC] Theory Line Pass, Flagship', '2025-11-24', [['Line Pass: December 28th - January 3rd', '11:00AM - 12:00PM']]));
    const spring = readPass(raw('[IC] Theory Line Pass, Flagship', '2026-10-20', [['Line Pass: October 21st - October 26th', '11:00AM - 12:00PM']]));
    expect(openPasses([old, spring], [], NOW)).toEqual([]);
  });
  it('drops a VIP day that has passed but keeps the rest', () => {
    const p = readPass(raw('HUGO BOSS VIP + Line Pass, Flagship', '2026-12-16', [['VIP: December 21st', '[VIP] 5:00PM - 6:00PM'], ['Line Pass : December 22nd - December 30th', '10:00AM - 11:00AM']]));
    expect(openPasses([p], [], NOW)[0]!.windows.map((w) => w.kind)).toEqual(['Line pass']);
  });
  it('matches stores that the schedule names differently', () => {
    const p = readPass(raw('[IC] MCM Line Pass, Broadway', '2026-12-09', [['Line Pass: December 23rd - January 2nd', '11:00AM - 12:00PM']]));
    expect(openPasses([p], [sale({ brand: 'MCM', venue: '468', start: '2026-12-22', end: '2027-01-03', address: '468 Broadway' })], NOW)[0]).toMatchObject({ address: '468 Broadway', sales: [{ brand: 'MCM' }] });
  });
  it('uses the store address without claiming the wrong sale', () => {
    const got = openPasses([todd()], [sale({ brand: 'Hugo Boss' })], NOW)[0]!;
    expect(got.sales).toEqual([]);
    expect(got.address).toBe('261 Fifth Avenue');
  });
  it('spots a pass that is out before its sale is announced', () => {
    const p = readPass(raw('[IC] 260 Edit : MultiBrand Event Line Pass, Chicago', '2026-12-29', [['Line Pass: January 13th - January 16th', '1:00PM - 2:00PM']]));
    const chicago = sale({ brand: 'Estate Furs', market: 'chi', venue: null, start: '2027-01-05', end: '2027-01-10' });
    expect(openPasses([p], [chicago], NOW)[0]!.unannounced).toBe(true);
    expect(openPasses([p], [{ ...chicago, end: '2027-01-14' }], NOW)[0]!.unannounced).toBe(false);
    expect(openPasses([p], [], NOW)[0]!.unannounced).toBe(false); // no schedule loaded, so no claim
  });
  it('shows its own picture, then its sale\'s, and never another sale\'s', () => {
    const own = readPass({ ...raw('Todd Snyder Line Pass, Flagship', '2026-12-23', [['Line Pass: January 13th', '1:00PM - 2:00PM']]), images: [{ src: 'own.jpg' }] });
    const picture = (p: typeof own, s: Partial<Sale>) => openPasses([p], [sale({ image: 'sale.jpg', ...s })], NOW)[0]!.image;
    expect(picture(own, {})).toBe('own.jpg');
    expect(picture(todd(), {})).toBe('sale.jpg');
    expect(picture(todd(), { brand: 'Hugo Boss' })).toBeNull();
  });
  it('puts the latest find first', () => {
    const later = readPass(raw('Zed Line Pass, Miami', '2026-12-28', [['Line Pass: January 20th', '1:00PM - 2:00PM']]));
    expect(sortPasses(openPasses([todd(), later], [], NOW), 'added').map((g) => g.pass.name)).toEqual(['Zed', 'Todd Snyder']);
  });
  it('knows what is new since last time, and falls back to three days', () => {
    const a = readPass(raw('A Line Pass, Miami', '2026-12-28', [])); const b = readPass(raw('B Line Pass, Miami', '2026-12-01', []));
    expect([...newPassIds([a, b], null, NOW)]).toEqual([a.id]);
    expect([...newPassIds([a, b], [a.id], NOW)]).toEqual([b.id]);
  });
  it('puts sold-out passes last and links to one slot', () => {
    const full = readPass(raw('Early Bird Line Pass, Miami', '2026-12-20', [['Line Pass: December 30th', '1:00PM - 2:00PM', false]]));
    const got = openPasses([full, todd()], [], NOW);
    expect(got.map((g) => g.pass.name)).toEqual(['Todd Snyder', 'Early Bird']);
    expect(passUrl(got[0]!.pass, got[0]!.windows[0]!.slots[0])).toMatch(/^https:\/\/260samplesale\.com\/products\/h\d+\?variant=\d+$/);
  });
});
