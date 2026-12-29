import { ago, day } from '../app/format';
import { MARKETS } from '../lib/events';
import { passUrl, type OpenPass, type PassWindow } from '../lib/passes';
import { Icon } from './Icon';
import { PassImage } from './PassImage';

const dates = (w: PassWindow) => (!w.start || !w.end ? 'See dates on 260' : w.start === w.end ? day(w.start) : `${day(w.start)} to ${day(w.end)}`);

/** When a pass was listed: exact for today, a date after that. */
function added(iso: string): string {
  const time = Date.parse(iso);
  return Date.now() - time < 86400000 ? `Added ${ago(time)}` : `Added ${new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}

/** One pass: who, where, which days, and which hours are left. */
export function PassRow({ item, isNew = false, marked = false, compact = false }: { item: OpenPass; isNew?: boolean; marked?: boolean; compact?: boolean }) {
  const { pass, market, address, windows, unannounced } = item;
  const city = market ? MARKETS[market].label : null;
  const place = city && !city.toLowerCase().startsWith(pass.place.toLowerCase().slice(0, 5)) && market === 'ny' ? `${city}, ${pass.place}` : city ?? pass.place;
  return (
    <article className={marked ? 'pass marked' : 'pass'} id={compact ? undefined : `pass-${pass.id}`}>
      <PassImage src={item.image} name={pass.name} />
      <div>
        <h3>{pass.name}</h3>
        <p>{place}</p>
        {address && !compact && <p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={15} /> {address}</a>{item.sales.length === 0 && <span className="quiet"> (260’s usual address here)</span>}</p>}
        <p className="flags">
          {isNew && <span className="sticker inline">New</span>}
          {unannounced && <span className="sticker inline">Not on 260’s schedule yet</span>}
          <span className="quiet">{added(pass.addedAt)}{pass.members ? '' : ', not an Inner Circle pass'}</span>
        </p>
      </div>
      <div>
        {windows.map((w) => (
          <div key={`${w.kind}${w.start}${w.end}`} className="window">
            <span className="kind">{w.kind}</span><strong>{dates(w)}</strong>
            {compact ? null : (
              <details>
                <summary>{w.open === 0 ? 'All time slots taken' : `${w.open} of ${w.slots.length} time slots open`}</summary>
                <div className="size-grid">{w.slots.map((s) => s.available
                  ? <a key={s.variantId} className="chip" href={passUrl(pass, s)} target="_blank" rel="noopener noreferrer">{s.time || 'Any time'}</a>
                  : <span key={s.variantId} className="chip full">{s.time}<span className="visually-hidden">, taken</span></span>)}</div>
              </details>
            )}
          </div>
        ))}
      </div>
      <a className={item.open ? 'button' : 'button plain'} href={passUrl(pass)} target="_blank" rel="noopener noreferrer" aria-label={`${item.open ? 'Get pass' : 'See pass'}: ${pass.name}, ${place}`}>{item.open ? 'Get pass' : 'See pass'}</a>
    </article>
  );
}
