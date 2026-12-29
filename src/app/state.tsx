import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import { cartReducer, type CartAction, type CartLine, type Carts } from '../lib/cart';
import { isCarts, isStrings, readJson, writeJson } from '../lib/storage';
import type { Colorway } from '../lib/types';

export interface SavedItem { domain: string; id: string; name: string; brand: string; color: string; price: number; image: string | null; handle: string }
/** Passes already looked at, so new ones stand out. Null until the first visit. */
export type SeenPasses = number[] | null;
export type View = 'large' | 'grid' | 'list';
interface Prefs { mySizes: string[]; city: string; view: View; stores: string[] }

const KEYS = { carts: 'sb:carts', saved: 'sb:saved', prefs: 'sb:prefs', passes: 'sb:passes' };
const isIds = (v: unknown): v is SeenPasses => Array.isArray(v) && v.every((n) => typeof n === 'number');
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isSaved = (v: unknown): v is SavedItem[] => Array.isArray(v) && v.every((s) => isRecord(s) && typeof s.id === 'string' && typeof s.domain === 'string' && typeof s.name === 'string' && typeof s.price === 'number');

function readPrefs(): Prefs {
  const raw = readJson(KEYS.prefs, {}, isRecord);
  return {
    mySizes: isStrings(raw.mySizes) ? raw.mySizes : [],
    city: typeof raw.city === 'string' ? raw.city : 'all',
    view: raw.view === 'large' || raw.view === 'list' ? raw.view : 'grid',
    stores: isStrings(raw.stores) ? raw.stores : [],
  };
}

interface AppState {
  carts: Carts;
  dispatch: (action: CartAction) => void;
  addToCart: (domain: string, line: CartLine) => void;
  saved: SavedItem[];
  toggleSaved: (domain: string, c: Colorway | SavedItem) => void;
  isSaved: (domain: string, id: string) => boolean;
  prefs: Prefs;
  setPrefs: (change: Partial<Prefs>) => void;
  seenPasses: SeenPasses;
  markPassesSeen: (ids: number[]) => void;
  cartOpen: string | null;
  openCart: (domain: string | null) => void;
  toast: string | null;
  say: (message: string) => void;
}
const Context = createContext<AppState | null>(null);

/** Holds everything the visitor keeps on this device. */
export function AppProvider({ children }: { children: ReactNode }) {
  const [carts, dispatch] = useReducer(cartReducer, null, () => readJson<Carts>(KEYS.carts, {}, isCarts));
  const [saved, setSaved] = useState(() => readJson<SavedItem[]>(KEYS.saved, [], isSaved));
  const [prefs, setAllPrefs] = useState(readPrefs);
  const [seenPasses, markPassesSeen] = useState<SeenPasses>(() => readJson<SeenPasses>(KEYS.passes, null, isIds));
  const [cartOpen, openCart] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string } | null>(null);

  useEffect(() => writeJson(KEYS.carts, carts), [carts]);
  useEffect(() => writeJson(KEYS.saved, saved), [saved]);
  useEffect(() => writeJson(KEYS.prefs, prefs), [prefs]);
  useEffect(() => { if (seenPasses) writeJson(KEYS.passes, seenPasses); }, [seenPasses]);
  useEffect(() => {
    // Keep two open tabs in step, so one can't overwrite the other's cart.
    const sync = (e: StorageEvent) => {
      if (e.key === KEYS.carts) dispatch({ type: 'load', carts: readJson<Carts>(KEYS.carts, {}, isCarts) });
      if (e.key === KEYS.saved) setSaved(readJson<SavedItem[]>(KEYS.saved, [], isSaved));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const say = useCallback((message: string) => setToast({ message }), []);
  const setPrefs = useCallback((change: Partial<Prefs>) => setAllPrefs((p) => ({ ...p, ...change })), []);
  const addToCart = useCallback((domain: string, line: CartLine) => {
    dispatch({ type: 'add', domain, line });
    say(`Added ${line.name}${line.size === 'One size' ? '' : `, ${line.size}`}`);
  }, [say]);
  const toggleSaved = useCallback((domain: string, c: Colorway | SavedItem) => {
    setSaved((list) => list.some((s) => s.id === c.id && s.domain === domain)
      ? list.filter((s) => s.id !== c.id || s.domain !== domain)
      : [{ domain, id: c.id, name: c.name, brand: c.brand, color: c.color, price: c.price, handle: c.handle, image: 'images' in c ? c.images[0] ?? null : c.image }, ...list]);
  }, []);
  const savedKeys = useMemo(() => new Set(saved.map((s) => `${s.domain}/${s.id}`)), [saved]);
  const isSavedItem = useCallback((domain: string, id: string) => savedKeys.has(`${domain}/${id}`), [savedKeys]);

  const value = useMemo<AppState>(() => ({
    carts, dispatch, addToCart, saved, toggleSaved, isSaved: isSavedItem, prefs, setPrefs, seenPasses, markPassesSeen, cartOpen, openCart, toast: toast?.message ?? null, say,
  }), [carts, addToCart, saved, toggleSaved, isSavedItem, prefs, setPrefs, seenPasses, cartOpen, toast, say]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppState {
  const app = useContext(Context);
  if (!app) throw new Error('useApp needs AppProvider');
  return app;
}
