import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useApp } from '../app/state';
import { money, sized } from '../app/format';
import { Icon } from '../components/Icon';
import { QuickView } from '../components/QuickView';
import { useItemParam } from '../components/Results';
import { sizesLeft } from '../components/StyleCard';
import { STORE_260 } from '../lib/normalize';
import { storeLabel } from '../lib/store';

/** Hearted items, with what has changed since. */
export function Saved() {
  const { saved, toggleSaved } = useApp();
  const { catalog } = useCatalog(STORE_260);
  const item = useItemParam();
  useEffect(() => { document.title = 'Saved · 260 Browser'; }, []);
  const live = new Map((catalog?.items ?? []).map((c) => [c.id, c]));
  return (
    <main>
      <h1>Saved</h1>
      {!saved.length ? <div className="empty"><h2>Nothing saved yet</h2><p>Tap the heart on anything you like and it will wait here, on this device.</p><Link className="button" to="/browse">Browse everything</Link></div> : (
        <div className="results grid">{saved.map((s) => {
          const now = s.domain === STORE_260 ? live.get(s.id) : undefined;
          const checked = s.domain === STORE_260 && catalog?.complete;
          const status = now ? (now.inStock ? sizesLeft(now).slice(0, 7).join('  ') || 'In stock' : 'Sold out') : checked ? 'No longer listed' : s.domain === STORE_260 ? 'Not checked yet' : storeLabel(s.domain);
          return (
            <article key={s.domain + s.id} className="card">
              <div className="photo">{s.image ? <img src={sized(s.image, 480)} alt="" loading="lazy" /> : <span className="no-photo">No photo</span>}{((now && !now.inStock) || (!now && checked)) && <span className="sticker gone">{now ? 'Sold out' : 'Gone'}</span>}</div>
              <button type="button" className="icon-button save" aria-pressed="true" aria-label={`Remove ${s.name}`} onClick={() => toggleSaved(s.domain, s)}><Icon name="heart" filled /></button>
              <div className="card-text">
                <p className="brand">{s.brand}</p>
                <h3>{now ? <button type="button" className="cover" onClick={() => item.open(s.id)}>{s.name}</button> : s.domain !== STORE_260 ? <Link className="cover" to={`/store/${s.domain}?item=${s.id}&stock=all`}>{s.name}</Link> : s.name}</h3>
                <span className="price"><strong>{money(now?.price ?? s.price)}</strong>{now && now.price < s.price && <em>was {money(s.price)} when saved</em>}</span>
                <p className="quiet">{s.color}</p><p className="sizes">{status}</p>
              </div>
            </article>
          );
        })}</div>
      )}
      {item.id && catalog && <QuickView items={catalog.items} id={item.id} domain={STORE_260} onPick={item.swap} onClose={item.close} />}
    </main>
  );
}
