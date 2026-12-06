import { get } from '../api.js';
import { initLayout } from '../components/layout.js';
import { productGrid, bindProductActions } from '../components/productCard.js';
import { couponTicket, attachCouponCopyHandler } from '../components/couponCard.js';
import { html, mount, formatPrice, skeletonCards, toast, toastError } from '../ui.js';

const root = document.getElementById('offers-root');

let allProducts = [];
let coupons = [];
let activeFilter = 'all';

function getFilteredProducts() {
  if (activeFilter === 'high-discount') {
    return allProducts.filter((p) => (p.discountPercent || 0) >= 40);
  }
  if (activeFilter === 'under-999') {
    return allProducts.filter((p) => p.salePrice <= 999);
  }
  if (activeFilter === 'electronics') {
    return allProducts.filter((p) => p.category?.slug === 'electronics' || p.category?.name === 'Electronics');
  }
  if (activeFilter === 'fashion') {
    return allProducts.filter((p) => p.category?.slug === 'fashion' || p.category?.name === 'Fashion');
  }
  return allProducts;
}

function render() {
  const filtered = getFilteredProducts();

  mount(root, html`
    <div class="breadcrumb"><a href="/">Home</a> / <span>Today's Offers</span></div>

    <div class="offers-hero">
      <div>
        <span class="badge badge--success" style="background:#fff;color:var(--teal-700);font-weight:700;margin-bottom:8px">🔥 Today's Exclusive Deals</span>
        <h1>Today's Offers & Savings</h1>
        <p>Grab handpicked discounts, limited-time price drops, and verified promo coupons.</p>
      </div>
      <div>
        <a class="btn btn--accent btn--lg" href="/pages/products.html?onSale=true&sort=discount">Browse all sale items →</a>
      </div>
    </div>

    ${coupons.length ? html`
      <section style="margin-bottom:var(--space-6)">
        <div class="page-title">
          <h2>Active store coupons</h2>
          <span class="small muted">Click any code to copy</span>
        </div>
        <div class="coupon-grid">
          ${coupons.map(couponTicket)}
        </div>
      </section>
    ` : ''}

    <section>
      <div class="page-title">
        <div>
          <h2>Flash deals & discounted products</h2>
          <p class="muted small">Save big on top-rated essentials</p>
        </div>
      </div>

      <div class="pill-tabs" role="tablist" aria-label="Deal filters">
        <button class="pill-tab ${activeFilter === 'all' ? 'is-active' : ''}" data-filter="all">All Deals (${allProducts.length})</button>
        <button class="pill-tab ${activeFilter === 'high-discount' ? 'is-active' : ''}" data-filter="high-discount">40%+ Off</button>
        <button class="pill-tab ${activeFilter === 'under-999' ? 'is-active' : ''}" data-filter="under-999">Under ₹999</button>
        <button class="pill-tab ${activeFilter === 'electronics' ? 'is-active' : ''}" data-filter="electronics">Electronics</button>
        <button class="pill-tab ${activeFilter === 'fashion' ? 'is-active' : ''}" data-filter="fashion">Fashion</button>
      </div>

      ${filtered.length ? productGrid(filtered) : html`
        <div class="panel text-center" style="padding:var(--space-6)">
          <p class="muted">No products found matching this filter.</p>
          <button class="btn btn--outline btn--sm" id="reset-filter">Show all deals</button>
        </div>
      `}
    </section>
  `);

  bindProductActions(root);
  attachCouponCopyHandler(root);

  root.querySelectorAll('.pill-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeFilter = tab.dataset.filter;
      render();
    });
  });

  const resetBtn = document.getElementById('reset-filter');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      activeFilter = 'all';
      render();
    });
  }
}

async function load() {
  mount(root, html`
    <div class="offers-hero"><h1>Today's Offers & Savings</h1></div>
    <div class="product-grid">${skeletonCards(8)}</div>
  `);

  try {
    const [couponsRes, productsRes] = await Promise.all([
      get('/coupons/available').catch(() => ({ data: { coupons: [] } })),
      get('/products', { onSale: true, sort: 'discount', limit: 24 }).catch(() => ({ data: { products: [] } }))
    ]);
    coupons = couponsRes.data?.coupons || [];
    allProducts = productsRes.data?.products || [];
    render();
  } catch (err) {
    toastError(err);
  }
}

(async () => {
  await initLayout();
  await load();
})();
