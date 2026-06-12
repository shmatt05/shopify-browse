import { normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex } from './core.mjs';

const STORE = '260-sample-sale';
const STORE_DOMAIN = `${STORE}.myshopify.com`;

document.getElementById('status').textContent = 'app.js loaded — fetch wiring added in Task 8.';
// eslint-disable-next-line no-unused-vars
void [normalizeProduct, buildFacets, filterProducts, sortProducts, colorToHex, STORE_DOMAIN];
