import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../app/state';
import { Icon } from '../components/Icon';
import { STORE_260 } from '../lib/normalize';
import { parseStoreAddress, storeLabel } from '../lib/store';
import { Browse } from './Browse';
import { NotFound } from './NotFound';

/** Opens any Shopify store by address. */
export function Stores() {
  const { prefs, setPrefs } = useApp();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  useEffect(() => { document.title = 'Other stores · 260 Browser'; }, []);
  return (
    <main className="narrow stores">
      <h1>Open any Shopify store</h1>
      <p>Paste its .myshopify.com address. The store’s name on its own works too, and so do many public addresses.</p>
      <form className="search big" onSubmit={(e) => {
        e.preventDefault();
        const domain = parseStoreAddress(text);
        setBad(!domain);
        if (domain) navigate(domain === STORE_260 ? '/browse' : `/store/${domain}`);
      }}>
        <Icon name="search" />
        <input id="store-address" aria-label="Store address" aria-invalid={bad} aria-describedby={bad ? 'store-error' : undefined} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="some-store.myshopify.com" value={text} onChange={(e) => { setText(e.target.value); setBad(false); }} />
        <button type="submit" className="button">Open</button>
      </form>
      {bad && <p id="store-error" className="trouble" role="alert">That doesn’t look like a store address. Try something like some-store.myshopify.com.</p>}
      {prefs.stores.length > 0 && (
        <section>
          <h2>Opened before</h2>
          <ul className="recent">{prefs.stores.map((d) => (
            <li key={d}><Link to={`/store/${d}`}><strong>{storeLabel(d)}</strong><small>{d}</small></Link>
              <button type="button" className="icon-button" aria-label={`Forget ${d}`} onClick={() => setPrefs({ stores: prefs.stores.filter((s) => s !== d) })}><Icon name="close" size={16} /></button></li>
          ))}</ul>
        </section>
      )}
    </main>
  );
}

function Opened({ domain }: { domain: string }) {
  const { prefs, setPrefs } = useApp();
  useEffect(() => {
    if (prefs.stores[0] !== domain) setPrefs({ stores: [domain, ...prefs.stores.filter((s) => s !== domain)].slice(0, 20) });
    // Only when a different store opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain]);
  return <Browse key={domain} domain={domain} />;
}

export function Store() {
  const domain = parseStoreAddress(useParams().domain ?? '');
  if (domain === STORE_260) return <Navigate to="/browse" replace />;
  return domain ? <Opened domain={domain} /> : <NotFound />;
}
