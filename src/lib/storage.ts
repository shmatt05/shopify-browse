import type { CartLine, Carts } from './cart';

/** Reads JSON from localStorage. Returns the fallback when it is missing, corrupt or switched off. */
export function readJson<T>(key: string, fallback: T, valid: (value: unknown) => value is T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
/** Writes JSON to localStorage, quietly doing nothing when storage is full or off. */
export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* The app still works for this visit. */ }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isLine = (v: unknown): v is CartLine => isObject(v) && typeof v.variantId === 'number' && typeof v.qty === 'number' && typeof v.price === 'number' && typeof v.name === 'string';
export const isCarts = (v: unknown): v is Carts => isObject(v) && Object.values(v).every((lines) => Array.isArray(lines) && lines.every(isLine));
export const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string');
