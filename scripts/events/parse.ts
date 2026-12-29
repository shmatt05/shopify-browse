import { parse, type HTMLElement } from 'node-html-parser';
import { nearestDate, type Market, type Sale } from '../../src/lib/events';

const SITE = 'https://260samplesale.com';
const MARKET_CODES = ['ny', 'la', 'mia', 'chi', 'dal', 'dc'];
const text = (el: HTMLElement | null | undefined) => el?.text.replace(/\s+/g, ' ').trim() || null;
const absolute = (url: string | undefined) => (url ? new URL(url, SITE).href : null);

/** Splits "Hugo Boss, (Flagship) NY" into a brand and a venue. */
function splitTitle(title: string): { brand: string; venue: string | null } {
  const cut = title.lastIndexOf(', ');
  const brand = (cut > 0 ? title.slice(0, cut) : title).trim();
  return { brand, venue: cut > 0 ? /\(([^)]+)\)/.exec(title.slice(cut))?.[1] ?? null : null };
}

/** Reads "December 22 - January 3" or "Tuesday, January 5". */
function readDates(label: string | null, today: string): { start: string | null; end: string | null } {
  const found = [...(label ?? '').matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2})\b/gi)]
    .map((m) => nearestDate(m[1]!, m[2]!, today));
  return { start: found[0] ?? null, end: found[1] ?? null };
}

/** Reads either listing page. Throws when it finds nothing, because that means the page changed. */
export function parseListing(html: string, kind: Sale['kind'], today: string): Sale[] {
  const cards = parse(html).querySelectorAll('.events-grid__item[data-url]');
  const sales = cards.flatMap((card): Sale[] => {
    const path = card.getAttribute('data-url')!;
    const title = text(card.querySelector('h3'));
    const slug = path.split('?')[0]!.split('/').filter(Boolean).at(-1);
    if (!title || !slug) return [];
    const market = card.getAttribute('data-market') ?? '';
    const status = card.getAttribute('data-status');
    const timer = card.querySelector('.new-event-card__timer');
    const opens = /\((\d{1,2})\/(\d{1,2})\)(?:, (\d{1,2}:\d{2} [AP]M))?/i.exec(text(timer) ?? '');
    const dates = kind === 'in-person'
      ? readDates(text(card.querySelector('.physical-event-card__date')), today)
      : { start: opens ? nearestDate(Number(opens[1]), opens[2]!, today) : null, end: timer?.getAttribute('data-countdown-end')?.slice(0, 10) || null };
    return [{
      id: kind === 'online' ? `online-${slug.replace(/-online$/, '')}` : slug,
      kind, title, ...splitTitle(title),
      market: kind === 'in-person' && MARKET_CODES.includes(market) ? market as Market : null,
      url: absolute(path)!,
      image: absolute(card.querySelector('img')?.getAttribute('src')),
      note: text(card.querySelector('.physical-event-card__details, .new-event-card__details')),
      listed: status === 'coming-soon' || status === 'early-access' ? status : 'live',
      ...dates,
      opensAt: opens?.[3] ?? null, address: null, hours: [], detailsAt: null,
    }];
  });
  if (!sales.length) throw new Error(`No ${kind} sales found. The page layout may have changed.`);
  return sales;
}

export type SaleDetails = Pick<Sale, 'start' | 'end' | 'address' | 'hours'>;
/** Reads one sale's own page. Returns null when it has no calendar entry. */
export function parseSalePage(html: string): SaleDetails | null {
  const entry = parse(html).querySelector('event-calendar');
  const date = (name: string) => /^\d{4}-\d{2}-\d{2}/.exec(entry?.getAttribute(name) ?? '')?.[0] ?? null;
  const start = date('data-start-date');
  if (!entry || !start) return null;
  const hours = (entry.getAttribute('data-description') ?? '').split('[br]')[0]!.split('\n').map((s) => s.replace(/\s+/g, ' ').trim());
  return { start, end: date('data-end-date'), address: entry.getAttribute('data-local')?.trim() || null, hours: hours.filter((h) => h.includes(':')) };
}
