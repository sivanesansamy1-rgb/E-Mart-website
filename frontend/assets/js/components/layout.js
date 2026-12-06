/** Shared header, category navigation, mobile drawer and footer. Every page calls initLayout(). */
import { BRAND } from '../config.js';
import { get, post } from '../api.js';
import { html, mount, icon, LOGO_SVG, formatPrice, esc, debounce, toast, toastError } from '../ui.js';
import { loadUser, refreshCounts, getCartCount, getWishlistCount, logout, getUser } from '../state.js';

const accountMenu = (user) =>
  user
    ? html`<div class="dropdown__head"><strong>${user.name}</strong><span class="small muted">${user.email}</span></div>
        <a href="/pages/account.html#profile">My profile</a>
        <a href="/pages/account.html#orders">My orders</a>
        <a href="/pages/account.html#addresses">Saved addresses</a>
        <a href="/pages/wishlist.html">Wishlist</a>
        ${user.role === 'admin' ? html`<a href="/pages/admin.html">Admin dashboard</a>` : ''}
        <button type="button" data-action="logout">Log out</button>`
    : html`<a href="/pages/login.html">Log in</a><a href="/pages/register.html">Create an account</a>`;

const headerTemplate = (user, categories) => html`
  <header class="site-header">
    <div class="container header-main">
      <button class="icon-btn menu-toggle" data-action="open-drawer" aria-label="Open menu">${icon('menu')}</button>
      <a class="logo" href="/" aria-label="${BRAND} home">${LOGO_SVG}<span>${BRAND}</span></a>
      <nav class="cat-links" aria-label="Categories">
        <ul>
          ${categories.map((c) => html`<li><a href="/pages/products.html?category=${c.slug}" data-cat="${c.slug}"><span aria-hidden="true">${c.icon}</span>${c.name}</a></li>`)}
        </ul>
      </nav>
      <div class="search" role="search">
        <form action="/pages/search.html" method="get" autocomplete="off">
          <label class="visually-hidden" for="site-search">Search products</label>
          <input id="site-search" class="search__input" name="q" type="search" placeholder="Search products..." maxlength="100"
                 role="combobox" aria-expanded="false" aria-controls="suggest-list" aria-autocomplete="list" />
          <button class="search__btn" type="submit" aria-label="Search">${icon('search', 18)}</button>
        </form>
        <div class="suggest hidden" id="suggest-list" role="listbox"></div>
      </div>
      <nav class="header-actions" aria-label="Account and shopping">
        <div class="account">
          <button class="icon-btn" data-action="toggle-account" aria-haspopup="true" aria-expanded="false">${icon('user')}<span class="label-text">${user ? user.name.split(' ')[0] : 'Log in'}</span></button>
          <div class="dropdown hidden" id="account-menu">${accountMenu(user)}</div>
        </div>
        <a class="icon-btn" href="/pages/wishlist.html" aria-label="Wishlist">${icon('heart')}<span class="count-dot" id="wishlist-count" data-count="0"></span><span class="label-text">Wishlist</span></a>
        <a class="icon-btn" href="/pages/cart.html" aria-label="Cart">${icon('cart')}<span class="count-dot" id="cart-count" data-count="0"></span><span class="label-text">Cart</span></a>
      </nav>
    </div>
  </header>
  <div class="drawer-overlay" data-action="close-drawer"></div>
  <aside class="drawer" aria-label="Menu">
    <div class="drawer__head"><a class="logo" href="/" aria-label="${BRAND} home">${LOGO_SVG}<span>${BRAND}</span></a><button class="icon-btn" data-action="close-drawer" aria-label="Close menu">${icon('close')}</button></div>
    <h3>Shop by category</h3>
    ${categories.map((c) => html`<a href="/pages/products.html?category=${c.slug}"><span aria-hidden="true">${c.icon}</span>${c.name}</a>`)}
    <h3>Your account</h3>
    ${user ? html`<a href="/pages/account.html#orders">My orders</a><a href="/pages/wishlist.html">Wishlist</a><a href="/pages/cart.html">Cart</a>${user.role === 'admin' ? html`<a href="/pages/admin.html">Admin dashboard</a>` : ''}`
           : html`<a href="/pages/login.html">Log in</a><a href="/pages/register.html">Create an account</a>`}
  </aside>`;

const footerTemplate = (categories) => html`
  <div class="awning awning--footer" aria-hidden="true"></div>
  <footer class="site-footer">
    <div class="container footer-grid">
      <div class="footer-brand"><a class="logo" href="/" aria-label="${BRAND} home">${LOGO_SVG}<span>${BRAND}</span></a>
        <p>Your everyday market: electronics, fashion, home and more, delivered to your door.</p></div>
      <div><h3>Shop</h3>${categories.slice(0, 6).map((c) => html`<a href="/pages/products.html?category=${c.slug}">${c.name}</a>`)}</div>
      <div><h3>Your account</h3><a href="/pages/account.html#orders">Track orders</a><a href="/pages/wishlist.html">Wishlist</a><a href="/pages/cart.html">Cart</a><a href="/pages/forgot-password.html">Forgot password</a></div>
      <div><h3><a href="/pages/help.html" style="color:inherit;text-decoration:none">Help</a></h3><a href="/pages/offers.html">Today's offers</a><a href="/pages/gift-ideas.html">Gift ideas</a><a href="/pages/contact.html">support@e-mart.example</a><span class="small">Mon-Sat, 9am-6pm IST</span></div>
    </div>
    <div class="container footer-bottom"><span>© ${new Date().getFullYear()} ${BRAND}. A demonstration store built for learning.</span><span>Payments secured by Razorpay · Cash on delivery available</span></div>
  </footer>`;

function updateBadges() {
  const cart = document.getElementById('cart-count');
  const wish = document.getElementById('wishlist-count');
  if (cart) { cart.textContent = getCartCount() || ''; cart.dataset.count = getCartCount(); }
  if (wish) { wish.textContent = getWishlistCount() || ''; wish.dataset.count = getWishlistCount(); }
}

function setupSearch(root) {
  const input = root.querySelector('#site-search');
  const list = root.querySelector('#suggest-list');
  let items = [];
  let active = -1;

  const close = () => { list.classList.add('hidden'); input.setAttribute('aria-expanded', 'false'); active = -1; };
  const setActive = (i) => {
    items = [...list.querySelectorAll('[role="option"]')];
    items.forEach((el, idx) => el.setAttribute('aria-selected', idx === i ? 'true' : 'false'));
    active = i;
  };

  const fetchSuggestions = debounce(async () => {
    const q = input.value.trim();
    if (q.length < 2) return close();
    try {
      const { data } = await get('/products/suggest', { q });
      if (input.value.trim() !== q) return;
      const hasAny = data.products.length || data.brands.length || data.categories.length;
      if (!hasAny) return close();
      mount(list, html`
        ${data.products.length ? html`<div class="suggest__group"><div class="suggest__title">Products</div>${data.products.map((p) => html`<a class="suggest__item" role="option" href="/pages/product.html?slug=${p.slug}"><img src="${p.image || '/assets/images/placeholder.svg'}" alt="" loading="lazy"><span class="truncate">${p.name}</span><span>${formatPrice(p.price)}</span></a>`)}</div>` : ''}
        ${data.categories.length ? html`<div class="suggest__group"><div class="suggest__title">Categories</div>${data.categories.map((c) => html`<a class="suggest__item" role="option" href="/pages/products.html?category=${c.slug}">${c.name}</a>`)}</div>` : ''}
        ${data.brands.length ? html`<div class="suggest__group"><div class="suggest__title">Brands</div>${data.brands.map((b) => html`<a class="suggest__item" role="option" href="/pages/search.html?q=${encodeURIComponent(b)}">${b}</a>`)}</div>` : ''}`);
      list.classList.remove('hidden');
      input.setAttribute('aria-expanded', 'true');
      setActive(-1);
    } catch { close(); }
  }, 250);

  input.addEventListener('input', fetchSuggestions);
  input.addEventListener('keydown', (e) => {
    if (list.classList.contains('hidden')) return;
    items = [...list.querySelectorAll('[role="option"]')];
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + items.length) % items.length); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); items[active].click(); }
    else if (e.key === 'Escape') close();
  });
  document.addEventListener('click', (e) => { if (!root.querySelector('.search').contains(e.target)) close(); });
  const params = new URLSearchParams(window.location.search);
  if (window.location.pathname.endsWith('search.html') && params.get('q')) input.value = params.get('q');
}

function setupHeaderEvents(root) {
  const menu = root.querySelector('#account-menu');
  const toggle = root.querySelector('[data-action="toggle-account"]');

  const setMenu = (open) => { menu.classList.toggle('hidden', !open); toggle.setAttribute('aria-expanded', String(open)); };
  document.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'toggle-account') setMenu(menu.classList.contains('hidden'));
    else if (!e.target.closest('.account')) setMenu(false);
    if (action === 'open-drawer') document.body.classList.add('drawer-open');
    if (action === 'close-drawer') document.body.classList.remove('drawer-open');
    if (action === 'logout') logout().catch(toastError);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMenu(false); document.body.classList.remove('drawer-open'); } });

  // Highlight the active category in the navigation bar.
  const current = new URLSearchParams(window.location.search).get('category');
  if (current) root.querySelector(`[data-cat="${CSS.escape(current)}"]`)?.setAttribute('aria-current', 'page');
}

/** Renders header + footer. Returns the logged-in user (or null). */
export async function initLayout() {
  const [user, categories] = await Promise.all([
    loadUser(),
    get('/categories').then((r) => r.data.categories).catch(() => []),
  ]);
  const headerHost = document.getElementById('app-header');
  const footerHost = document.getElementById('app-footer');
  mount(headerHost, headerTemplate(user, categories));
  mount(footerHost, footerTemplate(categories));
  setupSearch(headerHost);
  setupHeaderEvents(headerHost);
  document.addEventListener('haat:counts', updateBadges);
  refreshCounts();
  return getUser();
}

export { esc, toast, post };
