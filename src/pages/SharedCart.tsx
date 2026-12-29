import { useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useApp } from '../app/state';
import { money, plural } from '../app/format';
import { LineItem } from '../components/CartDrawer';
import { Freshness, stopMessage } from '../components/Status';
import { cartTotal, checkoutUrl, parseSharedCart, resolveSharedCart, type CartLine } from '../lib/cart';
import { parseStoreAddress, storeLabel } from '../lib/store';
import { NotFound } from './NotFound';

function Cart({ domain }: { domain: string }) {
  const [params] = useSearchParams();
  const state = useCatalog(domain);
  const { dispatch, openCart, say } = useApp();
  useEffect(() => { document.title = 'Shared cart · 260 Browser'; }, []);
  const wanted = useMemo(() => parseSharedCart(params.get('items')), [params]);
  const rows = useMemo(() => resolveSharedCart(wanted, state.catalog?.items ?? []), [wanted, state.catalog]);
  const ready = rows.flatMap((r): CartLine[] => (r.status === 'available' ? [r.line] : []));
  const missing = rows.filter((r) => r.status === 'missing').length;
  const problem = !state.loading ? stopMessage(state, domain) : null;
  if (!wanted.length) return <main className="narrow"><h1>This cart link is empty</h1><p>Ask for the link again. It may have been cut short when it was sent.</p></main>;
  return (
    <main className="narrow">
      <header className="page-head"><h1>Shared cart</h1><Freshness state={state} domain={domain} /></header>
      <p>{plural(wanted.length, 'item')} from {storeLabel(domain)}, with today’s prices and stock.</p>
      {!state.catalog
        ? problem
          ? <div className="empty" role="alert"><h2>{problem.title}</h2><p>{problem.body} You can still open the cart on the store’s own site.</p><a className="button" href={checkoutUrl(domain, wanted)} target="_blank" rel="noopener noreferrer">Open on the store’s site</a></div>
          : <p role="status">Looking up the items</p>
        : <>
          <ul className="lines">{rows.map((r) => r.status === 'missing' ? null : (
            <LineItem key={r.line.variantId} line={r.line}><p>{r.status === 'sold-out' ? <span className="sticker gone inline">Sold out</span> : r.line.qty > 1 ? `Quantity ${r.line.qty}` : null}</p></LineItem>
          ))}</ul>
          {missing > 0 && <p className="note">{state.catalog.complete ? `${plural(missing, 'item')} in this cart ${missing === 1 ? 'is' : 'are'} no longer listed.` : `${plural(missing, 'item')} couldn’t be checked because the store’s list didn’t fully load.`}</p>}
          <p className="total"><span>Total for what’s left</span><strong>{money(cartTotal(ready))}</strong></p>
          <div className="actions">
            <a className="button" aria-disabled={!ready.length} href={ready.length ? checkoutUrl(domain, ready) : undefined} target="_blank" rel="noopener noreferrer">Check out on the store’s site</a>
            <button type="button" className="button plain" disabled={!ready.length} onClick={() => { dispatch({ type: 'merge', domain, lines: ready }); say(`Added ${plural(ready.length, 'item')} to your cart`); openCart(domain); }}>Add these to my cart</button>
          </div>
        </>}
    </main>
  );
}

/** A cart somebody sent as a link. */
export function SharedCart() {
  const domain = parseStoreAddress(useParams().domain ?? '');
  return domain ? <Cart domain={domain} /> : <NotFound />;
}
