/** Product listing (browse) and search results share this script. <body data-mode="browse|search"> */
import { BRAND } from '../config.js';
import { get } from '../api.js';
import { initLayout } from '../components/layout.js';
import { productGrid, bindProductActions } from '../components/productCard.js';
import { html, mount, formatPrice, skeletonCards, emptyState, errorState, getQuery, setQuery, debounce } from '../ui.js';

const root = document.getElementById('listing-root');
const mode = document.body.dataset.mode;
const PAGE_SIZE = 12;
let categories = [];
let brands = [];
let state = readState();

function readState() {
  const q = getQuery();
  return {
    q: q.q || '', category: q.category || '', brand: q.brand ? q.brand.split(',') : [],
    minPrice: q.minPrice || '', maxPrice: q.maxPrice || '', minRating: q.minRating || '',
    inStock: q.inStock === 'true', onSale: q.onSale === 'true', featured: q.featured === 'true',
    sort: q.sort || 'relevance', page: Math.max(1, parseInt(q.page, 10) || 1),
  };
}

const toParams = (s) => ({
  q: s.q, category: s.category, brand: s.brand.join(','), minPrice: s.minPrice, maxPrice: s.maxPrice, minRating: s.minRating,
  inStock: s.inStock, onSale: s.onSale, featured: s.featured, sort: s.sort === 'relevance' ? '' : s.sort, page: s.page > 1 ? s.page : '',
});

const activeFilterChips = () => {
  const chips = [];
  if (state.category) chips.push({ key: 'category', label: categories.find((c) => c.slug === state.category)?.name || state.category });
  state.brand.forEach((b) => chips.push({ key: 'brand', value: b, label: b }));
  if (state.minPrice || state.maxPrice) chips.push({ key: 'price', label: `${state.minPrice ? formatPrice(state.minPrice) : '₹0'} - ${state.maxPrice ? formatPrice(state.maxPrice) : 'any'}` });
  if (state.minRating) chips.push({ key: 'minRating', label: `${state.minRating}★ & above` });
  if (state.inStock) chips.push({ key: 'inStock', label: 'In stock only' });
  if (state.onSale) chips.push({ key: 'onSale', label: 'On sale' });
  if (state.featured) chips.push({ key: 'featured', label: 'Featured' });
  return chips;
};

function filtersTemplate() {
  return html`
    <div class="filters__head"><h2>Filters</h2><button class="link-btn" data-action="clear-all">Clear all</button></div>
    <div class="filter-group"><h3>Category</h3>
      <label class="check"><input type="radio" name="category" value="" ${state.category ? '' : 'checked'}> All categories</label>
      ${categories.map((c) => html`<label class="check"><input type="radio" name="category" value="${c.slug}" ${state.category === c.slug ? 'checked' : ''}> ${c.name}</label>`)}
    </div>
    ${brands.length ? html`<div class="filter-group"><h3>Brand</h3>${brands.map((b) => html`<label class="check"><input type="checkbox" name="brand" value="${b.name}" ${state.brand.includes(b.name) ? 'checked' : ''}> ${b.name} <span class="muted small">(${b.count})</span></label>`)}</div>` : ''}
    <div class="filter-group"><h3>Price (₹)</h3>
      <form id="price-form" class="price-inputs"><label class="visually-hidden" for="min-price">Minimum price</label><input class="input" id="min-price" name="min" type="number" min="0" placeholder="Min" value="${state.minPrice}">
        <span>to</span><label class="visually-hidden" for="max-price">Maximum price</label><input class="input" id="max-price" name="max" type="number" min="0" placeholder="Max" value="${state.maxPrice}"><button class="btn btn--outline btn--sm" type="submit">Go</button></form></div>
    <div class="filter-group"><h3>Customer rating</h3>
      ${[['', 'Any rating'], ['4', '4★ & above'], ['3', '3★ & above'], ['2', '2★ & above']].map(([v, l]) => html`<label class="check"><input type="radio" name="minRating" value="${v}" ${state.minRating === v ? 'checked' : ''}> ${l}</label>`)}</div>
    <div class="filter-group"><h3>Availability & offers</h3>
      <label class="check"><input type="checkbox" name="inStock" ${state.inStock ? 'checked' : ''}> In stock only</label>
      <label class="check"><input type="checkbox" name="onSale" ${state.onSale ? 'checked' : ''}> Discounted items</label></div>`;
}

const paginationTemplate = (p) => {
  if (p.totalPages <= 1) return '';
  const pages = [];
  const start = Math.max(1, Math.min(p.page - 2, p.totalPages - 4));
  for (let i = start; i <= Math.min(p.totalPages, start + 4); i += 1) pages.push(i);
  return html`<nav class="pagination" aria-label="Pagination">
    <button data-page="${p.page - 1}" ${p.hasPrev ? '' : 'disabled'} aria-label="Previous page">‹</button>
    ${pages.map((n) => html`<button data-page="${n}" ${n === p.page ? 'aria-current="page"' : ''} aria-label="Page ${n}">${n}</button>`)}
    <button data-page="${p.page + 1}" ${p.hasNext ? '' : 'disabled'} aria-label="Next page">›</button></nav>`;
};

function heading() {
  if (mode === 'search' && state.q) return html`Results for “${state.q}”`;
  if (state.category) return categories.find((c) => c.slug === state.category)?.name || 'Products';
  if (state.onSale) return 'Special offers';
  return 'All products';
}

function renderShell() {
  mount(root, html`
    <div class="breadcrumb"><a href="/">Home</a> / <span>${mode === 'search' ? 'Search' : 'Products'}</span></div>
    <div class="listing">
      <aside class="filters" id="filters" aria-label="Product filters"></aside>
      <section aria-live="polite">
        <div class="listing__toolbar">
          <div><h1 id="list-title" style="margin:0"></h1><span class="muted small" id="result-count"></span></div>
          <div class="row">
            <button class="btn btn--outline btn--sm filter-toggle" data-action="open-filters">Filters</button>
            <label class="visually-hidden" for="sort">Sort by</label>
            <select class="select" id="sort">
              ${[['relevance', 'Relevance'], ['popularity', 'Popularity'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Customer rating'], ['newest', 'Newest first'], ['discount', 'Biggest discount']].map(([v, l]) => html`<option value="${v}" ${state.sort === v ? 'selected' : ''}>${l}</option>`)}
            </select>
          </div>
        </div>
        <div class="active-filters" id="active-filters"></div>
        <div id="results"></div>
        <div id="pagination"></div>
      </section>
    </div>`);
  renderFilters();
}

function renderFilters() {
  mount(document.getElementById('filters'), filtersTemplate());
  mount(document.getElementById('list-title'), heading());
  document.title = `${document.getElementById('list-title').textContent} | ${BRAND}`;
  mount(document.getElementById('active-filters'), html`${activeFilterChips().map((c) => html`<span class="chip">${c.label}<button aria-label="Remove filter ${c.label}" data-remove="${c.key}" data-value="${c.value || ''}">×</button></span>`)}`);
}

async function loadBrands() {
  try { brands = (await get('/products/brands', { category: state.category })).data.brands; } catch { brands = []; }
}

async function loadProducts() {
  const results = document.getElementById('results');
  mount(results, html`<div class="product-grid">${skeletonCards(8)}</div>`);
  try {
    const { data, pagination } = await get('/products', { ...toParams(state), limit: PAGE_SIZE });
    document.getElementById('result-count').textContent = `${pagination.total.toLocaleString('en-IN')} ${pagination.total === 1 ? 'product' : 'products'}`;
    if (!data.items.length) {
      const hasFilters = activeFilterChips().length > 0;
      mount(results, html`${emptyState({ icon: '🔍', title: state.q ? `No results for “${state.q}”` : 'No products match these filters', text: hasFilters ? 'Try removing some filters or searching for something more general.' : 'Check the spelling or try a different keyword.' })}
        <div class="row" style="justify-content:center;margin-top:var(--space-4)">${hasFilters ? html`<button class="btn btn--primary" data-action="clear-all">Clear all filters</button>` : ''}${categories.slice(0, 4).map((c) => html`<a class="chip" href="/pages/products.html?category=${c.slug}">${c.icon} ${c.name}</a>`)}</div>`);
      mount(document.getElementById('pagination'), '');
      return;
    }
    mount(results, productGrid(data.items));
    mount(document.getElementById('pagination'), paginationTemplate(pagination));
  } catch (err) {
    mount(results, errorState(err.message));
  }
}

async function apply({ reloadBrands = false, scroll = false } = {}) {
  setQuery(toParams(state));
  if (reloadBrands) await loadBrands();
  renderFilters();
  await loadProducts();
  if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindEvents() {
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'category') { state.category = t.value; state.brand = []; state.page = 1; apply({ reloadBrands: true }); }
    else if (t.name === 'brand') { state.brand = [...root.querySelectorAll('input[name="brand"]:checked')].map((i) => i.value); state.page = 1; apply(); }
    else if (t.name === 'minRating') { state.minRating = t.value; state.page = 1; apply(); }
    else if (t.name === 'inStock' || t.name === 'onSale') { state[t.name] = t.checked; state.page = 1; apply(); }
    else if (t.id === 'sort') { state.sort = t.value; state.page = 1; apply(); }
  });
  root.addEventListener('submit', (e) => {
    if (e.target.id !== 'price-form') return;
    e.preventDefault();
    const min = e.target.min.value; const max = e.target.max.value;
    if (min && max && Number(min) > Number(max)) { e.target.max.setCustomValidity('Max must be above min'); e.target.max.reportValidity(); e.target.max.setCustomValidity(''); return; }
    state.minPrice = min; state.maxPrice = max; state.page = 1; apply();
  });
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.page) { state.page = Number(btn.dataset.page); apply({ scroll: true }); }
    if (btn.dataset.action === 'clear-all') { state = { ...readState(), q: state.q, category: '', brand: [], minPrice: '', maxPrice: '', minRating: '', inStock: false, onSale: false, featured: false, page: 1 }; apply({ reloadBrands: true }); document.body.classList.remove('filters-open'); }
    if (btn.dataset.action === 'open-filters') document.body.classList.add('filters-open');
    if (btn.dataset.action === 'retry') loadProducts();
    if (btn.dataset.remove) {
      const key = btn.dataset.remove;
      if (key === 'category') { state.category = ''; state.brand = []; }
      else if (key === 'brand') state.brand = state.brand.filter((b) => b !== btn.dataset.value);
      else if (key === 'price') { state.minPrice = ''; state.maxPrice = ''; }
      else state[key] = key === 'minRating' ? '' : false;
      state.page = 1;
      apply({ reloadBrands: key === 'category' });
    }
  });
  document.addEventListener('click', (e) => { if (e.target.classList.contains('drawer-overlay')) document.body.classList.remove('filters-open'); });
}

async function init() {
  await initLayout();
  if (mode === 'search' && !state.q) { window.location.replace('/pages/products.html'); return; }
  categories = await get('/categories').then((r) => r.data.categories).catch(() => []);
  await loadBrands();
  renderShell();
  bindProductActions(root);
  bindEvents();
  await loadProducts();
}
init();
