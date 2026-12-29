import { useEffect, useMemo, useState } from 'react';
import { useOnlineSales } from '../app/schedule';
import { useApp } from '../app/state';
import { day, money, sized } from '../app/format';
import { toLine } from '../lib/cart';
import { saleStatus } from '../lib/events';
import { findSimilar } from '../lib/summary';
import { STORE_260 } from '../lib/normalize';
import type { Colorway } from '../lib/types';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { Price, SaveButton } from './StyleCard';

interface Props { items: Colorway[]; id: string; domain: string; onPick: (id: string) => void; onClose: () => void; onBrand?: (brand: string) => void }

/** Photos, colors and sizes for one style. */
export function QuickView({ items, id, domain, onPick, onClose, onBrand }: Props) {
  const { addToCart, openCart } = useApp();
  const { saleFor, isUpcoming } = useOnlineSales();
  const item = items.find((c) => c.id === id);
  const siblings = useMemo(() => (item ? items.filter((c) => c.styleKey === item.styleKey) : []), [items, item]);
  const similar = useMemo(() => (item ? findSimilar(item, items, 6, domain === STORE_260 ? isUpcoming : () => false) : []), [items, item, domain, isUpcoming]);
  const [photo, setPhoto] = useState(0);
  const [variantId, setVariant] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    setPhoto(0);
    setAdded(false);
    const left = item?.variants.filter((v) => v.available) ?? [];
    setVariant(item?.variants.length === 1 && left.length === 1 ? left[0]!.id : null);
    // A background refresh replaces the item object; only a different item should reset the choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!item) {
    return <Dialog label="Item not found" className="sheet" onClose={onClose}><h2>This one is gone</h2><p>The store no longer lists it.</p></Dialog>;
  }
  const count = item.images.length;
  const step = (by: number) => count && setPhoto((p) => (p + by + count) % count);
  const variant = item.variants.find((v) => v.id === variantId && v.available);
  const sale = saleFor(item.brand);
  const opening = sale && domain === STORE_260 && saleStatus(sale, new Date()) === 'upcoming' ? sale : null;
  return (
    <Dialog label={item.name} className="quick" onClose={onClose}>
      <div className="gallery" onKeyDown={(e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }}>
        <div className="stage">
          {count ? <img src={sized(item.images[photo], 1200)} alt={`${item.name}, photo ${photo + 1} of ${count}`} /> : <span className="no-photo">No photo</span>}
          {count > 1 && <>
            <button type="button" className="icon-button prev" aria-label="Previous photo" onClick={() => step(-1)}><Icon name="prev" /></button>
            <button type="button" className="icon-button next" aria-label="Next photo" onClick={() => step(1)}><Icon name="next" /></button>
          </>}
        </div>
        {count > 1 && <div className="thumbs">{item.images.map((src, i) => (
          <button key={src} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === photo} onClick={() => setPhoto(i)}><img src={sized(src, 120)} alt="" loading="lazy" /></button>
        ))}</div>}
      </div>
      <div className="quick-info">
        <button type="button" className="brand link" disabled={!onBrand} onClick={() => onBrand?.(item.brand)}>{item.brand}</button>
        <h2>{item.name}</h2>
        <Price item={variant ? { price: variant.price, compareAt: variant.compareAt, discount: variant.compareAt ? Math.round((1 - variant.price / variant.compareAt) * 100) : 0 } : item} />
        {opening && <p className="note">This sale opens {day(opening.start!)}{opening.opensAt ? ` at ${opening.opensAt} ET` : ''}. The store may not accept checkout before then.</p>}
        {(item.color || siblings.length > 1) && (
          <section>
            <h3>Color <span className="quiet">{item.color}</span></h3>
            {siblings.length > 1 && <div className="color-photos">{siblings.map((c) => (
              <button key={c.id} type="button" title={c.color} aria-label={`${c.color}${c.inStock ? '' : ', sold out'}`} aria-pressed={c.id === item.id} className={c.inStock ? '' : 'gone'} onClick={() => onPick(c.id)}>
                <img src={sized(c.images[0], 120)} alt="" loading="lazy" />
              </button>
            ))}</div>}
          </section>
        )}
        <section>
          <h3>{item.variants.some((v) => v.size) ? 'Size' : 'Options'}</h3>
          <div className="size-grid">{item.variants.map((v) => (
            <button key={v.id} type="button" className="chip big" disabled={!v.available} aria-pressed={v.id === variantId} aria-label={v.available ? v.label : `${v.label}, sold out`} onClick={() => { setVariant(v.id); setAdded(false); }}>{v.label}</button>
          ))}</div>
        </section>
        <div className="actions">
          {added
            ? <button type="button" className="button" onClick={() => { onClose(); openCart(domain); }}>View cart</button>
            : <button type="button" className="button" disabled={!variant} onClick={() => { if (variant) { addToCart(domain, toLine(item, variant)); setAdded(true); } }}>
              {!item.inStock ? 'Sold out' : variant ? 'Add to cart' : 'Pick a size'}
            </button>}
          <SaveButton domain={domain} item={item} />
        </div>
        <a className="link" href={`https://${domain}/products/${item.handle}`} target="_blank" rel="noopener noreferrer">See it on the store’s site <Icon name="out" size={15} /></a>
        {similar.length > 0 && <section><h3>More like this</h3><div className="similar">{similar.map((c) => (
          <button key={c.id} type="button" onClick={() => onPick(c.id)}><img src={sized(c.images[0], 200)} alt="" loading="lazy" /><span>{c.name}</span><strong>{money(c.price)}</strong></button>
        ))}</div></section>}
      </div>
    </Dialog>
  );
}
