import { buildCheckoutUrl } from './core.mjs';

const STORE_DOMAIN = '260-sample-sale.myshopify.com';
const CART_KEY = 'nununu:cart:v1';

const cart = new Map(); // variantId(string) -> { id, productTitle, color, size, price, image }
let els = null;

// Persist the cart to localStorage so it survives refreshes. All access is
// guarded so private-mode / quota / corrupt data degrades silently.
function persistCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify([...cart.values()]));
  } catch (e) { /* localStorage unavailable or full — skip persistence */ }
}

function restoreCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    if (Array.isArray(saved)) {
      for (const it of saved) if (it && it.id != null) cart.set(String(it.id), it);
    }
  } catch (e) { /* missing or corrupt — start with an empty cart */ }
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// One-of-each: setting the same id again just overwrites with identical data.
export function addToCart(item) {
  cart.set(String(item.id), item);
  render();
}

function removeFromCart(id) { cart.delete(String(id)); render(); }
function clearCart() { cart.clear(); render(); }

function total() {
  let t = 0;
  for (const it of cart.values()) t += Number(it.price) || 0;
  return t;
}

function variantIds() { return [...cart.values()].map((it) => it.id); }

function render() {
  const count = cart.size;
  els.badge.textContent = count;
  els.btn.classList.toggle('hidden', count === 0);
  if (count === 0) els.cart.classList.add('hidden');

  if (count === 0) {
    els.items.innerHTML = '<div class="nn-cart-empty">Your cart is empty</div>';
  } else {
    els.items.innerHTML = [...cart.values()].map((it) => `
      <div class="nn-cart-item">
        ${it.image ? `<img src="${esc(it.image)}" alt="${esc(it.productTitle)}">` : '<div class="nn-cart-noimg"></div>'}
        <div class="nn-cart-item-info">
          <div class="nn-cart-item-ttl">${esc(it.productTitle)}</div>
          <div class="nn-cart-item-var">${esc([it.color, it.size].filter(Boolean).join(' · '))}</div>
          <div class="nn-cart-item-price">$${(Number(it.price) || 0).toFixed(2)}</div>
        </div>
        <button class="nn-cart-item-rm" data-id="${esc(it.id)}" aria-label="Remove">×</button>
      </div>`).join('');
    els.items.querySelectorAll('.nn-cart-item-rm').forEach((b) =>
      b.addEventListener('click', () => removeFromCart(b.dataset.id)));
  }
  els.total.textContent = `$${total().toFixed(2)}`;
  persistCart();
}

function copyLink() {
  if (!cart.size) return;
  const url = buildCheckoutUrl(variantIds(), STORE_DOMAIN);
  const done = () => {
    els.copy.classList.add('copied');
    els.copy.textContent = 'Copied!';
    setTimeout(() => { els.copy.classList.remove('copied'); els.copy.textContent = 'Copy Link'; }, 1500);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else {
    fallbackCopy(url, done);
  }
}

function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } finally { document.body.removeChild(ta); }
}

function checkout() {
  if (!cart.size) return;
  window.open(buildCheckoutUrl(variantIds(), STORE_DOMAIN), '_blank', 'noopener');
}

export function mountCart() {
  els = {
    btn: document.getElementById('nn-cart-btn'),
    badge: document.getElementById('nn-cart-badge'),
    cart: document.getElementById('nn-cart'),
    close: document.getElementById('nn-cart-close'),
    items: document.getElementById('nn-cart-items'),
    total: document.getElementById('nn-cart-total'),
    clear: document.getElementById('nn-cart-clear'),
    copy: document.getElementById('nn-cart-copy'),
    checkout: document.getElementById('nn-cart-checkout'),
  };
  els.btn.addEventListener('click', () => els.cart.classList.toggle('hidden'));
  els.close.addEventListener('click', () => els.cart.classList.add('hidden'));
  els.clear.addEventListener('click', clearCart);
  els.copy.addEventListener('click', copyLink);
  els.checkout.addEventListener('click', checkout);
  restoreCart();
  render();
}
