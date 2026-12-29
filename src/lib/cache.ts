import type { Catalog } from './types';

/** Bump when the saved shape changes, so old copies are ignored. */
const DB = 'shopify-browser-v1';
const STORE = 'catalogs';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'domain' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const db = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const request = work(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  } catch (error) {
    console.warn('[cache] Browser storage is unavailable:', error);
    return null;
  }
}

/** Reads the saved catalog, or null when there is none or storage is off. */
export const readCatalog = async (domain: string) => (await run<Catalog | undefined>('readonly', (s) => s.get(domain))) ?? null;
/** Saves a catalog. Fails quietly when storage is off. */
export const writeCatalog = (catalog: Catalog) => run('readwrite', (s) => s.put(catalog));
