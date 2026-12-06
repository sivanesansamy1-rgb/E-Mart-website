import { get, post, patch, del } from '../api.js';
import { initLayout } from '../components/layout.js';
import { priceSummary, couponBox } from '../components/summary.js';
import { html, mount, formatPrice, emptyState, errorState, skeletonCards, toast, toastError, confirmDialog, withLoading } from '../ui.js';
import { requireLogin, setCartCount, setCartItems } from '../state.js';

const root = document.getElementById('cart-root');
let cart;
let offers = [];

const issueText = { out_of_stock: 'Out of stock - remove it to continue', insufficient_stock: 'Not enough stock for this quantity', unavailable: 'No longer available' };

const itemTemplate = (i) => html`
  <div class="cart-item ${i.issue ? 'has-issue' : ''}" data-id="${i.productId}" data-size="${i.size || ''}" data-color="${i.color || ''}">
    ${i.image || i.slug ? html`<a href="/pages/product.html?slug=${i.slug}"><img src="${i.image || '/assets/images/placeholder.svg'}" alt="" loading="lazy"></a>` : html`<div></div>`}
    <div>
      <h2 class="cart-item__title">${i.slug ? html`<a href="/pages/product.html?slug=${i.slug}">${i.name}</a>` : i.name}</h2>
      <div class="row" style="gap:8px;margin-top:2px;flex-wrap:wrap">
        ${i.brand ? html`<span class="small muted">${i.brand}</span>` : ''}
        ${i.size ? html`<span class="badge badge--neutral">Size: ${i.size}</span>` : ''}
        ${i.color ? html`<span class="badge badge--neutral">Color: ${i.color}</span>` : ''}
      </div>
      ${i.issue ? html`<p class="small" style="color:var(--chili-600);font-weight:700;margin:6px 0 0">${issueText[i.issue]}${i.issue === 'insufficient_stock' ? ` (only ${i.stock} left)` : ''}</p>` : ''}
      <div class="cart-item__actions">
        ${i.issue === 'unavailable' || i.issue === 'out_of_stock' ? '' : html`<div class="qty"><button data-action="dec" aria-label="Decrease quantity of ${i.name}" ${i.quantity <= 1 ? 'disabled' : ''}>−</button><input type="number" class="qty__input" data-action="qty-input" min="1" max="${i.maxQuantity}" value="${i.quantity}" aria-label="Quantity of ${i.name}"><button data-action="inc" aria-label="Increase quantity of ${i.name}" ${i.quantity >= i.maxQuantity ? 'disabled' : ''}>+</button></div>`}
        ${i.slug ? html`<button class="link-btn" data-action="save-later">Save for later</button>` : ''}
        <button class="link-btn" style="color:var(--chili-600)" data-action="remove">Remove</button>
      </div>
    </div>
    <div class="text-right">${i.unitPrice ? html`<div class="price">${formatPrice(i.lineTotal)}</div>${i.quantity > 1 ? html`<div class="small muted">${formatPrice(i.unitPrice)} each</div>` : ''}${i.discountPercent ? html`<div class="price--off">${i.discountPercent}% off</div>` : ''}` : ''}</div>
  </div>`;

function render() {
  if (!cart.items.length) {
    return mount(root, emptyState({ icon: '🛒', title: 'Your cart is empty', text: 'Browse our categories and add something you like.', actionHref: '/pages/products.html', actionText: 'Start shopping' }));
  }
  mount(root, html`
    <div class="cart-layout">
      <section class="card" aria-label="Cart items">
        <div class="row row--between" style="padding:var(--space-4) var(--space-4) 0"><strong>${cart.itemCount} ${cart.itemCount === 1 ? 'item' : 'items'}</strong><button class="link-btn" data-action="clear" style="color:var(--chili-600)">Clear cart</button></div>
        ${cart.items.map(itemTemplate)}
      </section>
      <aside class="panel summary" aria-label="Order summary"><h2>Order summary</h2>
        ${priceSummary(cart)}
        ${couponBox(cart, offers)}
        ${cart.issues.length ? html`<div class="alert alert--warn">Some items need attention before you can check out.</div>${cart.issues.some((x) => x.issue === 'unavailable' || x.issue === 'out_of_stock') ? html`<button class="btn btn--outline btn--block" data-action="remove-unavailable" style="margin-bottom:var(--space-3)">Remove unavailable items</button>` : ''}` : ''}
        <a class="btn btn--accent btn--lg btn--block" ${cart.canCheckout ? '' : 'aria-disabled="true" tabindex="-1"'} href="/pages/checkout.html" style="${cart.canCheckout ? '' : 'pointer-events:none;opacity:.5'}">Proceed to checkout</a>
        <a class="btn btn--ghost btn--block" href="/pages/products.html" style="margin-top:var(--space-2)">Continue shopping</a>
      </aside>
    </div>`);
}

const update = (data) => { cart = data; setCartCount(cart.itemCount); setCartItems(cart.items); render(); };

async function load() {
  mount(root, html`<div class="cart-layout"><div class="product-grid" style="grid-template-columns:1fr">${skeletonCards(2)}</div></div>`);
  try {
    const [c, o] = await Promise.all([get('/cart'), get('/coupons/available').catch(() => ({ data: { coupons: [] } }))]);
    offers = o.data.coupons;
    update(c.data);
  } catch (err) { mount(root, errorState(err.message)); }
}

async function applyCoupon(code, button) {
  await withLoading(button, async () => {
    try { const r = await post('/cart/coupon', { code }); update(r.data); toast(r.message, 'success'); }
    catch (err) { toastError(err); }
  });
}

root.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.action === 'retry') return load();
  if (btn.dataset.useCoupon) return applyCoupon(btn.dataset.useCoupon, btn);
  const row = btn.closest('.cart-item');
  const id = row?.dataset.id;
  const size = row?.dataset.size || '';
  const color = row?.dataset.color || '';
  const item = cart?.items.find((i) => i.productId === id && (i.size || '') === size && (i.color || '') === color);
  try {
    switch (btn.dataset.action) {
      case 'inc': case 'dec': {
        const quantity = item.quantity + (btn.dataset.action === 'inc' ? 1 : -1);
        update((await patch(`/cart/items/${id}`, { quantity, size, color })).data);
        break;
      }
      case 'remove': {
        const query = `?size=${encodeURIComponent(size)}&color=${encodeURIComponent(color)}`;
        update((await del(`/cart/items/${id}${query}`)).data);
        toast('Item removed', 'success', 2500);
        break;
      }
      case 'save-later': {
        const query = `?size=${encodeURIComponent(size)}&color=${encodeURIComponent(color)}`;
        await post(`/wishlist/${id}`);
        update((await del(`/cart/items/${id}${query}`)).data);
        toast('Saved to your wishlist', 'success', 2500);
        break;
      }
      case 'remove-unavailable': {
        for (const issue of cart.issues.filter((x) => x.issue === 'unavailable' || x.issue === 'out_of_stock')) await del(`/cart/items/${issue.productId}`);
        await load();
        break;
      }
      case 'clear':
        if (await confirmDialog({ title: 'Clear your cart?', message: 'All items will be removed from your cart.', confirmText: 'Clear cart', danger: true })) update((await del('/cart')).data);
        break;
      case 'remove-coupon': update((await del('/cart/coupon')).data); break;
      default:
    }
  } catch (err) { toastError(err); load(); }
});

root.addEventListener('change', async (e) => {
  const input = e.target.closest('[data-action="qty-input"]');
  if (!input) return;
  const row = input.closest('.cart-item');
  const id = row?.dataset.id;
  const size = row?.dataset.size || '';
  const color = row?.dataset.color || '';
  const item = cart?.items.find((i) => i.productId === id && (i.size || '') === size && (i.color || '') === color);
  if (!item) return;
  let newQty = parseInt(input.value, 10);
  if (isNaN(newQty) || newQty < 1) newQty = 1;
  if (newQty > item.maxQuantity) newQty = item.maxQuantity;
  if (newQty === item.quantity) {
    input.value = item.quantity;
    return;
  }
  try {
    update((await patch(`/cart/items/${id}`, { quantity: newQty, size, color })).data);
  } catch (err) { toastError(err); load(); }
});

root.addEventListener('keydown', (e) => {
  if (e.target.matches?.('[data-action="qty-input"]') && e.key === 'Enter') {
    e.target.blur();
  }
});

root.addEventListener('submit', (e) => {
  if (e.target.id !== 'coupon-form') return;
  e.preventDefault();
  const code = e.target.code.value.trim().toUpperCase();
  if (!code) return toast('Enter a coupon code', 'error');
  applyCoupon(code, e.submitter);
});

(async () => {
  await initLayout();
  if (await requireLogin()) load();
})();
