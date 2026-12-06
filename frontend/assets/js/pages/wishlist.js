import { get, post, del } from '../api.js';
import { initLayout } from '../components/layout.js';
import { html, mount, formatPrice, emptyState, errorState, skeletonCards, productImage, toast, toastError, withLoading } from '../ui.js';
import { requireLogin, setWishlistIds, setCartCount } from '../state.js';

const root = document.getElementById('wishlist-root');
let items = [];

const card = (p) => html`
  <article class="product-card" data-id="${p._id}">
    <a class="product-card__media" href="/pages/product.html?slug=${encodeURIComponent(p.slug)}" tabindex="-1" aria-hidden="true"><img src="${productImage(p)}" alt="" loading="lazy">${p.stock === 0 ? html`<span class="product-card__sold">Out of stock</span>` : ''}</a>
    <div class="product-card__body">
      <span class="small muted">${p.brand}</span>
      <h2 class="product-card__title"><a href="/pages/product.html?slug=${encodeURIComponent(p.slug)}">${p.name}</a></h2>
      <div class="product-card__footer">
        <div class="product-card__price"><span class="price">${formatPrice(p.salePrice)}</span>${p.discountPercent ? html`<span class="price--mrp">${formatPrice(p.mrp)}</span><span class="price--off">${p.discountPercent}% off</span>` : ''}</div>
        <span class="small ${p.stock === 0 ? '' : ''}" style="font-weight:700;color:${p.stock === 0 ? 'var(--chili-600)' : p.stock <= 5 ? 'var(--amber-700)' : 'var(--leaf-600)'}">${p.stock === 0 ? 'Out of stock' : p.stock <= 5 ? `Only ${p.stock} left` : 'In stock'}</span>
        <button class="btn btn--accent btn--sm btn--block" data-action="move" data-id="${p._id}" ${p.stock === 0 ? 'disabled' : ''}>Move to cart</button>
        <button class="btn btn--ghost btn--sm btn--block" data-action="remove" data-id="${p._id}">Remove</button>
      </div>
    </div>
  </article>`;

function render() {
  if (!items.length) return mount(root, emptyState({ icon: '💛', title: 'Your wishlist is empty', text: 'Tap the heart on any product to save it here for later.', actionHref: '/pages/products.html', actionText: 'Discover products' }));
  mount(root, html`<p class="muted">${items.length} saved ${items.length === 1 ? 'item' : 'items'}</p><div class="product-grid">${items.map(card)}</div>`);
}

async function load() {
  mount(root, html`<div class="product-grid">${skeletonCards(4)}</div>`);
  try { const { data } = await get('/wishlist'); items = data.items; setWishlistIds(data.ids); render(); }
  catch (err) { mount(root, errorState(err.message)); }
}

root.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.action === 'retry') return load();
  const id = btn.dataset.id;
  if (!id) return;
  await withLoading(btn, async () => {
    try {
      const res = btn.dataset.action === 'move' ? await post(`/wishlist/${id}/move-to-cart`) : await del(`/wishlist/${id}`);
      items = res.data.items;
      setWishlistIds(res.data.ids);
      if (btn.dataset.action === 'move') { toast('Moved to your cart', 'success'); get('/cart').then((c) => setCartCount(c.data.itemCount)); }
      else toast('Removed from your wishlist', 'success', 2500);
      render();
    } catch (err) { toastError(err); }
  });
});

(async () => {
  await initLayout();
  if (await requireLogin()) load();
})();
