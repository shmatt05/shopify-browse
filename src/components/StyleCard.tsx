import { memo, useState } from 'react';
import { useApp } from '../app/state';
import { day, money, sized } from '../app/format';
import type { Sale } from '../lib/events';
import { swatchFor } from '../lib/taxonomy';
import type { Colorway, Style } from '../lib/types';
import { Icon } from './Icon';

/** Things that look wrong when cropped to a tall frame. */
const WHOLE = new Set(['Shoes', 'Bags', 'Accessories']);

/** Sizes somebody can still buy, in store order. */
export const sizesLeft = (c: Colorway) => [...new Set(c.variants.filter((v) => v.available && v.size && !v.size.oneSize).map((v) => v.label))];

export function Price({ item }: { item: Pick<Colorway, 'price' | 'compareAt' | 'discount'> }) {
  return (
    <span className="price">
      <strong>{money(item.price)}</strong>
      {item.compareAt && <><s aria-label={`was ${money(item.compareAt)}`}>{money(item.compareAt)}</s><em>−{item.discount}%</em></>}
    </span>
  );
}

export function SaveButton({ domain, item }: { domain: string; item: Colorway }) {
  const { isSaved, toggleSaved } = useApp();
  const on = isSaved(domain, item.id);
  return (
    <button type="button" className="icon-button save" aria-pressed={on} aria-label={`Save ${item.name}, ${item.color || item.brand}`} onClick={() => toggleSaved(domain, item)}>
      <Icon name="heart" filled={on} />
    </button>
  );
}

interface Props { style: Style; domain: string; onOpen: (id: string) => void; opens?: Sale | null; layout?: 'card' | 'row'; wide?: boolean }

/** One style, with a swatch for each of its colors. */
export const StyleCard = memo(function StyleCard({ style, domain, onOpen, opens, layout = 'card', wide = false }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const item = style.colorways.find((c) => c.id === picked) ?? style.lead;
  const sizes = sizesLeft(item);
  const others = style.colorways.length;
  const width = wide ? 900 : layout === 'row' ? 160 : 480;
  return (
    <article className={layout === 'row' ? 'row' : 'card'}>
      <div className={WHOLE.has(item.category) ? 'photo whole' : 'photo'}>
        {item.images[0]
          ? <img src={sized(item.images[0], width)} alt="" loading="lazy" decoding="async" />
          : <span className="no-photo">No photo</span>}
        {layout === 'card' && item.images[1] && <img className="alt" src={sized(item.images[1], width)} alt="" loading="lazy" decoding="async" />}
        {opens?.start && <span className="sticker">Opens {day(opens.start, 'short')}</span>}
        {!item.inStock && <span className="sticker gone">Sold out</span>}
      </div>
      <SaveButton domain={domain} item={item} />
      <div className="card-text">
        <p className="brand">{item.brand}</p>
        <h3><button type="button" className="cover" onClick={() => onOpen(item.id)}>{item.name}</button></h3>
        <Price item={item} />
        {layout === 'row' && <p className="quiet">{item.color}</p>}
        <p className="sizes">{sizes.length ? sizes.slice(0, 7).join('  ') + (sizes.length > 7 ? '  +' + (sizes.length - 7) : '') : item.inStock ? 'One size' : 'No sizes left'}</p>
        {others > 1 && (
          <div className="swatches" role="group" aria-label={`${others} colors`}>
            {style.colorways.slice(0, 6).map((c) => (
              <button key={c.id} type="button" title={c.color} aria-label={c.color} aria-pressed={c.id === item.id} onClick={() => setPicked(c.id)} onMouseEnter={() => setPicked(c.id)}>
                {c.images[0] ? <img src={sized(c.images[0], 64)} alt="" loading="lazy" /> : <i style={{ background: swatchFor(c.families) }} />}
              </button>
            ))}
            {others > 6 && <button type="button" className="more" onClick={() => onOpen(item.id)}>+{others - 6}</button>}
          </div>
        )}
      </div>
    </article>
  );
});
