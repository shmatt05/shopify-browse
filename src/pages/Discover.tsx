import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useOnlineSales, useSchedule } from '../app/schedule';
import { useApp } from '../app/state';
import { day, money, plural, sized } from '../app/format';
import { SaleRow } from '../components/SaleRow';
import { Icon } from '../components/Icon';
import { MySizes } from '../components/MySizes';
import { PassRow } from '../components/PassRow';
import { QuickView } from '../components/QuickView';
import { useItemParam } from '../components/Results';
import { Shelf } from '../components/Shelf';
import { Freshness, Trouble, Waiting } from '../components/Status';
import { MARKETS, groupSales } from '../lib/events';
import { EMPTY_FILTERS, browse, filtersToParams, type Filters } from '../lib/filters';
import { openPasses, sortPasses } from '../lib/passes';
import { STORE_260 } from '../lib/normalize';
import { summarizeBrands, summarizeCategories, type BrandSummary } from '../lib/summary';
import type { Department } from '../lib/types';

const to = (f: Partial<Filters>) => `/browse?${filtersToParams(f)}`;

function SaleTile({ brand, lead }: { brand: BrandSummary; lead: boolean }) {
  const { saleFor, isUpcoming, isUnannounced } = useOnlineSales();
  const sale = saleFor(brand.brand);
  const soon = isUpcoming(brand.brand);
  return (
    <Link className={`sale-tile${lead ? ' lead' : ''}${soon ? ' soon' : ''}`} to={to({ brands: [brand.brand] })}>
      <span className="tile-photos">{brand.photos.map((src) => <img key={src} src={sized(src, lead ? 600 : 400)} alt="" loading="lazy" />)}</span>
      <span className="tile-text">
        <strong>{brand.brand}</strong>
        <span>{plural(brand.styles, 'style')} from {money(brand.from)}{brand.typicalDiscount > 0 && `, mostly ${brand.typicalDiscount}% off`}</span>
        <span className="when">{isUnannounced(brand.brand) ? `Not on 260’s schedule yet, added ${day(brand.addedOn, 'short')}` : soon ? `Opens ${sale?.start ? day(sale.start) : 'soon'}${sale?.opensAt ? `, ${sale.opensAt} ET` : ''}` : sale?.end ? `Ends ${day(sale.end)}` : `Added ${day(brand.addedOn)}`}</span>
      </span>
    </Link>
  );
}

/** The front page: several ways into the same stock. */
export function Discover() {
  const state = useCatalog(STORE_260);
  const { schedule } = useSchedule();
  const { isUpcoming, isUnannounced } = useOnlineSales();
  const { prefs } = useApp();
  const navigate = useNavigate();
  const item = useItemParam();
  const [query, setQuery] = useState('');
  const [picking, setPicking] = useState(false);
  const [department, setDepartment] = useState<Department>('Women');
  useEffect(() => { document.title = '260 Browser'; }, []);

  const items = state.catalog?.items ?? [];
  const brands = useMemo(() => summarizeBrands(items), [items]);
  const open = brands.filter((b) => !isUpcoming(b.brand));
  const soon = brands.filter((b) => isUpcoming(b.brand)).sort((a, b) => Number(isUnannounced(b.brand)) - Number(isUnannounced(a.brand)));
  const categories = useMemo(() => summarizeCategories(items, department, isUpcoming), [items, department, isUpcoming]);
  const shelf = useMemo(() => {
    const pick = (f: Partial<Filters>) => browse(items, { ...EMPTY_FILTERS, status: 'open', ...f }, { mySizes: prefs.mySizes, isUpcoming }).slice(0, 14);
    return { mine: prefs.mySizes.length ? pick({ mySizes: true }) : [], deals: pick({ minDiscount: 70 }), cheap: pick({ max: 25 }), fresh: pick({ sort: 'newest' }) };
  }, [items, prefs.mySizes, isUpcoming]);
  const latestPasses = useMemo(() => sortPasses(openPasses(state.catalog?.passes ?? [], schedule?.sales ?? [], new Date()).filter((p) => p.open > 0 && (prefs.city === 'all' || p.market === prefs.city)), 'added').slice(0, 4), [state.catalog, schedule, prefs.city]);
  const inPerson = useMemo(() => {
    const here = (schedule?.sales ?? []).filter((s) => s.kind === 'in-person' && (prefs.city === 'all' || s.market === prefs.city));
    const { live, upcoming } = groupSales(here, new Date());
    return [...live.slice(0, 3), ...upcoming.slice(0, 3)];
  }, [schedule, prefs.city]);

  return (
    <main className="discover">
      <header className="page-head">
        <h1>What’s on at 260</h1>
        <Freshness state={state} domain={STORE_260} />
      </header>
      <Trouble state={state} domain={STORE_260} />
      <form className="search big" role="search" onSubmit={(e) => { e.preventDefault(); navigate(to({ q: query.trim() })); }}>
        <Icon name="search" /><input type="search" aria-label="Search everything" placeholder="Try “black puffer” or “silk dress”" value={query} onChange={(e) => setQuery(e.target.value)} /><button type="submit" className="button">Search</button>
      </form>
      {!state.catalog ? <Waiting state={state} domain={STORE_260} /> : <>
        <section>
          <header className="section-head"><h2>Online sales open now</h2><Link to={to({ status: 'open' })}>Browse all of them</Link></header>
          <div className="sale-tiles">{open.map((b, i) => <SaleTile key={b.brand} brand={b} lead={i === 0} />)}</div>
        </section>
        {latestPasses.length > 0 && (
          <section>
            <header className="section-head"><h2>Latest passes</h2><Link to="/passes">All passes</Link></header>
            <div className="pass-list short">{latestPasses.map((p) => <PassRow key={p.pass.id} item={p} compact />)}</div>
          </section>
        )}
        {soon.length > 0 && (
          <section>
            <header className="section-head"><h2>Opening soon, already browsable</h2><Link to={to({ status: 'soon' })}>Preview all</Link></header>
            <div className="sale-tiles">{soon.map((b) => <SaleTile key={b.brand} brand={b} lead={false} />)}</div>
          </section>
        )}
        {shelf.mine.length > 0
          ? <Shelf title="In your sizes" to={to({ mySizes: true, status: 'open' })} styles={shelf.mine} onOpen={item.open} />
          : <section className="size-prompt"><p><strong>See only what fits.</strong> Pick your sizes once and use them everywhere.</p><button type="button" className="button" onClick={() => setPicking(true)}>Choose my sizes</button></section>}
        <section>
          <header className="section-head"><h2>Shop by category</h2>
            <div className="tabs" role="group" aria-label="Department">{(['Women', 'Men', 'Kids'] as const).map((d) => <button key={d} type="button" className="chip" aria-pressed={d === department} onClick={() => setDepartment(d)}>{d}</button>)}</div>
          </header>
          <div className="category-tiles">{categories.map((c) => (
            <Link key={c.category} to={to({ departments: [department], categories: [c.category] })}><img src={sized(c.photo, 360)} alt="" loading="lazy" /><strong>{c.category}</strong><small>{plural(c.styles, 'style')}</small></Link>
          ))}</div>
        </section>
        <section>
          <header className="section-head"><h2>Shop by price</h2></header>
          <div className="price-tags">{[10, 25, 50, 100].map((max) => <Link key={max} to={to({ max, status: 'open' })}><small>Under</small>${max}</Link>)}</div>
        </section>
        <Shelf title="70% off or more" to={to({ minDiscount: 70, status: 'open' })} styles={shelf.deals} onOpen={item.open} />
        <Shelf title="Under $25" to={to({ max: 25, status: 'open' })} styles={shelf.cheap} onOpen={item.open} />
        <Shelf title="Latest arrivals" to="/new" styles={shelf.fresh} onOpen={item.open} />
      </>}
      {inPerson.length > 0 && (
        <section>
          <header className="section-head"><h2>In person{prefs.city !== 'all' && prefs.city in MARKETS ? ` in ${MARKETS[prefs.city as keyof typeof MARKETS].label}` : ''}</h2><Link to="/events">Full schedule</Link></header>
          <div className="sale-rows">{inPerson.map((s) => <SaleRow key={s.id} sale={s} compact />)}</div>
        </section>
      )}
      {picking && <MySizes items={items} onClose={() => setPicking(false)} />}
      {item.id && state.catalog && <QuickView items={items} id={item.id} domain={STORE_260} onPick={item.swap} onClose={item.close} onBrand={(b) => navigate(to({ brands: [b] }))} />}
    </main>
  );
}
