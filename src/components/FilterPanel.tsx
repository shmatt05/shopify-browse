import { useState } from 'react';
import { useApp } from '../app/state';
import { plural } from '../app/format';
import type { FacetOption, Facets, Filters, ListGroup } from '../lib/filters';
import { COLOR_SWATCHES, SIZE_GROUP_ORDER, sizeKeyInfo } from '../lib/taxonomy';

interface Props { filters: Filters; facets: Facets; hasUpcoming: boolean; onChange: (change: Partial<Filters>) => void; onEditSizes: () => void }

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

function CheckList({ options, picked, onToggle, limit = 8 }: { options: FacetOption[]; picked: string[]; onToggle: (v: string) => void; limit?: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? options : options.filter((o, i) => i < limit || picked.includes(o.value));
  return (
    <>
      {shown.map((o) => (
        <label key={o.value} className="check">
          <input type="checkbox" checked={picked.includes(o.value)} onChange={() => onToggle(o.value)} />
          <span>{o.value}</span><small>{o.count}</small>
        </label>
      ))}
      {options.length > limit && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${options.length}`}</button>}
    </>
  );
}

const PRICE_STEPS = [25, 50, 100, 200];

/** Size buttons, grouped so a shoe 8 and a dress 8 are never confused. */
export function SizeGrid({ options, picked, onToggle }: { options: { value: string; count?: number }[]; picked: string[]; onToggle: (v: string) => void }) {
  return (
    <>
      {SIZE_GROUP_ORDER.map((group) => {
        const inGroup = options.filter((o) => sizeKeyInfo(o.value).group === group);
        if (!inGroup.length) return null;
        return (
          <div key={group} className="size-group" role="group" aria-label={`${group} sizes`}>
            <p>{group}</p>
            <div className="size-grid">
              {inGroup.map((o) => (
                <button key={o.value} type="button" className="chip" aria-pressed={picked.includes(o.value)} title={o.count === undefined ? undefined : plural(o.count, 'style')} onClick={() => onToggle(o.value)}>
                  {sizeKeyInfo(o.value).label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}

export function FilterPanel({ filters, facets, hasUpcoming, onChange, onEditSizes }: Props) {
  const { prefs } = useApp();
  const [customMin, setMin] = useState('');
  const [customMax, setMax] = useState('');
  const flip = (group: ListGroup) => (value: string) => onChange({ [group]: toggle(filters[group], value) });
  const mine = prefs.mySizes.length;
  const priced = (min: number | null, max: number | null) => ({ 'aria-pressed': filters.min === min && filters.max === max, onClick: () => onChange(filters.min === min && filters.max === max ? { min: null, max: null } : { min, max }) });
  return (
    <div className="filters">
      <div className="toggles">
        <label className="switch"><input type="checkbox" checked={filters.inStock} onChange={(e) => onChange({ inStock: e.target.checked })} /><span>In stock only</span></label>
        <label className="switch">
          <input type="checkbox" checked={filters.mySizes} onChange={(e) => (mine || !e.target.checked ? onChange({ mySizes: e.target.checked }) : onEditSizes())} />
          <span>My sizes</span>
        </label>
        <button type="button" className="link" onClick={onEditSizes}>{mine ? `Edit my sizes: ${prefs.mySizes.map((k) => sizeKeyInfo(k).label).join(', ')}` : 'Choose my sizes'}</button>
      </div>
      {facets.brands.length > 1 && <fieldset><legend>Brand</legend><CheckList options={facets.brands} picked={filters.brands} onToggle={flip('brands')} limit={12} /></fieldset>}
      {hasUpcoming && (
        <fieldset>
          <legend>Sale</legend>
          <div className="size-grid">
            {([['open', 'Open now'], ['soon', 'Opening soon']] as const).map(([value, label]) => (
              <button key={value} type="button" className="chip" aria-pressed={filters.status === value} onClick={() => onChange({ status: filters.status === value ? null : value })}>{label}</button>
            ))}
          </div>
        </fieldset>
      )}
      {facets.departments.length > 1 && <fieldset><legend>Department</legend><CheckList options={facets.departments} picked={filters.departments} onToggle={flip('departments')} /></fieldset>}
      {facets.categories.length > 1 && <fieldset><legend>Category</legend><CheckList options={facets.categories} picked={filters.categories} onToggle={flip('categories')} limit={14} /></fieldset>}
      {facets.sizes.length > 0 && <fieldset><legend>Size</legend><SizeGrid options={facets.sizes} picked={filters.sizes} onToggle={flip('sizes')} /></fieldset>}
      {facets.colors.length > 1 && (
        <fieldset>
          <legend>Color</legend>
          <div className="color-grid">
            {facets.colors.map((o) => (
              <button key={o.value} type="button" aria-pressed={filters.colors.includes(o.value)} title={plural(o.count, 'style')} onClick={() => flip('colors')(o.value)}>
                <i style={{ background: COLOR_SWATCHES[o.value] }} />{o.value}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend>Price</legend>
        <div className="size-grid">
          {PRICE_STEPS.map((max) => <button key={max} type="button" className="chip" {...priced(null, max)}>Under ${max}</button>)}
          <button type="button" className="chip" {...priced(200, null)}>$200 and up</button>
        </div>
        <form className="range" onSubmit={(e) => {
          e.preventDefault();
          const read = (s: string) => { const n = parseFloat(s); return Number.isFinite(n) && n >= 0 ? n : null; };
          onChange({ min: read(customMin), max: read(customMax) });
        }}>
          <input aria-label="Lowest price" inputMode="decimal" placeholder="$ min" value={customMin} onChange={(e) => setMin(e.target.value)} />
          <input aria-label="Highest price" inputMode="decimal" placeholder="$ max" value={customMax} onChange={(e) => setMax(e.target.value)} />
          <button type="submit" className="chip">Set</button>
        </form>
      </fieldset>
      <fieldset>
        <legend>Marked down</legend>
        <div className="size-grid">
          {[50, 60, 70, 80].map((pct) => (
            <button key={pct} type="button" className="chip" aria-pressed={filters.minDiscount === pct} onClick={() => onChange({ minDiscount: filters.minDiscount === pct ? null : pct })}>{pct}% or more</button>
          ))}
        </div>
      </fieldset>
      {facets.types.length > 1 && <details><summary>Exact type</summary><CheckList options={facets.types} picked={filters.types} onToggle={flip('types')} limit={12} /></details>}
    </div>
  );
}
