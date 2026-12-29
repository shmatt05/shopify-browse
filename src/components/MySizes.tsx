import { useMemo } from 'react';
import { useApp } from '../app/state';
import type { Colorway } from '../lib/types';
import { sizeKeyInfo } from '../lib/taxonomy';
import { Dialog } from './Dialog';
import { SizeGrid } from './FilterPanel';

/** Lets the visitor pick their sizes once for the whole app. */
export function MySizes({ items, onClose, onApply }: { items: Colorway[]; onClose: () => void; onApply?: () => void }) {
  const { prefs, setPrefs } = useApp();
  const options = useMemo(() => {
    const keys = new Set(prefs.mySizes);
    for (const c of items) for (const v of c.variants) v.size?.keys.forEach((k) => keys.add(k));
    return [...keys].sort((a, b) => sizeKeyInfo(a).order - sizeKeyInfo(b).order).map((value) => ({ value }));
    // Options stay put while picking.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  const flip = (key: string) => setPrefs({ mySizes: prefs.mySizes.includes(key) ? prefs.mySizes.filter((k) => k !== key) : [...prefs.mySizes, key] });
  return (
    <Dialog label="My sizes" className="sheet" onClose={onClose}>
      <h2>My sizes</h2>
      <p className="quiet">Pick every size you’d wear. One-size items always stay visible.</p>
      <SizeGrid options={options} picked={prefs.mySizes} onToggle={flip} />
      <div className="actions sticky-actions">
        <button type="button" className="button" disabled={!prefs.mySizes.length} onClick={() => { onApply?.(); onClose(); }}>{onApply ? 'Show my sizes' : 'Done'}</button>
        {prefs.mySizes.length > 0 && <button type="button" className="link" onClick={() => setPrefs({ mySizes: [] })}>Clear</button>}
      </div>
    </Dialog>
  );
}
