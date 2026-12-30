import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCatalog } from '../app/catalogs';
import { useOnlineSales } from '../app/schedule';
import { useApp, type View } from '../app/state';
import { day, money, plural } from '../app/format';
import { Dialog } from '../components/Dialog';
import { FilterPanel } from '../components/FilterPanel';
import { Icon } from '../components/Icon';
import { MySizes } from '../components/MySizes';
import { QuickView } from '../components/QuickView';
import { Results, useItemParam } from '../components/Results';
import { Freshness, Trouble, Waiting } from '../components/Status';
import { saleStatus } from '../lib/events';
import { exportPage } from '../lib/export';
import { EMPTY_FILTERS, browse, facetCounts, filtersToParams, paramsToFilters, type Filters, type SortKey } from '../lib/filters';
import { STORE_260 } from '../lib/normalize';
import { storeLabel } from '../lib/store';
import { sizeKeyInfo } from '../lib/taxonomy';

const SORT_LABELS: Record<SortKey, string> = {
  mix: 'Mixed', newest: 'Newest', 'price-asc': 'Price, low to high', 'price-desc': 'Price, high to low', discount: 'Biggest markdown', name: 'Name',
};
const VIEWS: [View, string][] = [['large', 'Large photos'], ['grid', 'Grid'], ['list', 'List']];

/** Lists what is switched on, each with a way to switch it off. */
function activeChips(f: Filters): { label: string; off: Partial<Filters> }[] {
  const lists = (['departments', 'categories', 'brands', 'types', 'sizes', 'colors'] as const).flatMap((group) =>
    f[group].map((v) => ({ label: group === 'sizes' ? `Size ${sizeKeyInfo(v).label}` : v, off: { [group]: f[group].filter((x) => x !== v) } })));
  const price = f.min !== null || f.max !== null
    ? [{ label: f.min === null ? `Under ${money(f.max!)}` : f.max === null ? `${money(f.min)} and up` : `${money(f.min)} to ${money(f.max)}`, off: { min: null, max: null } }] : [];
  return [
    ...(f.status ? [{ label: f.status === 'open' ? 'Open now' : 'Opening soon', off: { status: null } }] : []),
    ...lists, ...price,
    ...(f.minDiscount !== null ? [{ label: `${f.minDiscount}% off or more`, off: { minDiscount: null } }] : []),
    ...(f.mySizes ? [{ label: 'My sizes', off: { mySizes: false } }] : []),
    ...(f.inStock ? [] : [{ label: 'Including sold out', off: { inStock: true } }]),
  ];
}

/** The full catalog with every filter. Used for 260 and for any other store. */
export function Browse({ domain = STORE_260 }: { domain?: string }) {
  const state = useCatalog(domain);
  const { prefs, setPrefs, say } = useApp();
  const online = useOnlineSales();
  const [params, setParams] = useSearchParams();
  const item = useItemParam();
  const [panel, setPanel] = useState<'filters' | 'sizes' | null>(null);
  const is260 = domain === STORE_260;

  const itemless = useMemo(() => { const p = new URLSearchParams(params); p.delete('item'); return p.toString(); }, [params]);
  const filters = useMemo(() => paramsToFilters(new URLSearchParams(itemless)), [itemless]);
  const [query, setQuery] = useState(filters.q);
  useEffect(() => setQuery(filters.q), [filters.q]);
  const change = (next: Partial<Filters>, replace = false) => setParams(filtersToParams({ ...filters, q: query, ...next }), { replace, preventScrollReset: replace, flushSync: true });
  useEffect(() => {
    if (query === filters.q) return;
    const timer = setTimeout(() => change({ q: query }, true), 250);
    return () => clearTimeout(timer);
  });

  const items = state.catalog?.items ?? [];
  const slow = useDeferredValue(filters);
  const context = useMemo(() => ({ mySizes: prefs.mySizes, isUpcoming: is260 ? online.isUpcoming : () => false }), [prefs.mySizes, is260, online.isUpcoming]);
  const styles = useMemo(() => browse(items, slow, context), [items, slow, context]);
  const facets = useMemo(() => facetCounts(items, slow, context), [items, slow, context]);
  const hasUpcoming = useMemo(() => [...new Set(items.map((c) => c.brand))].some(context.isUpcoming), [items, context]);
  const chips = activeChips(filters);
  const clear = () => { setQuery(''); setParams(filtersToParams({ ...EMPTY_FILTERS, sort: filters.sort })); };

  const brand = filters.brands.length === 1 ? filters.brands[0]! : null;
  const sale = brand && is260 ? online.saleFor(brand) : null;
  const heading = brand ?? (filters.categories.length === 1 ? filters.categories[0]! : is260 ? 'Everything' : storeLabel(domain));
  useEffect(() => { document.title = `${heading} · 260 Browser`; }, [heading]);

  const save = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exportPage(styles, domain, `${heading}, ${storeLabel(domain)}`, new Date())], { type: 'text/html' }));
    link.download = `${storeLabel(domain).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toLocaleDateString('en-CA')}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    say(`Saved ${plural(styles.length, 'style')} as a page`);
  };
  const filterPanel = <FilterPanel filters={filters} facets={facets} hasUpcoming={hasUpcoming} onChange={change} onEditSizes={() => setPanel('sizes')} />;

  return (
    <main className="browse">
      <header className="page-head">
        <h1>{heading}</h1>
        {brand && is260 && online.isUnannounced(brand) && <p className="sticker inline">Not on 260’s schedule yet</p>}
        {sale && <p className={saleStatus(sale, new Date()) === 'live' ? 'sticker inline' : 'sticker inline soon'}>
          {saleStatus(sale, new Date()) === 'live' ? (sale.end ? `Ends ${day(sale.end)}` : 'Open now') : `Opens ${sale.start ? day(sale.start) : 'soon'}${sale.opensAt ? `, ${sale.opensAt} ET` : ''}`}
        </p>}
        <Freshness state={state} domain={domain} />
      </header>
      <Trouble state={state} domain={domain} />
      {!state.catalog ? <Waiting state={state} domain={domain} /> : (
        <div className="with-filters">
          <aside aria-label="Filters">{filterPanel}</aside>
          <section aria-label="Items">
            <div className="toolbar">
              <label className="search"><Icon name="search" /><input type="search" aria-label="Search items" placeholder="Search brand, item or color" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
              <button type="button" className="chip filter-button" onClick={() => setPanel('filters')}><Icon name="filter" size={18} /> Filters{chips.length ? ` (${chips.length})` : ''}</button>
              <label className="select"><span className="visually-hidden">Sort by</span>
                <select value={filters.sort} onChange={(e) => change({ sort: e.target.value as SortKey })}>{Object.entries(SORT_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
              </label>
              <div className="views" role="group" aria-label="View">{VIEWS.map(([v, label]) => <button key={v} type="button" className="icon-button" aria-label={label} title={label} aria-pressed={prefs.view === v} onClick={() => setPrefs({ view: v })}><Icon name={v} /></button>)}</div>
            </div>
            {facets.brands.length > 1 && (
              <div className="brand-strip" role="group" aria-label="Brands">{facets.brands.slice(0, 24).map((b) => (
                <button key={b.value} type="button" className="chip" aria-pressed={filters.brands.includes(b.value)}
                  onClick={() => change({ brands: filters.brands.includes(b.value) ? filters.brands.filter((x) => x !== b.value) : [...filters.brands, b.value] })}>{b.value} <small>{b.count}</small></button>
              ))}</div>
            )}
            <div className="chips">
              <p role="status">{plural(styles.length, 'style')}</p>
              {chips.map((c) => <button key={c.label} type="button" className="chip on" onClick={() => change(c.off)} aria-label={`Remove ${c.label}`}>{c.label} <Icon name="close" size={14} /></button>)}
              {(chips.length > 0 || filters.q) && <button type="button" className="link" onClick={clear}>Clear all</button>}
              {styles.length > 0 && <button type="button" className="link export" onClick={save}>Save as a page</button>}
            </div>
            {styles.length
              ? <Results styles={styles} domain={domain} view={prefs.view} listKey={`${domain}?${itemless}`} onOpen={item.open} />
              : <div className="empty"><h2>Nothing matches all of that</h2><p>Try removing a filter.</p><button type="button" className="button" onClick={clear}>Clear all filters</button></div>}
          </section>
        </div>
      )}
      {panel === 'filters' && <Dialog label="Filters" className="drawer" onClose={() => setPanel(null)}><h2>Filters</h2>{filterPanel}<div className="actions sticky-actions"><button type="button" className="button" onClick={() => setPanel(null)}>Show {plural(styles.length, 'style')}</button></div></Dialog>}
      {panel === 'sizes' && <MySizes items={items} onClose={() => setPanel(null)} onApply={() => change({ mySizes: true })} />}
      {item.id && state.catalog && <QuickView items={items} id={item.id} domain={domain} onPick={item.swap} onClose={item.close} onBrand={(b) => setParams(filtersToParams({ brands: [b] }))} />}
    </main>
  );
}
