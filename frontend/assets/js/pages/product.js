import { BRAND } from '../config.js';
import { get, post, patch, del } from '../api.js';
import { initLayout } from '../components/layout.js';
import { productGrid, bindProductActions } from '../components/productCard.js';
import { html, mount, formatPrice, formatDate, stars, skeletonCards, errorState, emptyState, getQuery, pushRecent, toast, toastError, withLoading, cartButtonText, swatchColor } from '../ui.js';
import { loadUser, isWishlisted, setWishlistIds, setCartCount, getCartItemQty, getCartVariantQty, setCartItems } from '../state.js';
import { formAlert } from '../forms.js';

const root = document.getElementById('product-root');
let product;
let quantity = 1;
let reviewPage = 1;
let selectedColorIndex = 0;
let selectedSizeIndex = 0;

function getActivePricing() {
  if (product.sizes && product.sizes.length > 0 && product.sizes[selectedSizeIndex]) {
    const s = product.sizes[selectedSizeIndex];
    const mrp = s.mrp || product.mrp;
    const salePrice = s.salePrice || product.salePrice;
    const discountPercent = s.discountPercent !== undefined ? s.discountPercent : product.discountPercent;
    const stock = s.stock !== undefined ? s.stock : product.stock;
    return { name: s.name, mrp, salePrice, discountPercent, stock, saved: mrp - salePrice };
  }
  return {
    name: '',
    mrp: product.mrp,
    salePrice: product.salePrice,
    discountPercent: product.discountPercent,
    stock: product.stock,
    saved: product.mrp - product.salePrice,
  };
}

const maxQty = () => Math.min(getActivePricing().stock, 10);

const loginRedirect = () => { window.location.href = `/pages/login.html?next=${encodeURIComponent(location.pathname + location.search)}`; };

function galleryTemplate() {
  const selectedColor = product.colors && product.colors[selectedColorIndex];
  const initialMainImage = selectedColor?.image || (product.images.length ? product.images[0] : '/assets/images/placeholder.svg');
  const allImages = [...new Set([
    ...(product.images || []),
    ...(product.colors ? product.colors.map((c) => c.image).filter(Boolean) : []),
  ])];
  const images = allImages.length ? allImages : ['/assets/images/placeholder.svg'];
  return html`<div class="gallery">
    <div class="gallery__thumbs" role="tablist" aria-label="Product images">${images.map((src) => html`<button class="gallery__thumb" role="tab" data-thumb="${src}" aria-current="${String(src === initialMainImage)}" aria-label="Product image"><img src="${src}" alt="" loading="lazy"></button>`)}</div>
    <div class="gallery__main"><img id="main-image" src="${initialMainImage}" alt="${product.name}"></div></div>`;
}

function colorSelectorTemplate() {
  if (!product.colors || !product.colors.length) return '';
  const selectedColor = product.colors[selectedColorIndex] || product.colors[0];
  return html`
    <div class="pdp__colors" id="pdp-colors">
      <div class="pdp__colors-header">
        <span class="label" style="margin:0">Color:</span>
        <strong id="selected-color-name" class="pdp__color-name">${selectedColor.name}</strong>
      </div>
      <div class="color-swatches" role="radiogroup" aria-label="Select color">
        ${product.colors.map((c, i) => html`
          <button type="button" 
                  class="color-swatch ${i === selectedColorIndex ? 'is-selected' : ''}" 
                  data-color-index="${i}" 
                  data-color-name="${c.name}"
                  aria-label="${c.name}" 
                  aria-pressed="${String(i === selectedColorIndex)}">
            <span class="color-swatch__circle" style="background-color:${swatchColor(c)}"></span>
            <span class="color-swatch__label">${c.name}</span>
          </button>
        `)}
      </div>
    </div>`;
}

function stockNote() {
  const { stock } = getActivePricing();
  if (stock === 0) return html`<span class="stock-note stock-note--out">Out of stock</span>`;
  if (stock <= 5) return html`<span class="stock-note stock-note--low">Hurry, only ${stock} left</span>`;
  return html`<span class="stock-note stock-note--in">In stock</span>`;
}

function priceBlockTemplate() {
  const { mrp, salePrice, discountPercent, saved } = getActivePricing();
  return html`
    <div class="price-block">
      <span class="price">${formatPrice(salePrice)}</span>
      ${discountPercent ? html`<span class="price--mrp">${formatPrice(mrp)}</span><span class="price--off">${discountPercent}% off</span>` : ''}
    </div>
    ${saved > 0 ? html`<span class="save-note">You save ${formatPrice(saved)}</span>` : ''}`;
}

function sizeSelectorTemplate() {
  if (!product.sizes || !product.sizes.length) return '';
  const selectedSize = product.sizes[selectedSizeIndex] || product.sizes[0];
  return html`
    <div class="pdp__sizes" id="pdp-sizes">
      <div class="pdp__sizes-header">
        <span class="label" style="margin:0">Size:</span>
        <strong id="selected-size-name" class="pdp__size-name">${selectedSize.name}</strong>
      </div>
      <div class="size-pills" role="radiogroup" aria-label="Select size">
        ${product.sizes.map((s, i) => html`
          <button type="button" 
                  class="size-pill ${i === selectedSizeIndex ? 'is-selected' : ''}" 
                  data-size-index="${i}" 
                  data-size-name="${s.name}"
                  aria-label="Size ${s.name}" 
                  aria-pressed="${String(i === selectedSizeIndex)}">
            <span class="size-pill__name">${s.name}</span>
          </button>
        `)}
      </div>
    </div>`;
}

function render() {
  const pricing = getActivePricing();
  const selectedSize = product.sizes && product.sizes[selectedSizeIndex];
  const selectedColor = product.colors && product.colors[selectedColorIndex];
  const currentInCart = getCartVariantQty(product._id, selectedSize?.name, selectedColor?.name);
  if (currentInCart > 0) {
    quantity = currentInCart;
  }
  const wished = isWishlisted(product._id);
  document.title = `${product.name} | ${BRAND}`;
  mount(root, html`
    <div class="breadcrumb"><a href="/">Home</a> / <a href="/pages/products.html?category=${product.category.slug}">${product.category.name}</a> / <span>${product.brand}</span></div>
    <article class="pdp">
      ${galleryTemplate()}
      <div class="pdp__info">
        <span class="muted">${product.brand}</span>
        <h1>${product.name}</h1>
        <div class="row">${product.ratingCount ? html`<span class="rating-chip">${product.ratingAverage.toFixed(1)} ★</span><a href="#reviews" class="small">${product.ratingCount.toLocaleString('en-IN')} ratings</a>` : html`<a href="#reviews" class="small">Be the first to review</a>`}</div>
        <div id="price-area">${priceBlockTemplate()}</div>
        <p class="small muted" style="margin-top:var(--space-2)">Inclusive of all taxes</p>
        <div id="stock-area">${stockNote()}</div>
        ${colorSelectorTemplate()}
        ${sizeSelectorTemplate()}
        ${product.highlights.length ? html`<ul class="highlights">${product.highlights.map((h) => html`<li>${h}</li>`)}</ul>` : ''}
        ${pricing.stock > 0 ? html`<div class="row" style="margin-top:var(--space-4)"><span class="label" style="margin:0">Quantity</span>
          <div class="qty"><button type="button" data-qty-change="-1" aria-label="Decrease quantity">−</button><input type="number" id="qty" class="qty__input" min="1" max="${maxQty()}" value="${quantity}" aria-label="Quantity"><button type="button" data-qty-change="1" aria-label="Increase quantity">+</button></div></div>` : ''}
        <div class="pdp__buy">
          <button class="btn btn--accent btn--lg" id="add-cart" data-cart-qty="${currentInCart}" ${pricing.stock ? '' : 'disabled'}>${pricing.stock ? cartButtonText(currentInCart) : 'Unavailable'}</button>
          <button class="btn btn--primary btn--lg" id="buy-now" ${pricing.stock ? '' : 'disabled'}>Buy now</button>
          <button class="btn btn--outline btn--lg" id="wish" aria-pressed="${String(wished)}" style="flex:0 0 auto">${wished ? '♥ Saved' : '♡ Wishlist'}</button>
        </div>
        <div class="pincode-box"><strong class="small">Check delivery</strong>
          <form id="pin-form" style="margin-top:var(--space-2)" novalidate><label class="visually-hidden" for="pin">Delivery pincode</label><input class="input" id="pin" inputmode="numeric" maxlength="6" placeholder="Enter pincode"><button class="btn btn--outline" type="submit">Check</button></form>
          <p id="pin-result" class="small" style="margin:var(--space-2) 0 0" role="status"></p></div>
      </div>
    </article>
    <div class="pdp-sections">
      <section class="panel"><h2>About this product</h2><p style="max-width:75ch">${product.description}</p>
        ${product.specifications.length ? html`<h3 style="margin-top:var(--space-5)">Specifications</h3><table class="spec-table"><tbody>${product.specifications.map((s) => html`<tr><th scope="row">${s.key}</th><td>${s.value}</td></tr>`)}</tbody></table>` : ''}</section>
      <section class="panel" id="reviews" aria-labelledby="rev-h"><h2 id="rev-h">Ratings & reviews</h2><div id="reviews-root">${skeletonCards(1)}</div></section>
      <section aria-labelledby="rel-h"><h2 id="rel-h">You may also like</h2><div id="related">${skeletonCards(4)}</div></section>
    </div>`);
}

async function loadReviews(append = false) {
  const host = document.getElementById('reviews-root');
  try {
    const { data, pagination } = await get(`/reviews/product/${product._id}`, { page: reviewPage, limit: 5 });
    const total = pagination.total;
    const bars = [5, 4, 3, 2, 1].map((n) => html`<div class="rating-bar"><span>${n} ★</span><div class="rating-bar__track"><div class="rating-bar__fill" style="width:${total ? Math.round((data.distribution[n] / total) * 100) : 0}%"></div></div><span class="muted">${data.distribution[n]}</span></div>`);
    const list = data.reviews.map((r) => html`<div class="review"><div class="row" style="gap:8px">${stars(r.rating)}<strong class="small">${r.author}</strong>${r.verifiedPurchase ? html`<span class="badge badge--success">✓ Verified purchase</span>` : ''}<span class="small muted">${formatDate(r.createdAt)}</span></div>${r.title ? html`<h4>${r.title}</h4>` : ''}${r.comment ? html`<p style="margin:0">${r.comment}</p>` : ''}</div>`);

    if (append) {
      document.getElementById('review-list').insertAdjacentHTML('beforeend', list.map((x) => x.value).join(''));
    } else {
      mount(host, html`
        <div class="reviews__summary"><div class="reviews__score"><span class="price">${product.ratingAverage ? product.ratingAverage.toFixed(1) : '–'}</span>${stars(product.ratingAverage)}<div class="small muted">${product.ratingCount.toLocaleString('en-IN')} ratings</div></div><div class="rating-bars" aria-label="Rating breakdown">${bars}</div></div>
        <div id="review-form-host"></div>
        <div id="review-list">${list}</div>
        ${total === 0 ? html`<p class="muted">No written reviews yet.</p>` : ''}
        <div id="more-host"></div>`);
      renderReviewForm();
    }
    mount(document.getElementById('more-host'), pagination.hasNext ? html`<button class="btn btn--outline" id="more-reviews" style="margin-top:var(--space-4)">Show more reviews</button>` : '');
  } catch (err) { mount(host, errorState(err.message)); }
}

async function renderReviewForm() {
  const host = document.getElementById('review-form-host');
  if (!host || !(await loadUser())) return;
  try {
    const { data } = await get(`/reviews/product/${product._id}/eligibility`);
    if (!data.canReview) { if (data.reason.includes('already')) mount(host, html`<p class="alert alert--info">${data.reason}</p>`); return; }
    mount(host, html`<form id="review-form" class="card" style="padding:var(--space-4);margin-bottom:var(--space-4)" novalidate><h3>Write a review</h3><div id="review-alert"></div>
      <fieldset style="border:0;padding:0;margin:0 0 var(--space-3)"><legend class="label">Your rating</legend>
        <div class="star-input">${[5, 4, 3, 2, 1].map((n) => html`<input type="radio" name="rating" id="star${n}" value="${n}"><label for="star${n}" title="${n} stars"><span class="visually-hidden">${n} stars</span>★</label>`)}</div></fieldset>
      <div class="field"><label for="rv-title">Headline (optional)</label><input class="input" id="rv-title" name="title" maxlength="100"></div>
      <div class="field"><label for="rv-comment">Your review</label><textarea class="textarea" id="rv-comment" name="comment" maxlength="1500" placeholder="What did you like or dislike?"></textarea></div>
      <button class="btn btn--primary" type="submit">Submit review</button></form>`);
  } catch { /* reviewing is optional; ignore */ }
}

async function loadRelated() {
  try {
    const { data } = await get(`/products/${product._id}/related`);
    mount(document.getElementById('related'), data.items.length ? productGrid(data.items.slice(0, 4)) : html`<p class="muted">No similar products yet.</p>`);
  } catch { document.getElementById('related').innerHTML = ''; }
}

async function addToCartExact() {
  const selectedSize = product.sizes && product.sizes[selectedSizeIndex];
  const selectedColor = product.colors && product.colors[selectedColorIndex];
  const sizeName = selectedSize?.name || '';
  const colorName = selectedColor?.name || '';

  const cart = (await get('/cart')).data;
  const existing = cart.items.find((i) =>
    String(i.productId) === String(product._id) &&
    (i.size || '').trim().toLowerCase() === sizeName.trim().toLowerCase() &&
    (i.color || '').trim().toLowerCase() === colorName.trim().toLowerCase()
  );
  const res = existing
    ? await patch(`/cart/items/${product._id}`, { quantity, size: sizeName, color: colorName })
    : await post('/cart/items', { productId: product._id, quantity, size: sizeName, color: colorName });
  setCartCount(res.data.itemCount);
  if (res.data.items) setCartItems(res.data.items);
  return res.data;
}

function syncAddCartButton() {
  const addBtn = document.getElementById('add-cart');
  const buyBtn = document.getElementById('buy-now');
  const pricing = getActivePricing();
  if (addBtn) {
    if (pricing.stock === 0) {
      addBtn.disabled = true;
      addBtn.textContent = 'Unavailable';
      if (buyBtn) buyBtn.disabled = true;
    } else {
      addBtn.disabled = false;
      if (buyBtn) buyBtn.disabled = false;
      const selectedSize = product.sizes && product.sizes[selectedSizeIndex];
      const selectedColor = product.colors && product.colors[selectedColorIndex];
      const q = getCartVariantQty(product._id, selectedSize?.name, selectedColor?.name);
      addBtn.dataset.cartQty = String(q);
      addBtn.textContent = cartButtonText(q);
      const qtyEl = document.getElementById('qty');
      if (qtyEl) {
        qtyEl.max = maxQty();
        if (q > 0) {
          quantity = q;
          if ('value' in qtyEl) qtyEl.value = quantity; else qtyEl.textContent = quantity;
        } else {
          quantity = 1;
          if ('value' in qtyEl) qtyEl.value = 1; else qtyEl.textContent = 1;
        }
      }
    }
  }
}

function bindEvents() {
  document.addEventListener('haat:counts', () => {
    syncAddCartButton();
  });

  root.addEventListener('click', async (e) => {
    const t = e.target;
    const qtyBtn = t.closest('[data-qty-change]');
    if (qtyBtn) {
      quantity = Math.min(maxQty(), Math.max(1, quantity + Number(qtyBtn.dataset.qtyChange)));
      const qtyEl = document.getElementById('qty');
      if (qtyEl) { if ('value' in qtyEl) qtyEl.value = quantity; else qtyEl.textContent = quantity; }
      return;
    }
    const thumb = t.closest('[data-thumb]');
    if (thumb) {
      const src = thumb.dataset.thumb;
      const mainImg = document.getElementById('main-image');
      if (mainImg) {
        mainImg.src = src;
        root.querySelectorAll('.gallery__thumb').forEach((b) => b.setAttribute('aria-current', String(b === thumb)));
      }
      // If this thumb matches a color image, sync active color swatch
      if (product.colors && product.colors.length) {
        const colorIdx = product.colors.findIndex((c) => c.image === src);
        if (colorIdx >= 0) {
          selectedColorIndex = colorIdx;
          root.querySelectorAll('.color-swatch').forEach((s, i) => {
            s.classList.toggle('is-selected', i === colorIdx);
            s.setAttribute('aria-pressed', String(i === colorIdx));
          });
          const label = document.getElementById('selected-color-name');
          if (label) label.textContent = product.colors[colorIdx].name;
          syncAddCartButton();
        }
      }
      return;
    }
    const swatch = t.closest('.color-swatch');
    if (swatch) {
      const idx = Number(swatch.dataset.colorIndex);
      if (!isNaN(idx) && product.colors && product.colors[idx]) {
        selectedColorIndex = idx;
        const color = product.colors[idx];
        root.querySelectorAll('.color-swatch').forEach((s, i) => {
          s.classList.toggle('is-selected', i === idx);
          s.setAttribute('aria-pressed', String(i === idx));
        });
        const label = document.getElementById('selected-color-name');
        if (label) label.textContent = color.name;

        // Change main image to match selected color
        const targetImg = color.image || (product.images && product.images[idx % product.images.length]);
        const mainImg = document.getElementById('main-image');
        if (mainImg && targetImg) {
          mainImg.style.opacity = '0.3';
          mainImg.style.transition = 'opacity 0.2s ease';
          setTimeout(() => {
            mainImg.src = targetImg;
            mainImg.style.opacity = '1';
          }, 120);

          // Update active gallery thumbnail
          root.querySelectorAll('.gallery__thumb').forEach((b) => {
            b.setAttribute('aria-current', String(b.dataset.thumb === targetImg));
          });
        }
        syncAddCartButton();
      }
      return;
    }
    const sizePill = t.closest('.size-pill');
    if (sizePill) {
      const idx = Number(sizePill.dataset.sizeIndex);
      if (!isNaN(idx) && product.sizes && product.sizes[idx]) {
        selectedSizeIndex = idx;
        root.querySelectorAll('.size-pill').forEach((p, i) => {
          p.classList.toggle('is-selected', i === idx);
          p.setAttribute('aria-pressed', String(i === idx));
        });
        const label = document.getElementById('selected-size-name');
        if (label) label.textContent = product.sizes[idx].name;

        // Keep URL in sync so selected size is preserved on refresh/share
        const url = new URL(window.location.href);
        url.searchParams.set('size', product.sizes[idx].name);
        window.history.replaceState({}, '', url);

        // Update price area with smooth highlight bump animation
        const priceArea = document.getElementById('price-area');
        if (priceArea) {
          mount(priceArea, priceBlockTemplate());
          const priceEl = priceArea.querySelector('.price');
          if (priceEl) {
            priceEl.classList.remove('price--bump');
            void priceEl.offsetWidth; // trigger reflow
            priceEl.classList.add('price--bump');
          }
        }

        // Update stock area
        const stockArea = document.getElementById('stock-area');
        if (stockArea) mount(stockArea, stockNote());

        syncAddCartButton();
      }
      return;
    }
    if (t.closest('#add-cart') || t.closest('#buy-now')) {
      const buyNow = Boolean(t.closest('#buy-now'));
      if (!(await loadUser())) return loginRedirect();
      await withLoading(t.closest('button'), async () => {
        try {
          const selectedSize = product.sizes && product.sizes[selectedSizeIndex];
          const selectedColor = product.colors && product.colors[selectedColorIndex];
          const sizeName = selectedSize?.name || '';
          const colorName = selectedColor?.name || '';
          const inCart = getCartVariantQty(product._id, sizeName, colorName);
          // If clicking Add to Cart when quantity picker already matches what is in cart, increment by 1
          if (!buyNow && inCart > 0 && quantity === inCart) {
            quantity = Math.min(maxQty(), inCart + 1);
            const qtyEl = document.getElementById('qty');
            if (qtyEl) { if ('value' in qtyEl) qtyEl.value = quantity; else qtyEl.textContent = quantity; }
          }
          const cartData = await addToCartExact();
          if (buyNow) {
            window.location.href = '/pages/checkout.html';
          } else {
            const addBtn = document.getElementById('add-cart');
            const line = cartData.items?.find((i) =>
              String(i.productId) === String(product._id) &&
              (i.size || '').trim().toLowerCase() === sizeName.trim().toLowerCase() &&
              (i.color || '').trim().toLowerCase() === colorName.trim().toLowerCase()
            );
            const count = line ? line.quantity : quantity;
            if (addBtn) {
              addBtn.dataset.cartQty = String(count);
              addBtn.textContent = cartButtonText(count);
            }
            toast('Added to your cart', 'success');
          }
        } catch (err) { toastError(err); }
      });
      return;
    }
    if (t.closest('#wish')) {
      if (!(await loadUser())) return loginRedirect();
      const btn = t.closest('#wish');
      const wished = btn.getAttribute('aria-pressed') === 'true';
      try {
        const res = wished ? await del(`/wishlist/${product._id}`) : await post(`/wishlist/${product._id}`);
        setWishlistIds(res.data.ids);
        btn.setAttribute('aria-pressed', String(!wished));
        btn.textContent = wished ? '♡ Wishlist' : '♥ Saved';
        toast(res.message, 'success', 2500);
      } catch (err) { toastError(err); }
      return;
    }
    if (t.id === 'more-reviews') { reviewPage += 1; await withLoading(t, () => loadReviews(true)); }
  });

  root.addEventListener('input', (e) => {
    if (e.target.id === 'qty') {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val)) {
        quantity = Math.min(maxQty(), Math.max(1, val));
      }
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.id === 'qty') {
      const val = parseInt(e.target.value, 10);
      quantity = isNaN(val) ? 1 : Math.min(maxQty(), Math.max(1, val));
      e.target.value = quantity;
    }
  });

  root.addEventListener('keydown', (e) => {
    if (e.target.id === 'qty' && e.key === 'Enter') {
      e.target.blur();
    }
  });

  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (e.target.id === 'pin-form') {
      const pin = document.getElementById('pin').value.trim();
      const out = document.getElementById('pin-result');
      if (!/^[1-9]\d{5}$/.test(pin)) { out.textContent = 'Enter a valid 6-digit pincode'; out.style.color = 'var(--chili-600)'; return; }
      try {
        const { data } = await get('/products/delivery-check', { pincode: pin });
        out.style.color = data.serviceable ? 'var(--leaf-600)' : 'var(--chili-600)';
        out.textContent = data.serviceable ? `${data.message} - by ${formatDate(data.eta, { weekday: 'short', day: 'numeric', month: 'short' })}` : data.message;
      } catch (err) { out.textContent = err.message; out.style.color = 'var(--chili-600)'; }
    }
    if (e.target.id === 'review-form') {
      const form = e.target;
      const alertBox = document.getElementById('review-alert');
      const rating = form.querySelector('input[name="rating"]:checked');
      if (!rating) return formAlert(alertBox, 'Please choose a star rating');
      await withLoading(form.querySelector('button[type="submit"]'), async () => {
        try {
          const res = await post(`/reviews/product/${product._id}`, { rating: Number(rating.value), title: form.title.value, comment: form.comment.value });
          toast(res.message, 'success');
          product = (await get(`/products/${product._id}`)).data.product;
          reviewPage = 1;
          await loadReviews();
        } catch (err) { formAlert(alertBox, err.message); }
      });
    }
  });
}

async function init() {
  await initLayout();
  const { slug, id } = getQuery();
  if (!slug && !id) return mount(root, emptyState({ icon: '🔎', title: 'No product selected', actionHref: '/pages/products.html', actionText: 'Browse products' }));
  mount(root, html`<div class="pdp"><div class="skeleton" style="aspect-ratio:1"></div><div><div class="skeleton" style="height:28px;width:80%"></div><div class="skeleton" style="height:20px;width:40%;margin-top:16px"></div><div class="skeleton" style="height:48px;width:50%;margin-top:16px"></div></div></div>`);
  try {
    product = (await get(`/products/${encodeURIComponent(slug || id)}`)).data.product;
    const queryColor = getQuery().color;
    if (queryColor && product.colors && product.colors.length) {
      const idx = product.colors.findIndex((c) => c.name.toLowerCase() === queryColor.toLowerCase());
      if (idx >= 0) selectedColorIndex = idx;
    }
    const querySize = getQuery().size;
    if (querySize && product.sizes && product.sizes.length) {
      const sIdx = product.sizes.findIndex((s) => s.name.toLowerCase() === querySize.toLowerCase());
      if (sIdx >= 0) selectedSizeIndex = sIdx;
    }
  } catch (err) {
    return mount(root, err.status === 404 ? emptyState({ icon: '🫥', title: 'This product is not available', text: 'It may have been removed.', actionHref: '/pages/products.html', actionText: 'Browse products' }) : errorState(err.message));
  }
  pushRecent(product._id);
  render();
  bindEvents();
  bindProductActions(document.getElementById('related'));
  loadReviews();
  loadRelated();
}
init();
