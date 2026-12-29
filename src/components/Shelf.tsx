import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useOnlineSales } from '../app/schedule';
import { STORE_260 } from '../lib/normalize';
import type { Style } from '../lib/types';
import { StyleCard } from './StyleCard';

/** A row of cards that scrolls sideways, with a link to the full list. */
export function Shelf({ title, note, to, styles, onOpen }: { title: ReactNode; note?: string; to: string; styles: Style[]; onOpen: (id: string) => void }) {
  const { saleFor, isUpcoming } = useOnlineSales();
  if (!styles.length) return null;
  return (
    <section className="shelf">
      <header><h2>{title}</h2>{note && <p className="quiet">{note}</p>}<Link to={to}>See all</Link></header>
      <div className="shelf-row" tabIndex={0} role="group" aria-label={typeof title === 'string' ? title : undefined}>
        {styles.map((s) => <StyleCard key={s.key} style={s} domain={STORE_260} onOpen={onOpen} opens={isUpcoming(s.lead.brand) ? saleFor(s.lead.brand) : null} />)}
      </div>
    </section>
  );
}
