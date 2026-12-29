import { useMemo, useSyncExternalStore } from 'react';
import { brandKey, saleStatus, type Sale, type Schedule } from '../lib/events';

const SOURCE = 'https://raw.githubusercontent.com/shmatt05/shopify-browse/data/events.json';
const RECHECK = 10 * 60 * 1000;

export interface ScheduleState { schedule: Schedule | null; loading: boolean; failed: boolean }
let state: ScheduleState = { schedule: null, loading: true, failed: false };
let lastTry = 0;
const listeners = new Set<() => void>();
const set = (next: ScheduleState) => { state = next; listeners.forEach((l) => l()); };

/** Fetches the schedule the hourly job publishes. */
export async function loadSchedule(force = false): Promise<void> {
  if (!force && Date.now() - lastTry < RECHECK) return;
  lastTry = Date.now();
  try {
    const response = await fetch(SOURCE, { cache: 'no-cache' });
    const schedule = response.ok ? await response.json() as Schedule : null;
    if (!Array.isArray(schedule?.sales)) throw new Error(`Schedule answered ${response.status}`);
    set({ schedule, loading: false, failed: false });
  } catch (error) {
    console.warn('[schedule] Could not load:', error);
    set({ ...state, loading: false, failed: true });
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void loadSchedule(); });

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadSchedule();
  return () => listeners.delete(listener);
}
export const useSchedule = () => useSyncExternalStore(subscribe, () => state);

/** Looks up a brand's online sale, and whether it has opened. */
export function useOnlineSales() {
  const { schedule } = useSchedule();
  return useMemo(() => {
    const now = new Date();
    const byBrand = new Map<string, Sale>();
    for (const s of schedule?.sales ?? []) if (s.kind === 'online' && saleStatus(s, now) !== 'ended') byBrand.set(brandKey(s.brand), s);
    const saleFor = (brand: string) => byBrand.get(brandKey(brand)) ?? null;
    const isUpcoming = (brand: string) => { const s = saleFor(brand); return s !== null && saleStatus(s, now) === 'upcoming'; };
    return { saleFor, isUpcoming };
  }, [schedule]);
}
