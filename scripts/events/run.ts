import { readFile, writeFile } from 'node:fs/promises';
import { localDate, type Sale, type Schedule } from '../../src/lib/events';
import { parseListing, parseSalePage } from './parse';

/**
 * Reads 260's public events pages and writes the schedule file.
 * Usage: tsx scripts/events/run.ts <path to events.json>
 */
const SITE = 'https://260samplesale.com';
const DAY = 24 * 60 * 60 * 1000;
const PAUSE = 2000;

async function getPage(url: string): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, PAUSE));
  const response = await fetch(url, { headers: { 'User-Agent': 'sale-schedule-reader/1.0' }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

const path = process.argv[2] ?? 'events.json';
const previous = await readFile(path, 'utf8').then((s) => JSON.parse(s) as Schedule).catch(() => null);
const known = new Map(previous?.sales.map((s) => [s.id, s]));
const now = new Date();
const today = localDate(now, 'America/New_York');

const sales: Sale[] = [
  ...parseListing(await getPage(`${SITE}/pages/physical-events`), 'in-person', today),
  ...parseListing(await getPage(`${SITE}/pages/online-events`), 'online', today),
];

let failures = 0;
for (const sale of sales) {
  if (sale.kind === 'online') continue;
  const old = known.get(sale.id);
  if (old?.detailsAt) Object.assign(sale, { start: old.start, end: old.end, address: old.address, hours: old.hours, detailsAt: old.detailsAt });
  if (old?.detailsAt && now.getTime() - Date.parse(old.detailsAt) < DAY) continue;
  try {
    const details = parseSalePage(await getPage(sale.url));
    if (details) Object.assign(sale, details, { detailsAt: now.toISOString() });
  } catch (error) {
    failures++;
    console.warn(`[events] Kept what we had for ${sale.title}:`, error instanceof Error ? error.message : error);
    if (failures >= 3) { console.warn('[events] Several pages failed, so the rest can wait for the next run.'); break; }
  }
}

await writeFile(path, `${JSON.stringify({ updatedAt: now.toISOString(), sales } satisfies Schedule, null, 1)}\n`);
console.log(`[events] ${sales.length} sales, ${sales.filter((s) => s.address).length} with an address, ${failures} pages failed`);
