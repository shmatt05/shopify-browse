import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useOnlineSales } from '../app/schedule';
import { day, plural } from '../app/format';
import { QuickView } from '../components/QuickView';
import { useItemParam } from '../components/Results';
import { Shelf } from '../components/Shelf';
import { Freshness, Trouble, Waiting } from '../components/Status';
import { filtersToParams } from '../lib/filters';
import { STORE_260, groupStyles } from '../lib/normalize';
import { findDrops } from '../lib/summary';

/** Arrivals as they landed: one shelf per brand per day. */
export function New() {
  const state = useCatalog(STORE_260);
  const { isUpcoming } = useOnlineSales();
  const navigate = useNavigate();
  const item = useItemParam();
  const [shown, setShown] = useState(8);
  useEffect(() => { document.title = 'New in · 260 Browser'; }, []);
  const items = state.catalog?.items ?? [];
  const drops = useMemo(() => findDrops(items).map((d) => ({ ...d, styles: groupStyles(d.items) })), [items]);
  return (
    <main className="new">
      <header className="page-head"><h1>New in</h1><Freshness state={state} domain={STORE_260} /></header>
      <Trouble state={state} domain={STORE_260} />
      {!state.catalog ? <Waiting state={state} domain={STORE_260} /> : drops.slice(0, shown).map((d, i) => (
        <div key={d.date + d.brand}>
          {d.date !== drops[i - 1]?.date && <h2 className="drop-day">{day(d.date)}</h2>}
          <Shelf title={d.brand} note={`${plural(d.styles.length, 'style')}${isUpcoming(d.brand) ? ', sale not open yet' : ''}`} to={`/browse?${filtersToParams({ brands: [d.brand], sort: 'newest' })}`} styles={d.styles.slice(0, 14)} onOpen={item.open} />
        </div>
      ))}
      {shown < drops.length && <button type="button" className="button plain" onClick={() => setShown(shown + 8)}>Show earlier arrivals</button>}
      {item.id && state.catalog && <QuickView items={items} id={item.id} domain={STORE_260} onPick={item.swap} onClose={item.close} onBrand={(b) => navigate(`/browse?${filtersToParams({ brands: [b] })}`)} />}
    </main>
  );
}
