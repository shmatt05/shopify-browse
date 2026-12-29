/** Prices without needless cents: $48, $21.99. */
export const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Asks Shopify's image server for a sensible size. */
export function sized(src: string | null | undefined, width: number): string | undefined {
  if (!src) return undefined;
  if (!/cdn\.shopify\.com|\/cdn\/shop\//.test(src)) return src;
  const url = new URL(src, 'https://cdn.shopify.com');
  url.searchParams.set('width', String(width));
  return url.href;
}

/** Formats a calendar date such as 2027-01-03 without shifting it by time zone. */
export function day(date: string, style: 'short' | 'weekday' = 'weekday'): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(style === 'weekday' && { weekday: 'short' }) });
}

/** How long ago something happened, in plain words. */
export function ago(time: number, now = Date.now()): string {
  const minutes = Math.round((now - time) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${plural(hours, 'hour')} ago` : `${plural(Math.round(hours / 24), 'day')} ago`;
}

/** Copies text, returning whether it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
