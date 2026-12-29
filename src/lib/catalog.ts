import { normalizeProducts } from './normalize';
import type { Catalog, RawProduct } from './types';

export const PAGE_SIZE = 250;
export const PARALLEL_PAGES = 3;

/** Why a load stopped early. */
export type StopReason = 'blocked' | 'not-shopify' | 'unreachable' | 'stopped';

export class LoadError extends Error {
  constructor(public reason: StopReason) {
    super(reason);
  }
}

export type FetchPage = (domain: string, page: number, signal?: AbortSignal) => Promise<RawProduct[]>;

/** Fetches one page of a store's public product list. */
export const fetchPage: FetchPage = async (domain, page, signal) => {
  let response: Response;
  try {
    response = await fetch(`https://${domain}/products.json?limit=${PAGE_SIZE}&page=${page}`, { signal, credentials: 'omit' });
  } catch {
    throw new LoadError(signal?.aborted ? 'stopped' : 'unreachable');
  }
  if ([401, 403, 429, 430].includes(response.status)) throw new LoadError('blocked');
  if (!response.ok) throw new LoadError(response.status >= 500 ? 'unreachable' : 'not-shopify');
  try {
    const body = await response.json() as { products?: RawProduct[] };
    if (Array.isArray(body.products)) return body.products;
  } catch {
    if (signal?.aborted) throw new LoadError('stopped');
  }
  throw new LoadError('not-shopify');
};

export interface LoadOptions {
  fetchPage?: FetchPage;
  onProgress?: (products: number) => void;
  signal?: AbortSignal;
  retryDelay?: number;
}

/**
 * Loads a whole catalog, a few pages at a time and with no cap on size.
 * One retry for a dropped connection; on any refusal it stops and keeps what it has.
 */
export async function loadCatalog(domain: string, options: LoadOptions = {}): Promise<{ catalog: Catalog; reason?: StopReason }> {
  const { fetchPage: get = fetchPage, onProgress, signal, retryDelay = 1500 } = options;
  const products = new Map<number, RawProduct>();
  let next = 1;
  let done = false;
  let reason: StopReason | undefined;

  const attempt = async (page: number) => {
    try {
      return await get(domain, page, signal);
    } catch (error) {
      if (!(error instanceof LoadError) || error.reason !== 'unreachable' || done) throw error;
      await new Promise((resolve) => setTimeout(resolve, retryDelay));
      return get(domain, page, signal);
    }
  };
  const step = async () => {
    try {
      const batch = await attempt(next++);
      batch.forEach((p) => products.set(p.id, p));
      if (batch.length < PAGE_SIZE) done = true;
      onProgress?.(products.size);
    } catch (error) {
      done = true;
      reason ??= error instanceof LoadError ? error.reason : 'unreachable';
    }
  };
  const worker = async () => {
    while (!done) {
      if (signal?.aborted) { reason ??= 'stopped'; return; }
      await step();
    }
  };

  await step(); // One page first: most mistakes show up here, and small stores end here.
  await Promise.all(Array.from({ length: PARALLEL_PAGES }, worker));
  return { catalog: { domain, fetchedAt: Date.now(), complete: !reason, ...normalizeProducts([...products.values()], domain) }, reason };
}

/** Decides which copy to keep. A partial load never replaces a complete one. */
export function preferCatalog(current: Catalog | null, incoming: Catalog): Catalog {
  if (!current || incoming.complete) return incoming;
  if (current.complete) return current;
  return incoming.items.length >= current.items.length ? incoming : current;
}
