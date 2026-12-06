/** Admin dashboard shell: checks the user is an administrator, then routes between modules using the URL hash. */
import { BRAND } from '../config.js';
import { initLayout } from '../components/layout.js';
import { html, mount, errorState } from '../ui.js';
import { requireLogin } from '../state.js';
import dashboard from '../admin/dashboard.js';
import products from '../admin/products.js';
import orders from '../admin/orders.js';
import { categories, coupons, banners } from '../admin/simpleScreens.js';
import { customers, brands, reviews, reports } from '../admin/people.js';

const ROUTES = {
  dashboard: ['Dashboard', dashboard], products: ['Products', products], orders: ['Orders', orders], customers: ['Customers', customers],
  categories: ['Categories', categories], brands: ['Brands', brands], coupons: ['Coupons', coupons], banners: ['Banners', banners], reviews: ['Reviews', reviews], reports: ['Reports', reports],
};
const root = document.getElementById('admin-root');

function parseHash() {
  const [path, queryString = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { name: ROUTES[path] ? path : 'dashboard', query: Object.fromEntries(new URLSearchParams(queryString)) };
}

async function show() {
  const { name, query } = parseHash();
  document.querySelectorAll('.admin-nav a').forEach((a) => (a.dataset.route === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const content = document.getElementById('admin-content');
  content.innerHTML = '';
  try { await ROUTES[name][1](content, { query }); }
  catch (err) { mount(content, errorState(err.message)); }
  document.title = `${ROUTES[name][0]} | ${BRAND} admin`;
}

(async () => {
  const user = await initLayout();
  if (!user) { await requireLogin(); return; }
  if (user.role !== 'admin') {
    return mount(root, html`<div class="empty forbidden"><div class="empty__icon" aria-hidden="true">🔒</div><h1>Administrators only</h1><p>Your account does not have access to this area.</p><a class="btn btn--primary" href="/">Back to the store</a></div>`);
  }
  mount(root, html`<div class="admin-shell"><nav class="admin-nav" aria-label="Admin sections">${Object.entries(ROUTES).map(([key, [label]]) => html`<a href="#/${key}" data-route="${key}">${label}</a>`)}</nav><section id="admin-content" aria-live="polite"></section></div>`);
  window.addEventListener('hashchange', show);
  show();
})();
