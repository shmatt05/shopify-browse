import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useSchedule } from '../app/schedule';
import { useApp, type SeenPasses } from '../app/state';
import { plural } from '../app/format';
import { PassRow } from '../components/PassRow';
import { Freshness, Trouble, Waiting } from '../components/Status';
import { MARKETS } from '../lib/events';
import { STORE_260 } from '../lib/normalize';
import { newPassIds, openPasses, sortPasses, type PassSort } from '../lib/passes';

/** Every pass you can still get, with the latest finds first. */
export function Passes() {
  const state = useCatalog(STORE_260);
  const { schedule } = useSchedule();
  const { prefs, setPrefs, seenPasses, markPassesSeen } = useApp();
  const [sort, setSort] = useState<PassSort>('added');
  const [vipOnly, setVip] = useState(false);
  const { hash } = useLocation();
  // What was already seen when this page opened, so "New" stays put while reading.
  const before = useRef<SeenPasses>(seenPasses);
  useEffect(() => { document.title = 'Passes · 260 Browser'; }, []);

  const all = useMemo(() => openPasses(state.catalog?.passes ?? [], schedule?.sales ?? [], new Date()), [state.catalog, schedule]);
  const fresh = useMemo(() => newPassIds(all.map((p) => p.pass), before.current, new Date()), [all]);
  useEffect(() => {
    if (all.length && !state.loading) markPassesSeen([...new Set([...(before.current ?? []), ...all.map((p) => p.pass.id)])]);
  }, [all, state.loading, markPassesSeen]);
  useEffect(() => { if (hash && all.length) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash, all.length]);

  const cities = new Set(all.map((p) => p.market));
  const shown = sortPasses(all.filter((p) => (prefs.city === 'all' || p.market === prefs.city) && (!vipOnly || p.windows.some((w) => w.kind !== 'Line pass'))), sort);
  const newHere = shown.filter((p) => fresh.has(p.pass.id)).length;
  return (
    <main className="passes">
      <header className="page-head"><h1>Passes</h1><Freshness state={state} domain={STORE_260} /></header>
      <Trouble state={state} domain={STORE_260} />
      {!state.catalog ? <Waiting state={state} domain={STORE_260} /> : <>
        <div className="pass-tools">
          <div className="chips" role="group" aria-label="City">{[['all', 'All cities'], ...Object.entries(MARKETS).filter(([k]) => cities.has(k as keyof typeof MARKETS) || prefs.city === k).map(([k, m]) => [k, m.label])].map(([key, label]) => (
            <button key={key} type="button" className="chip" aria-pressed={prefs.city === key} onClick={() => setPrefs({ city: key })}>{label}</button>
          ))}</div>
          <div className="chips" role="group" aria-label="Order">{([['added', 'Latest added'], ['soonest', 'Soonest date']] as const).map(([key, label]) => (
            <button key={key} type="button" className="chip" aria-pressed={sort === key} onClick={() => setSort(key)}>{label}</button>
          ))}</div>
          <div className="chips"><button type="button" className="chip" aria-pressed={vipOnly} onClick={() => setVip(!vipOnly)}>VIP and early access only</button></div>
        </div>
        <p role="status" style={{ marginTop: 16 }}><strong>{plural(shown.length, 'pass', 'passes')}</strong>{newHere > 0 && `, ${newHere} new ${before.current ? 'since your last visit' : 'in the last 3 days'}`}</p>
        {shown.length
          ? <div className="pass-list">{shown.map((p) => <PassRow key={p.pass.id} item={p} isNew={fresh.has(p.pass.id)} marked={hash === `#pass-${p.pass.id}`} />)}</div>
          : <div className="empty"><h2>No passes here right now</h2><p>Try another city, or check back. 260 usually lists passes one to three weeks before a sale.</p></div>}
      </>}
    </main>
  );
}
