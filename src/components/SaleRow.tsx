import { Link } from 'react-router-dom';
import { day, plural, sized } from '../app/format';
import { MARKETS, daysLeft, saleStatus, saleToIcs, todayHours, type Sale } from '../lib/events';
import { filtersToParams } from '../lib/filters';
import type { OpenPass } from '../lib/passes';
import { Icon } from './Icon';

function downloadIcs(sale: Sale) {
  const ics = saleToIcs(sale);
  if (!ics) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  link.download = `${sale.id}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

/** When a sale opens or closes, said the way a person would. */
export function whenText(sale: Sale, now: Date): string {
  if (saleStatus(sale, now) === 'upcoming') {
    return sale.start ? `Opens ${day(sale.start)}${sale.opensAt ? `, ${sale.opensAt} ET` : ''}` : 'Opening soon';
  }
  const left = daysLeft(sale, now);
  return left === null ? 'On now' : left === 0 ? 'Last day today' : left === 1 ? 'Ends tomorrow' : `Until ${day(sale.end!)}`;
}

/** One sale with what you need to actually go. */
export function SaleRow({ sale, shopBrand, pass, compact = false }: { sale: Sale; shopBrand?: string | null; pass?: OpenPass | null; compact?: boolean }) {
  const now = new Date();
  const live = saleStatus(sale, now) === 'live';
  const hours = live ? todayHours(sale, now) : null;
  const place = [sale.market && MARKETS[sale.market].label, sale.venue].filter(Boolean).join(', ');
  return (
    <article className="sale-row" id={sale.id}>
      {sale.image && <img src={sized(sale.image, 240)} alt="" loading="lazy" />}
      <div>
        <h3>{sale.brand}</h3>
        <p>{place || 'Online'}{sale.note && !compact && <span className="quiet"> {sale.note}</span>}</p>
        <p><span className={live ? 'sticker inline' : 'sticker inline soon'}>{whenText(sale, now)}</span>{hours && <span className="today">{/closed/i.test(hours) ? 'Closed today' : `Today ${hours}`}</span>}</p>
        {!compact && <>
          {sale.address && <p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sale.address)}`} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={15} /> {sale.address}</a></p>}
          {sale.hours.length > 0 && <details><summary>All hours</summary><ul>{sale.hours.map((h) => <li key={h}>{h.replace(/\s+:\s+/, ': ')}</li>)}</ul></details>}
          {pass && <p><Link className="chip" to={`/passes#pass-${pass.pass.id}`}>{pass.windows.some((w) => w.kind === 'VIP' && w.open) ? 'VIP and line passes' : 'Passes'}, {plural(pass.open, 'time slot')} open</Link></p>}
          <p className="links">
            {shopBrand && <Link to={`/browse?${filtersToParams({ brands: [shopBrand] })}`}>{live || sale.kind === 'in-person' ? 'Shop' : 'Preview'} {shopBrand} online</Link>}
            {sale.start && <button type="button" className="link" onClick={() => downloadIcs(sale)}>Add to calendar</button>}
            <a href={sale.url} target="_blank" rel="noopener noreferrer">260’s page</a>
          </p>
        </>}
      </div>
    </article>
  );
}
