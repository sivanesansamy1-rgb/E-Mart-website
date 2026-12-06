import { get } from '../api.js';
import { initLayout } from '../components/layout.js';
import { productGrid, bindProductActions } from '../components/productCard.js';
import { html, mount, formatPrice, skeletonCards, toastError } from '../ui.js';

const root = document.getElementById('gift-root');

let allProducts = [];
let selectedBudget = 'all';

function getFilteredProducts() {
  if (selectedBudget === 'under-999') {
    return allProducts.filter((p) => p.salePrice <= 999);
  }
  if (selectedBudget === 'under-2500') {
    return allProducts.filter((p) => p.salePrice > 999 && p.salePrice <= 2500);
  }
  if (selectedBudget === 'under-5000') {
    return allProducts.filter((p) => p.salePrice > 2500 && p.salePrice <= 5000);
  }
  if (selectedBudget === 'luxury') {
    return allProducts.filter((p) => p.salePrice > 5000);
  }
  return allProducts;
}

function render() {
  const filtered = getFilteredProducts();

  mount(root, html`
    <div class="breadcrumb"><a href="/">Home</a> / <span>Gift Ideas</span></div>

    <div class="offers-hero" style="background:linear-gradient(135deg, #1e293b, #0f172a)">
      <div>
        <span class="badge" style="background:var(--marigold-500);color:var(--ink-900);font-weight:700;margin-bottom:8px">🎁 Thoughtful Presents</span>
        <h1>Curated Gift Ideas</h1>
        <p>Find the perfect gift for your loved ones, colleagues, and special celebrations across every budget.</p>
      </div>
      <div>
        <a class="btn btn--primary btn--lg" href="/pages/products.html">Browse all products</a>
      </div>
    </div>

    <section style="margin-bottom:var(--space-6)">
      <div class="page-title">
        <h2>Shop gifts by recipient & theme</h2>
      </div>
      <div class="help-categories">
        <a href="/pages/products.html?category=electronics" class="help-cat-card" style="text-decoration:none;color:inherit">
          <span class="icon">🎧</span>
          <h3>For Tech Lovers</h3>
          <p>Headphones, smartwatches, speakers & gadgets</p>
        </a>
        <a href="/pages/products.html?category=fashion" class="help-cat-card" style="text-decoration:none;color:inherit">
          <span class="icon">👕</span>
          <h3>For Fashionistas</h3>
          <p>Contemporary apparel, denim & accessories</p>
        </a>
        <a href="/pages/products.html?category=home-kitchen" class="help-cat-card" style="text-decoration:none;color:inherit">
          <span class="icon">🍳</span>
          <h3>Home & Lifestyle</h3>
          <p>Modern cookware, smart lighting & home comfort</p>
        </a>
        <a href="/pages/products.html?category=beauty-personal-care" class="help-cat-card" style="text-decoration:none;color:inherit">
          <span class="icon">🧴</span>
          <h3>Self-Care & Wellness</h3>
          <p>Grooming essentials, fragrances & personal care</p>
        </a>
      </div>
    </section>

    <section>
      <div class="page-title">
        <div>
          <h2>Presents by budget</h2>
          <p class="muted small">Handpicked gifts matched to your wallet</p>
        </div>
      </div>

      <div class="pill-tabs" role="tablist" aria-label="Budget tabs">
        <button class="pill-tab ${selectedBudget === 'all' ? 'is-active' : ''}" data-budget="all">All Gift Ideas (${allProducts.length})</button>
        <button class="pill-tab ${selectedBudget === 'under-999' ? 'is-active' : ''}" data-budget="under-999">Under ₹999</button>
        <button class="pill-tab ${selectedBudget === 'under-2500' ? 'is-active' : ''}" data-budget="under-2500">₹1,000 – ₹2,500</button>
        <button class="pill-tab ${selectedBudget === 'under-5000' ? 'is-active' : ''}" data-budget="under-5000">₹2,500 – ₹5,000</button>
        <button class="pill-tab ${selectedBudget === 'luxury' ? 'is-active' : ''}" data-budget="luxury">Premium Gifts (₹5,000+)</button>
      </div>

      ${filtered.length ? productGrid(filtered) : html`
        <div class="panel text-center" style="padding:var(--space-6)">
          <p class="muted">No products found in this budget bracket.</p>
          <button class="btn btn--outline btn--sm" id="reset-budget">Show all gifts</button>
        </div>
      `}
    </section>
  `);

  bindProductActions(root);

  root.querySelectorAll('.pill-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      selectedBudget = tab.dataset.budget;
      render();
    });
  });

  const resetBtn = document.getElementById('reset-budget');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      selectedBudget = 'all';
      render();
    });
  }
}

async function load() {
  mount(root, html`
    <div class="offers-hero"><h1>Curated Gift Ideas</h1></div>
    <div class="product-grid">${skeletonCards(8)}</div>
  `);

  try {
    const res = await get('/products', { limit: 30, sort: 'rating' });
    allProducts = res.data?.products || [];
    render();
  } catch (err) {
    toastError(err);
  }
}

(async () => {
  await initLayout();
  await load();
})();
