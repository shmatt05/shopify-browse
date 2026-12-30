export type Market = 'ny' | 'la' | 'mia' | 'chi' | 'dal' | 'dc';
export const MARKETS: Record<Market, { label: string; timeZone: string }> = {
  ny: { label: 'New York', timeZone: 'America/New_York' },
  la: { label: 'Los Angeles', timeZone: 'America/Los_Angeles' },
  mia: { label: 'Miami', timeZone: 'America/New_York' },
  chi: { label: 'Chicago', timeZone: 'America/Chicago' },
  dal: { label: 'Dallas', timeZone: 'America/Chicago' },
  dc: { label: 'Washington D.C.', timeZone: 'America/New_York' },
};
const ONLINE_ZONE = 'America/New_York';

/** One sale, as written by the scheduled job. Dates are local to the sale. */
export interface Sale {
  id: string;
  kind: 'in-person' | 'online';
  title: string;
  brand: string;
  market: Market | null;
  venue: string | null;
  url: string;
  image: string | null;
  note: string | null;
  listed: 'live' | 'early-access' | 'coming-soon';
  start: string | null;
  end: string | null;
  /** Opening time for online sales, e.g. "11:00 AM". */
  opensAt: string | null;
  address: string | null;
  hours: string[];
  /** When the job last read the sale's own page. */
  detailsAt: string | null;
}
export interface Schedule { updatedAt: string; sales: Sale[] }

/** Compares names loosely: "belle & bloom" equals "Belle and Bloom". */
export const brandKey = (name: string) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');

const zoneOf = (sale: Sale) => (sale.market ? MARKETS[sale.market].timeZone : ONLINE_ZONE);
/** Today's date, as YYYY-MM-DD, where the sale is. */
export function localDate(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
/** Whole days between two YYYY-MM-DD dates. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

function openingPassed(sale: Sale, now: Date): boolean {
  const m = /^(\d{1,2}):(\d{2}) ?([AP])M/i.exec(sale.opensAt ?? '');
  if (!m) return true;
  const opens = ((Number(m[1]) % 12) + (m[3]!.toUpperCase() === 'P' ? 12 : 0)) * 60 + Number(m[2]);
  const [h, min] = new Intl.DateTimeFormat('en-GB', { timeZone: zoneOf(sale), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).split(':').map(Number);
  return h! * 60 + min! >= opens;
}

export type SaleStatus = 'live' | 'upcoming' | 'ended';
/** Works out where a sale stands right now, on the sale's own calendar. */
export function saleStatus(sale: Sale, now: Date): SaleStatus {
  const today = localDate(now, zoneOf(sale));
  if (sale.end && sale.end < today) return 'ended';
  if (sale.start) return sale.start > today || (sale.start === today && !openingPassed(sale, now)) ? 'upcoming' : 'live';
  return sale.listed === 'coming-soon' ? 'upcoming' : 'live';
}

/** Days left including today, or null when the end is unknown. */
export const daysLeft = (sale: Sale, now: Date) => (sale.end ? daysBetween(localDate(now, zoneOf(sale)), sale.end) : null);

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** Turns "January 3" into a date, choosing the year that lands closest to a known date. */
export function nearestDate(month: string | number, day: string | number, near: string): string | null {
  const m = typeof month === 'number' ? month : MONTHS.findIndex((x) => x.startsWith(month.toLowerCase().slice(0, 3))) + 1;
  const d = Number(day);
  if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
  const year = Number(near.slice(0, 4));
  return [year - 1, year, year + 1]
    .map((y) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    .sort((a, b) => Math.abs(daysBetween(near, a)) - Math.abs(daysBetween(near, b)))[0]!;
}

/** Today's hours at a sale, such as "11AM - 7PM" or "Closed". */
export function todayHours(sale: Sale, now: Date): string | null {
  const today = localDate(now, zoneOf(sale));
  for (const row of sale.hours) {
    const m = /^\w+day,? (\w+) (\d{1,2})(?:\w{2})?(?:\s*[-–]\s*\w+day,? (\w+) (\d{1,2})(?:\w{2})?)?\s*:\s*(.+)$/i.exec(row);
    if (!m) continue;
    const from = nearestDate(m[1]!, m[2]!, today);
    const to = m[3] ? nearestDate(m[3], m[4]!, today) : from;
    if (from && to && from <= today && today <= to) return m[5]!.trim();
  }
  return null;
}

/** Orders live sales by what ends first, upcoming ones by what opens first. */
export function groupSales(sales: Sale[], now: Date): { live: Sale[]; upcoming: Sale[] } {
  const by = (key: 'start' | 'end') => (a: Sale, b: Sale) => (a[key] ?? '9999').localeCompare(b[key] ?? '9999') || a.title.localeCompare(b.title);
  return {
    live: sales.filter((s) => saleStatus(s, now) === 'live').sort(by('end')),
    upcoming: sales.filter((s) => saleStatus(s, now) === 'upcoming').sort(by('start')),
  };
}

/** Builds a calendar file for one sale. */
export function saleToIcs(sale: Sale): string | null {
  if (!sale.start) return null;
  const compact = (d: string) => d.replace(/-/g, '');
  const dayAfter = new Date(Date.parse(sale.end ?? sale.start) + 86400000).toISOString().slice(0, 10);
  const text = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sale browser//EN', 'BEGIN:VEVENT', `UID:${sale.id}@sale-browser`,
    `DTSTAMP:${compact(sale.start)}T000000Z`, `DTSTART;VALUE=DATE:${compact(sale.start)}`, `DTEND;VALUE=DATE:${compact(dayAfter)}`,
    `SUMMARY:${text(`${sale.title} sample sale`)}`, ...(sale.address ? [`LOCATION:${text(sale.address)}`] : []),
    `DESCRIPTION:${text([...sale.hours, sale.url].join('\n'))}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

export interface OnlineSales {
  saleFor: (brand: string) => Sale | null;
  /** In the catalog, but in no online sale 260 lists. Never true without a schedule. */
  isUnannounced: (brand: string) => boolean;
  /** Not open yet: announced for later, or not announced at all. */
  isUpcoming: (brand: string) => boolean;
}

/** Looks up a brand's online sale, allowing for sales named after several brands. */
export function onlineSales(sales: Sale[], now: Date): OnlineSales {
  const online = sales.filter((s) => s.kind === 'online' && saleStatus(s, now) !== 'ended').map((sale) => ({ sale, key: brandKey(sale.brand) }));
  const saleFor = (brand: string) => {
    const key = brandKey(brand);
    const near = (other: string) => Math.min(key.length, other.length) >= 4 && (other.includes(key) || key.includes(other));
    return (online.find((s) => s.key === key) ?? online.find((s) => near(s.key)))?.sale ?? null;
  };
  const isUnannounced = (brand: string) => online.length > 0 && saleFor(brand) === null;
  const isUpcoming = (brand: string) => {
    const sale = saleFor(brand);
    return sale ? saleStatus(sale, now) === 'upcoming' : isUnannounced(brand);
  };
  return { saleFor, isUnannounced, isUpcoming };
}
