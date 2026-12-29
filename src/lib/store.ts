import { STORE_260 } from './normalize';

/**
 * Reads whatever somebody pastes and returns a store hostname, or null.
 * Accepts "some-store", "some-store.myshopify.com", public domains and full URLs.
 */
export function parseStoreAddress(input: string): string | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  if (/^[a-z0-9][a-z0-9-]*$/.test(text)) return text === 'localhost' ? null : `${text}.myshopify.com`;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/.test(text) && !/^[^/]*:\d/.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.port) return null;
  if (/^(www\.)?260samplesale\.com$/.test(url.hostname)) return STORE_260;
  const admin = /^\/store\/([a-z0-9][a-z0-9-]*)/.exec(url.pathname);
  if (url.hostname === 'admin.shopify.com') return admin ? `${admin[1]}.myshopify.com` : null;
  // A real public hostname: dotted labels ending in letters, which also rules out IP addresses.
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/.test(url.hostname) ? url.hostname : null;
}

/** A short, readable name for a store hostname. */
export function storeLabel(domain: string): string {
  if (domain === STORE_260) return '260 Sample Sale';
  return domain.replace(/\.myshopify\.com$/, '').replace(/^www\./, '');
}
