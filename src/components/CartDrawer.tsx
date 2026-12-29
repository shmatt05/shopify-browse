import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useOnlineSales } from '../app/schedule';
import { useApp } from '../app/state';
import { copyText, money, plural, sized } from '../app/format';
import { cartCount, cartTotal, checkLines, checkoutUrl, shareUrl, type CartLine } from '../lib/cart';
import { STORE_260 } from '../lib/normalize';
import { storeLabel } from '../lib/store';
import { Dialog } from './Dialog';

export function LineItem({ line, children }: { line: CartLine; children?: React.ReactNode }) {
  return (
    <li className="line">
      {line.image ? <img src={sized(line.image, 160)} alt="" /> : <span className="no-photo" />}
      <div>
        <p className="brand">{line.brand}</p>
        <strong>{line.name}</strong>
        <p className="quiet">{[line.color, line.size].filter(Boolean).join(', ')}</p>
        {children}
      </div>
      <span className="line-price">{money(line.price * line.qty)}</span>
    </li>
  );
}

/** The cart for one store, with tabs when there is more than one. */
export function CartDrawer({ domain }: { domain: string }) {
  const { carts, dispatch, openCart, say } = useApp();
  const { isUpcoming } = useOnlineSales();
  const navigate = useNavigate();
  const { catalog } = useCatalog(domain, domain === STORE_260);
  const lines = carts[domain] ?? [];
  const checked = checkLines(lines, catalog);
  const ready = checked.filter((c) => !c.soldOut).map((c) => c.line);
  const others = Object.keys(carts).filter((d) => d !== domain);
  const saved = ready.reduce((n, l) => n + (l.compareAt ? (l.compareAt - l.price) * l.qty : 0), 0);
  const early = domain === STORE_260 && lines.some((l) => isUpcoming(l.brand));
  const copy = async () => {
    const url = shareUrl(location.origin, domain, lines);
    say(await copyText(url) ? 'Link copied. Send it to a friend.' : 'Couldn’t copy. Open the cart page and copy its address.');
  };
  const shop = domain === STORE_260 ? '/browse' : `/store/${domain}`;
  return (
    <Dialog label="Cart" className="drawer right" onClose={() => openCart(null)}>
      <h2>Cart</h2>
      <p className="quiet">{storeLabel(domain)}{lines.length > 0 && `, ${plural(cartCount(lines), 'item')}`}</p>
      {others.length > 0 && <div className="chips">{others.map((d) => <button key={d} type="button" className="chip" onClick={() => openCart(d)}>{storeLabel(d)} ({cartCount(carts[d]!)})</button>)}</div>}
      {!lines.length
        ? <div className="empty"><p>Nothing here yet.</p><button type="button" className="button" onClick={() => { openCart(null); navigate(shop); }}>Start browsing</button></div>
        : <>
          <ul className="lines">{checked.map(({ line: l, soldOut, oldPrice }) => (
            <LineItem key={l.variantId} line={l}>
              {soldOut && <p><span className="sticker gone inline">Sold out</span></p>}
              {oldPrice !== null && <p className="quiet">{money(oldPrice)} when you added it</p>}
              <div className="qty">
                <button type="button" aria-label={`One fewer ${l.name}`} onClick={() => dispatch({ type: 'setQty', domain, variantId: l.variantId, qty: l.qty - 1 })}>−</button>
                <span aria-label="Quantity">{l.qty}</span>
                <button type="button" aria-label={`One more ${l.name}`} onClick={() => dispatch({ type: 'setQty', domain, variantId: l.variantId, qty: l.qty + 1 })}>+</button>
                <button type="button" className="link" onClick={() => dispatch({ type: 'setQty', domain, variantId: l.variantId, qty: 0 })}>Remove</button>
              </div>
            </LineItem>
          ))}</ul>
          {early && <p className="note">Some of these are from a sale that hasn’t opened. The store may not accept checkout until it does.</p>}
          <footer className="cart-foot sticky-actions">
            <p className="total"><span>Total</span><strong>{money(cartTotal(ready))}</strong></p>
            {ready.length < lines.length && <p className="note">Sold-out items are left out of the total and checkout.</p>}
            {saved > 0 && <p className="quiet">{money(Math.round(saved))} below the original prices. Shipping and tax are added at checkout.</p>}
            <a className="button" aria-disabled={!ready.length} href={ready.length ? checkoutUrl(domain, ready) : undefined} target="_blank" rel="noopener noreferrer">Check out on the store’s site</a>
            <button type="button" className="button plain" onClick={() => void copy()}>Copy link for a friend</button>
            <p className="links"><Link to={shareUrl('', domain, lines)} onClick={() => openCart(null)}>Open as a page</Link>
              <button type="button" className="link" onClick={() => { if (lines.length) { dispatch({ type: 'clear', domain }); say('Cart emptied'); } }}>Empty cart</button></p>
          </footer>
        </>}
    </Dialog>
  );
}
