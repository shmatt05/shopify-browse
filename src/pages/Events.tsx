import { useEffect, useMemo } from 'react';
import { useCatalog } from '../app/catalogs';
import { loadSchedule, useSchedule } from '../app/schedule';
import { useApp } from '../app/state';
import { ago, day, money } from '../app/format';
import { SaleRow } from '../components/SaleRow';
import { MARKETS, brandKey, daysBetween, groupSales, localDate, saleStatus, type Market, type Sale } from '../lib/events';
import { STORE_260 } from '../lib/normalize';

const SPAN = 24;
const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);

/** Every in-person sale on one calendar strip, starting today. */
function Timeline({ sales, now }: { sales: Sale[]; now: Date }) {
  const today = localDate(now, 'America/New_York');
  const days = Array.from({ length: SPAN }, (_, i) => addDays(today, i));
  const shown = sales.filter((s) => s.start && daysBetween(today, s.start) < SPAN);
  if (!shown.length) return null;
  return (
    <div className="timeline" tabIndex={0} role="region" aria-label="Calendar of in-person sales">
      <div className="timeline-grid" style={{ gridTemplateColumns: `repeat(${SPAN}, minmax(46px, 1fr))` }}>
        {days.map((d, i) => {
          const [weekday, month, number] = new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '').split(' ');
          return <div key={d} className={`day${/Sat|Sun/.test(weekday!) ? ' weekend' : ''}`} style={{ gridColumn: i + 1, gridRow: `1 / ${shown.length + 2}` }}><small>{i === 0 ? 'Today' : weekday}</small><b>{number}</b><small>{i === 0 || number === '1' ? month : ' '}</small></div>;
        })}
        {shown.map((s, i) => {
          const from = Math.max(0, daysBetween(today, s.start!));
          const until = Math.min(SPAN, s.end ? daysBetween(today, s.end) + 1 : from + 3);
          return (
            <a key={s.id} href={`#${s.id}`} className={`bar${saleStatus(s, now) === 'live' ? '' : ' soon'}${s.end ? '' : ' open-ended'}`} style={{ gridRow: i + 2, gridColumn: `${from + 1} / ${Math.max(from + 2, until + 1)}` }}>
              <span>{s.brand}<small>{[s.market && MARKETS[s.market].label, s.venue].filter(Boolean).join(', ')}</small></span>
            </a>
          );
        })}
      </div>
    </div>
  );
}

/** The in-person and online schedule. */
export function Events() {
  const { schedule, loading, failed } = useSchedule();
  const { catalog } = useCatalog(STORE_260);
  const { prefs, setPrefs } = useApp();
  useEffect(() => { document.title = 'Events · 260 Browser'; }, []);
  const now = new Date();
  const inCity = (s: Sale) => prefs.city === 'all' || s.market === prefs.city;
  const sales = schedule?.sales ?? [];
  const inPerson = groupSales(sales.filter((s) => s.kind === 'in-person' && inCity(s)), now);
  const online = groupSales(sales.filter((s) => s.kind === 'online'), now);
  const brands = useMemo(() => new Map((catalog?.items ?? []).filter((c) => c.inStock).map((c) => [brandKey(c.brand), c.brand])), [catalog]);
  const shopFor = (s: Sale) => brands.get(brandKey(s.brand)) ?? null;
  const passes = useMemo(() => {
    const since = Date.now() - 3 * 86400000;
    const cityWords: Record<Market, RegExp> = { ny: /NoMad|Flagship|Broadway|Lafayette|NY\b|New York/i, la: /\bLA\b|Los Angeles|Beverly/i, mia: /Miami/i, chi: /Chicago/i, dal: /Dallas/i, dc: /\bDC\b|D\.C|Washington/i };
    return (catalog?.passes ?? []).filter((p) => Date.parse(p.addedAt) >= since && (prefs.city === 'all' || cityWords[prefs.city as Market]?.test(p.title))).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }, [catalog, prefs.city]);
  const age = schedule ? Date.now() - Date.parse(schedule.updatedAt) : 0;
  const list = (title: string, group: Sale[], none?: string) => (group.length || none) ? (
    <section><h2>{title}</h2>{group.length ? <div className="sale-rows full">{group.map((s) => <SaleRow key={s.id} sale={s} shopBrand={shopFor(s)} />)}</div> : <p className="quiet">{none}</p>}</section>
  ) : null;

  return (
    <main className="events">
      <header className="page-head">
        <h1>Sample sales in person</h1>
        {schedule && <p className="fresh">Schedule checked {ago(Date.parse(schedule.updatedAt))}</p>}
      </header>
      {age > 86400000 && <p className="trouble" role="alert"><strong>This schedule may be out of date.</strong> It was last checked {ago(Date.parse(schedule!.updatedAt))}. <a href="https://260samplesale.com/pages/physical-events" target="_blank" rel="noopener noreferrer">Check 260’s site</a> before you go.</p>}
      <div className="chips" role="group" aria-label="City">
        {[['all', 'All cities'], ...Object.entries(MARKETS).map(([k, m]) => [k, m.label])].map(([key, label]) => (
          <button key={key} type="button" className="chip" aria-pressed={prefs.city === key} onClick={() => setPrefs({ city: key })}>{label}</button>
        ))}
      </div>
      {!schedule && (failed
        ? <div className="empty" role="alert"><h2>Couldn’t load the schedule</h2><p>Check your connection and try again.</p><button type="button" className="button" onClick={() => void loadSchedule(true)}>Try again</button></div>
        : loading && <p role="status">Loading the schedule</p>)}
      {schedule && <>
        <Timeline sales={[...inPerson.live, ...inPerson.upcoming]} now={now} />
        {list('On now', inPerson.live, 'Nothing on in this city right now.')}
        {list('Coming up', inPerson.upcoming, 'Nothing announced yet. New sales are usually added weekly.')}
        {passes.length > 0 && (
          <section>
            <h2>Passes added in the last 3 days</h2>
            <ul className="passes">{passes.map((p) => (
              <li key={p.id}><a href={`https://${STORE_260}/products/${p.handle}`} target="_blank" rel="noopener noreferrer">{p.title}</a><span>{p.available ? (p.price ? money(p.price) : 'Free') : 'Sold out'}</span><small>Added {day(p.addedAt.slice(0, 10))}</small></li>
            ))}</ul>
          </section>
        )}
        {list('Online, open now', online.live)}
        {list('Online, opening soon', online.upcoming)}
      </>}
    </main>
  );
}
