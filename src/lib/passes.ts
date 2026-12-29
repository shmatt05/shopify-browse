import { MARKETS, brandKey, localDate, nearestDate, type Market, type Sale } from './events';
import type { Pass, PassKind, PassSlot, RawProduct } from './types';

const MONTH_DAY = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})/gi;

/** "[Line Pass] 11:00AM - 12:00PM" becomes "11 AM to 12 PM". */
function tidyTime(text: string): string {
  return text.replace(/\[[^\]]*\]/g, '').replace(/:00/g, '').replace(/(\d)\s*([AP]M)/gi, '$1 $2').replace(/\s*[-–]\s*/, ' to ').replace(/\s+/g, ' ').trim();
}

/** Reads one of 260's pass products. */
export function readPass(raw: RawProduct): Pass {
  const added = (raw.created_at ?? raw.published_at ?? '').slice(0, 10);
  const members = /^\s*\[IC\]/i.test(raw.title);
  const title = raw.title.replace(/^\s*\[IC\]\s*/i, '').replace(/\s+/g, ' ').trim();
  const cut = title.lastIndexOf(', ');
  const name = (cut > 0 ? title.slice(0, cut) : title).replace(/\s*(VIP \+ Line Pass|Line Pass|VIP|Early Access)( Pass)?\s*$/i, '').replace(/\s+:/g, ':').trim();
  const slots = (raw.variants ?? []).map((v): PassSlot => {
    const label = [v.option1, v.option2].filter(Boolean).join(' ');
    // Passes are listed shortly before the sale, so the listing date settles the year.
    const dates = [...(v.option1 ?? '').matchAll(MONTH_DAY)].map((m) => (added ? nearestDate(m[1]!, m[2]!, added) : null));
    const kind: PassKind = /\bvip\b/i.test(label) ? 'VIP' : /early/i.test(`${label} ${title}`) ? 'Early access' : 'Line pass';
    return { variantId: v.id, kind, start: dates[0] ?? null, end: dates[1] ?? dates[0] ?? null, time: tidyTime(v.option2 ?? ''), available: v.available === true };
  });
  return { id: raw.id, name: name || title, place: cut > 0 ? title.slice(cut + 2) : '', handle: raw.handle, image: raw.images?.find((i) => i.src)?.src ?? null, members, slots, addedAt: raw.created_at ?? raw.published_at ?? '' };
}

const PLACES: [RegExp, Market, string | null][] = [
  [/flagship/i, 'ny', 'flagship'], [/nomad/i, 'ny', 'nomad'], [/broadway|\b468\b/i, 'ny', 'broadway'], [/lafa/i, 'ny', 'lafayette'], [/broome/i, 'ny', 'broome'],
  [/\bLA\b|los angeles|beverly/i, 'la', null], [/miami/i, 'mia', null], [/chicago/i, 'chi', null], [/dallas/i, 'dal', null], [/washington|\bD\.?C\b/i, 'dc', null], [/\bNYC?\b|new york/i, 'ny', null],
];
/** Works out the city and store from words such as "NoMad" or "LaFA". */
function placeOf(text: string): { market: Market | null; store: string | null } {
  const hit = PLACES.find(([re]) => re.test(text));
  return { market: hit?.[1] ?? null, store: hit?.[2] ?? null };
}
const salePlace = (s: Sale) => {
  const store = placeOf(s.venue ?? '').store;
  return `${s.market}/${store ?? ''}`;
};

const COMMON = new Set(['260', 'edit', 'sale', 'sample', 'final', 'the', 'and', 'ft', 'new', 'york', 'brand', 'multi', 'multibrand', 'vendor', 'event', 'merch', 'pass', 'line', 'designer', 'home', 'decor']);
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !COMMON.has(w));
function sameSale(pass: Pass, sale: Sale): boolean {
  const theirs = new Set(words(sale.brand));
  if (words(pass.name).some((w) => theirs.has(w))) return true;
  // Plain "260 Edit" sales have no brand to compare, so the place and dates decide.
  return /260 edit/i.test(pass.name) && /260 edit/i.test(sale.brand) && theirs.size === 0;
}

export interface PassWindow { kind: PassKind; start: string | null; end: string | null; slots: PassSlot[]; open: number }
export interface OpenPass {
  pass: Pass;
  market: Market | null;
  /** The sales this pass gets you into, when they are on the schedule. */
  sales: Sale[];
  address: string | null;
  /** The pass's own picture, or its sale's when it has none. */
  image: string | null;
  /** The pass is out before the sale is on 260's schedule. */
  unannounced: boolean;
  /** Bookable windows that aren't over, soonest first. */
  windows: PassWindow[];
  open: number;
}

/** Passes that still have days left, soonest first, matched to their sale and address. */
export function openPasses(passes: Pass[], sales: Sale[], now: Date): OpenPass[] {
  const inPerson = sales.filter((s) => s.kind === 'in-person');
  const list = passes.flatMap((pass): OpenPass[] => {
    const { market, store } = placeOf(pass.place);
    const today = localDate(now, market ? MARKETS[market].timeZone : 'America/New_York');
    const windows = new Map<string, PassWindow>();
    for (const slot of pass.slots) {
      if (!slot.end || slot.end < today) continue;
      const key = `${slot.kind}|${slot.start}|${slot.end}`;
      const window = windows.get(key) ?? { kind: slot.kind, start: slot.start, end: slot.end, slots: [], open: 0 };
      window.slots.push(slot);
      if (slot.available) window.open++;
      windows.set(key, window);
    }
    if (!windows.size) return [];
    const sorted = [...windows.values()].sort((a, b) => (a.start ?? '').localeCompare(b.start ?? '') || a.kind.localeCompare(b.kind) * -1);
    const here = inPerson.filter((s) => salePlace(s) === `${market}/${store ?? ''}`);
    const overlaps = (s: Sale) => sorted.some((w) => (!s.end || w.start! <= s.end) && (!s.start || w.end! >= s.start || w.kind !== 'Line pass'));
    const matched = here.filter((s) => overlaps(s) && sameSale(pass, s));
    const address = [...matched, ...here].find((s) => s.address)?.address ?? null;
    const unannounced = inPerson.length > 0 && !here.some(overlaps);
    const image = pass.image ?? matched.find((s) => s.image)?.image ?? null;
    return [{ pass, market, sales: matched, address, image, unannounced, windows: sorted, open: sorted.reduce((n, w) => n + w.open, 0) }];
  });
  return list.sort((a, b) => Number(b.open > 0) - Number(a.open > 0) || a.windows[0]!.start!.localeCompare(b.windows[0]!.start!) || brandKey(a.pass.name).localeCompare(brandKey(b.pass.name)));
}

export type PassSort = 'added' | 'soonest';
/** Puts the latest finds first, or whatever happens first. */
export function sortPasses(list: OpenPass[], by: PassSort): OpenPass[] {
  return by === 'soonest' ? list : [...list].sort((a, b) => b.pass.addedAt.localeCompare(a.pass.addedAt));
}

/** Passes to call new: unseen ones, or on a first visit those from the last three days. */
export function newPassIds(passes: Pass[], seen: number[] | null, now: Date): Set<number> {
  const known = seen && new Set(seen);
  const recent = (p: Pass) => now.getTime() - Date.parse(p.addedAt) < 3 * 86400000;
  return new Set(passes.filter((p) => (known ? !known.has(p.id) : recent(p))).map((p) => p.id));
}

/** The pass's own page on 260's site, opened on one time slot when given. */
export const passUrl = (pass: Pass, slot?: PassSlot) => `https://260samplesale.com/products/${encodeURIComponent(pass.handle)}${slot ? `?variant=${slot.variantId}` : ''}`;
