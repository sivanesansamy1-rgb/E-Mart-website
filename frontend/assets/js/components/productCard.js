import { html, formatPrice, stars, productImage, toast, toastError, cartButtonText, swatchColor } from '../ui.js';
import { post, del } from '../api.js';
import { isWishlisted, setWishlistIds, setCartCount, loadUser, getCartItemQty, setCartItems } from '../state.js';

/** One product card. Same markup everywhere so sizes stay consistent. */
export const productCard = (p) => {
  const outOfStock = p.stock === 0;
  const lowStock = !outOfStock && p.stock <= 5;
  const href = `/pages/product.html?slug=${encodeURIComponent(p.slug)}`;
  const wished = isWishlisted(p._id);
  const inCartQty = getCartItemQty(p._id);
  const btnText = outOfStock ? 'Unavailable' : cartButtonText(inCartQty);
  const hasSizes = p.sizes && p.sizes.length > 0;
  const hasVaryingPrices = hasSizes && p.sizes.length > 1 && new Set(p.sizes.map((s) => s.salePrice || p.salePrice)).size > 1;
  const minSalePrice = hasVaryingPrices ? Math.min(...p.sizes.map((s) => s.salePrice || p.salePrice)) : p.salePrice;
  const defaultSize = p.sizes?.[0]?.name || '';
  const defaultColor = p.colors?.[0]?.name || '';
  return html`
  <article class="product-card" data-id="${p._id}">
    <button class="product-card__wish" data-action="toggle-wishlist" data-id="${p._id}" aria-pressed="${String(wished)}" aria-label="${wished ? 'Remove from wishlist' : 'Add to wishlist'}">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="${wished ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-8-4.6-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 6-8 10.6-8 10.6z"/></svg>
    </button>
    <a class="product-card__media" href="${href}" tabindex="-1" aria-hidden="true"><img src="${productImage(p)}" alt="" loading="lazy" width="300" height="300">${outOfStock ? html`<span class="product-card__sold">Out of stock</span>` : ''}</a>
    <div class="product-card__body">
      <span class="small muted">${p.brand}</span>
      <h3 class="product-card__title"><a href="${href}">${p.name}</a></h3>
      ${p.colors && p.colors.length > 0 ? html`
      <div class="product-card__colors" title="${p.colors.map((c) => c.name).join(', ')}">
        <div class="product-card__swatches">
          ${p.colors.slice(0, 4).map((c, i) => html`<button type="button" class="product-card__color-dot ${i === 0 ? 'is-active' : ''}" style="background-color:${swatchColor(c)}" title="${c.name}" data-action="switch-card-color" data-img="${c.image || (p.images && p.images[i % p.images.length]) || ''}" data-color="${c.name}" aria-label="Color ${c.name}"></button>`)}
          ${p.colors.length > 4 ? html`<span class="product-card__color-more">+${p.colors.length - 4}</span>` : ''}
        </div>
        <span class="product-card__color-count">${p.colors.length} colors</span>
      </div>` : ''}
      ${hasSizes ? html`
      <div class="product-card__sizes" title="Sizes: ${p.sizes.map((s) => s.name).join(', ')}">
        <span class="product-card__size-label">Sizes:</span>
        <span class="product-card__size-list">${p.sizes.slice(0, 4).map((s) => s.name).join(' · ')}${p.sizes.length > 4 ? ` +${p.sizes.length - 4}` : ''}</span>
      </div>` : ''}
      ${lowStock ? html`<span class="small" style="color:var(--chili-600);font-weight:600">Only ${p.stock} left</span>` : ''}
      <div class="product-card__footer">
        <div class="row product-card__rating" style="gap:6px">
          ${p.ratingCount ? html`<span class="rating-chip">${p.ratingAverage.toFixed(1)} ★</span><span class="small muted">(${p.ratingCount.toLocaleString('en-IN')})</span>` : html`<span class="small muted">No ratings yet</span>`}
        </div>
        <div class="product-card__price">
          <span class="price">${hasVaryingPrices ? html`<span class="price--from">From</span> ` : ''}${formatPrice(minSalePrice)}</span>
          ${p.discountPercent > 0 ? html`<span class="price--mrp">${formatPrice(p.mrp)}</span><span class="price--off">${p.discountPercent}% off</span>` : ''}
        </div>
        <button class="btn btn--accent btn--sm btn--block" data-action="add-to-cart" data-id="${p._id}" data-default-size="${defaultSize}" data-default-color="${defaultColor}" data-cart-qty="${inCartQty}" ${outOfStock ? 'disabled' : ''}>${btnText}</button>
      </div>
    </div>
  </article>`;
};

export const productGrid = (products) => html`<div class="product-grid">${products.map(productCard)}</div>`;

const goToLogin = () => {
  const next = `${window.location.pathname}${window.location.search}`;
  window.location.href = `/pages/login.html?next=${encodeURIComponent(next)}`;
};

/** Handles add-to-cart and wishlist clicks for any container (uses event delegation). */
export function bindProductActions(container, { onWishlistChange } = {}) {
  document.addEventListener('haat:counts', () => {
    container.querySelectorAll('[data-action="add-to-cart"]').forEach((b) => {
      const pid = b.dataset.id;
      if (!pid || b.disabled) return;
      const q = getCartItemQty(pid);
      b.dataset.cartQty = String(q);
      b.textContent = cartButtonText(q);
    });
  });

  const switchCardColor = (dot) => {
    const card = dot.closest('.product-card');
    if (!card) return;
    card.querySelectorAll('[data-action="switch-card-color"]').forEach((d) => d.classList.remove('is-active'));
    dot.classList.add('is-active');
    const img = card.querySelector('.product-card__media img');
    if (img && dot.dataset.img) {
      img.src = dot.dataset.img;
    }
    const colorName = dot.dataset.color;
    if (colorName) {
      const links = card.querySelectorAll('.product-card__title a, .product-card__media');
      links.forEach((link) => {
        try {
          const u = new URL(link.href, window.location.origin);
          u.searchParams.set('color', colorName);
          link.href = u.pathname + u.search;
        } catch { /* ignore */ }
      });
    }
  };

  container.addEventListener('mouseover', (e) => {
    const dot = e.target.closest('[data-action="switch-card-color"]');
    if (dot && container.contains(dot)) switchCardColor(dot);
  });

  container.addEventListener('click', async (event) => {
    const colorDot = event.target.closest('[data-action="switch-card-color"]');
    if (colorDot && container.contains(colorDot)) {
      event.preventDefault();
      event.stopPropagation();
      switchCardColor(colorDot);
      return;
    }

    const button = event.target.closest('[data-action="add-to-cart"], [data-action="toggle-wishlist"]');
    if (!button || !container.contains(button)) return;
    if (!(await loadUser())) return goToLogin();

    const id = button.dataset.id;
    button.disabled = true;
    try {
      if (button.dataset.action === 'add-to-cart') {
        const size = button.dataset.defaultSize || '';
        const color = button.dataset.defaultColor || '';
        const { data } = await post('/cart/items', { productId: id, quantity: 1, size, color });
        setCartCount(data.itemCount);
        if (data.items) setCartItems(data.items);
        const item = data.items?.find((i) => String(i.productId) === String(id));
        const qty = item ? item.quantity : ((Number(button.dataset.cartQty) || 0) + 1);
        button.dataset.cartQty = String(qty);
        button.textContent = cartButtonText(qty);
        toast('Added to your cart', 'success');
      } else {
        const wished = button.getAttribute('aria-pressed') === 'true';
        const { data, message } = wished ? await del(`/wishlist/${id}`) : await post(`/wishlist/${id}`);
        setWishlistIds(data.ids);
        const nowWished = !wished;
        button.setAttribute('aria-pressed', String(nowWished));
        button.setAttribute('aria-label', nowWished ? 'Remove from wishlist' : 'Add to wishlist');
        button.querySelector('svg')?.setAttribute('fill', nowWished ? 'currentColor' : 'none');
        toast(message, 'success', 2500);
        onWishlistChange?.(id, nowWished);
      }
    } catch (err) { toastError(err); }
    finally { button.disabled = false; }
  });
}
