import { useEffect, useSyncExternalStore } from 'react';
import { readCatalog, writeCatalog } from '../lib/cache';
import { loadCatalog, preferCatalog, type StopReason } from '../lib/catalog';
import { STORE_260 } from '../lib/normalize';
import type { Catalog } from '../lib/types';

export const STALE_AFTER = 5 * 60 * 1000;

export interface CatalogState {
  catalog: Catalog | null;
  loading: boolean;
  /** Products read so far in the current load. */
  loaded: number;
  /** Why the last load stopped early, if it did. */
  reason?: StopReason;
}
interface Entry { state: CatalogState; listeners: Set<() => void>; lastAttempt: number; abort?: AbortController }

const EMPTY: CatalogState = { catalog: null, loading: true, loaded: 0 };
const entries = new Map<string, Entry>();

function entryFor(domain: string): Entry {
  let entry = entries.get(domain);
  if (!entry) entries.set(domain, entry = { state: EMPTY, listeners: new Set(), lastAttempt: 0 });
  return entry;
}
function update(entry: Entry, change: Partial<CatalogState>) {
  entry.state = { ...entry.state, ...change };
  entry.listeners.forEach((l) => l());
}

/** Fetches a store again and keeps the better of the two copies. */
export async function refreshCatalog(domain: string): Promise<void> {
  const entry = entryFor(domain);
  if (entry.abort) return;
  const abort = entry.abort = new AbortController();
  entry.lastAttempt = Date.now();
  update(entry, { loading: true, loaded: 0, reason: undefined });
  const { catalog, reason } = await loadCatalog(domain, { signal: abort.signal, onProgress: (loaded) => update(entry, { loaded }) });
  entry.abort = undefined;
  const current = entry.state.catalog;
  const next = catalog.items.length || catalog.complete ? preferCatalog(current, catalog) : current;
  update(entry, { catalog: next, loading: false, reason });
  if (domain === STORE_260 && next && next !== current && next.complete) void writeCatalog(next);
}

export const stopLoading = (domain: string) => entries.get(domain)?.abort?.abort();

/** Shows the saved copy at once, then refreshes it when it is old. Other stores load once per visit. */
async function ensureCatalog(domain: string): Promise<void> {
  const entry = entryFor(domain);
  if (!entry.lastAttempt) {
    entry.lastAttempt = Date.now();
    const saved = domain === STORE_260 ? await readCatalog(domain) : null;
    if (saved) update(entry, { catalog: saved });
    if (saved && Date.now() - saved.fetchedAt < STALE_AFTER) return update(entry, { loading: false });
    return refreshCatalog(domain);
  }
  const age = Date.now() - Math.max(entry.lastAttempt, entry.state.catalog?.fetchedAt ?? 0);
  if (domain === STORE_260 && age > STALE_AFTER) return refreshCatalog(domain);
}

/** Subscribes a component to a store's catalog, loading it unless told only to look. */
export function useCatalog(domain: string, load = true): CatalogState {
  const entry = entryFor(domain);
  useEffect(() => {
    if (!load) return;
    const check = () => { if (document.visibilityState === 'visible') void ensureCatalog(domain); };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [domain, load]);
  return useSyncExternalStore(
    (listener) => { entry.listeners.add(listener); return () => entry.listeners.delete(listener); },
    () => entry.state,
  );
}
