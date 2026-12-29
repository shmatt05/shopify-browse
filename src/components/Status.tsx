import { useEffect, useState } from 'react';
import { refreshCatalog, stopLoading, type CatalogState } from '../app/catalogs';
import { ago } from '../app/format';
import { STORE_260 } from '../lib/normalize';
import { storeLabel } from '../lib/store';
import { Icon } from './Icon';

/** Explains, in plain words, why a load stopped. */
export function stopMessage(state: CatalogState, domain: string): { title: string; body: string } | null {
  const hint = domain.endsWith('.myshopify.com') ? '' : ' Its .myshopify.com address may work better.';
  switch (state.reason) {
    case 'blocked': return { title: 'The store is refusing requests', body: `This usually passes after a while, so try again later.${hint}` };
    case 'unreachable': return { title: 'Couldn’t reach the store', body: `You may be offline, or the store may be blocking requests like this for now.${hint}` };
    case 'not-shopify': return { title: 'No Shopify product list at that address', body: `Check the spelling.${hint || ' Some stores also switch their product list off.'}` };
    case 'stopped': return { title: 'Loading stopped', body: 'You stopped it before the end.' };
    default: return null;
  }
}

/** Says how fresh the products are, and offers a refresh. */
export function Freshness({ state, domain }: { state: CatalogState; domain: string }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  const { catalog, loading, loaded } = state;
  if (loading) {
    return (
      <p className="fresh" role="status"><span className="spin" />{catalog ? 'Checking for changes' : 'Loading'}{loaded ? `, ${loaded.toLocaleString()} read` : ''}
        {!catalog && loaded > 0 && domain !== STORE_260 && <button type="button" className="link" onClick={() => stopLoading(domain)}>Stop here</button>}
      </p>
    );
  }
  return (
    <p className="fresh">{catalog && `Updated ${ago(catalog.fetchedAt)}`}
      <button type="button" className="link" onClick={() => void refreshCatalog(domain)}><Icon name="refresh" size={15} /> Refresh</button>
    </p>
  );
}

/** A bar shown when the list on screen isn't complete or current. */
export function Trouble({ state, domain }: { state: CatalogState; domain: string }) {
  const message = stopMessage(state, domain);
  if (!message || !state.catalog || state.loading) return null;
  return (
    <p className="trouble" role="alert"><strong>{message.title}.</strong> {state.catalog.complete
      ? `You’re seeing the copy from ${ago(state.catalog.fetchedAt)}.`
      : `This list is incomplete: only the first ${state.catalog.items.length.toLocaleString()} items loaded.`}</p>
  );
}

/** What to show when there is nothing to show yet. */
export function Waiting({ state, domain }: { state: CatalogState; domain: string }) {
  const message = stopMessage(state, domain);
  if (message && !state.loading) {
    return <div className="empty" role="alert"><h2>{message.title}</h2><p>{message.body}</p><button type="button" className="button" onClick={() => void refreshCatalog(domain)}>Try again</button></div>;
  }
  return <div className="results grid" role="status" aria-label={`Loading ${storeLabel(domain)}`}>{Array.from({ length: 12 }, (_, i) => <div key={i} className="card ghost"><div className="photo" /><i /><i /></div>)}</div>;
}
