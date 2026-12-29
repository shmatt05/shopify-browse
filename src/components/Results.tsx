import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useOnlineSales } from '../app/schedule';
import { STORE_260 } from '../lib/normalize';
import type { Style } from '../lib/types';
import type { View } from '../app/state';
import { StyleCard } from './StyleCard';

const BATCH = 48;
/** Remembers how far each list was scrolled, so Back returns to the same place. */
const depths = new Map<string, number>();

/** Opens an item by putting it in the URL, so Back closes it and the link can be shared. */
export function useItemParam() {
  const [params, setParams] = useSearchParams();
  const open = useCallback((id: string) => setParams((p) => { p.set('item', id); return p; }, { preventScrollReset: true }), [setParams]);
  const swap = useCallback((id: string) => setParams((p) => { p.set('item', id); return p; }, { preventScrollReset: true, replace: true }), [setParams]);
  const close = useCallback(() => setParams((p) => { p.delete('item'); return p; }, { preventScrollReset: true, replace: true }), [setParams]);
  return { id: params.get('item'), open, swap, close };
}

/** Draws cards in batches as they come into view. */
export function Results({ styles, domain, view, listKey, onOpen }: { styles: Style[]; domain: string; view: View; listKey: string; onOpen: (id: string) => void }) {
  const [depth, setDepth] = useState({ key: listKey, count: depths.get(listKey) ?? BATCH });
  const count = depth.key === listKey ? depth.count : depths.get(listKey) ?? BATCH;
  const end = useRef<HTMLDivElement>(null);
  const { saleFor, isUpcoming } = useOnlineSales();
  const more = count < styles.length;
  useEffect(() => {
    if (!more || !end.current) return;
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      depths.set(listKey, count + BATCH);
      setDepth({ key: listKey, count: count + BATCH });
    }, { rootMargin: '1200px' });
    watcher.observe(end.current);
    return () => watcher.disconnect();
  }, [more, count, listKey]);
  return (
    <>
      <div className={`results ${view}`}>
        {styles.slice(0, count).map((s) => (
          <StyleCard key={s.key} style={s} domain={domain} onOpen={onOpen} wide={view === 'large'} layout={view === 'list' ? 'row' : 'card'}
            opens={domain === STORE_260 && isUpcoming(s.lead.brand) ? saleFor(s.lead.brand) : null} />
        ))}
      </div>
      {more && <div ref={end} className="more-below" aria-hidden="true" />}
    </>
  );
}
