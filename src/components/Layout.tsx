import { useEffect, useMemo, useRef } from 'react';
import { NavLink, Outlet, ScrollRestoration, useMatch } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useSchedule } from '../app/schedule';
import { useApp } from '../app/state';
import { cartCount } from '../lib/cart';
import { STORE_260 } from '../lib/normalize';
import { newPassIds, openPasses } from '../lib/passes';
import { parseStoreAddress } from '../lib/store';
import { CartDrawer } from './CartDrawer';
import { Icon, type IconName } from './Icon';

const LINKS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Discover', icon: 'home' }, { to: '/browse', label: 'Browse', icon: 'grid' }, { to: '/new', label: 'New in', icon: 'spark' },
  { to: '/passes', label: 'Passes', icon: 'ticket' }, { to: '/events', label: 'Events', icon: 'calendar' }, { to: '/saved', label: 'Saved', icon: 'heart' },
];

/** Header, page, bottom tabs on phones, and the cart. */
export function Layout() {
  const { carts, cartOpen, openCart, toast, seenPasses } = useApp();
  const { catalog } = useCatalog(STORE_260, false);
  const { schedule } = useSchedule();
  const fresh = useMemo(() => {
    const open = openPasses(catalog?.passes ?? [], schedule?.sales ?? [], new Date()).map((p) => p.pass);
    return newPassIds(open, seenPasses, new Date()).size;
  }, [catalog, schedule, seenPasses]);
  const store = useMatch('/store/:domain');
  const here = (store && parseStoreAddress(store.params.domain ?? '')) || STORE_260;
  const count = cartCount(carts[here] ?? []);
  const toastRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // Popovers sit above open dialogs, so the message is readable from the cart too.
    const el = toastRef.current;
    if (!toast || !el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }, [toast]);
  const show = carts[here] ? here : Object.keys(carts)[0] ?? here;
  return (
    <>
      <a className="skip" href="#page">Skip to content</a>
      <header className="top">
        <NavLink to="/" className="logo" aria-label="260 Browser, home"><b>260</b> Browser</NavLink>
        <nav aria-label="Main">
          {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'}><Icon name={l.icon} size={22} /><span>{l.label}{l.to === '/passes' && fresh > 0 && <b className="count" aria-label={`${fresh} new`}>{fresh}</b>}</span></NavLink>)}
        </nav>
        <NavLink to="/store" className="other">Other stores</NavLink>
        <button type="button" className="cart-button" onClick={() => openCart(show)} aria-label={`Cart, ${count} items`}><Icon name="cart" size={22} />{count > 0 && <b>{count}</b>}</button>
      </header>
      <div id="page"><Outlet /></div>
      <footer className="foot"><p>A personal tool. Not run by 260 Sample Sale. Stock and prices come from the stores and change constantly.</p></footer>
      {cartOpen && <CartDrawer key={cartOpen} domain={cartOpen} />}
      <p ref={toastRef} popover="manual" className={`toast${toast ? ' on' : ''}`} role="status">{toast}</p>
      <ScrollRestoration />
    </>
  );
}
