import { get, post } from '../api.js';
import { initLayout } from '../components/layout.js';
import { productGrid, bindProductActions } from '../components/productCard.js';
import { couponTicket, attachCouponCopyHandler } from '../components/couponCard.js';
import { html, raw, mount, formatPrice, skeletonCards, icon, getRecent, toast, toastError, withLoading, esc } from '../ui.js';

const root = document.getElementById('home-root');

const heroSlide = (b, i) => html`
  <div class="hero__slide ${i === 0 ? 'is-active' : ''}" style="--hero-bg:${/^#[0-9a-f]{6}$/i.test(b.bgColor) ? b.bgColor : '#0e6f78'}" data-slide="${i}" ${i === 0 ? '' : raw('aria-hidden="true"')}>
    <div class="container hero__inner">
      <div class="hero__text">
        <span class="hero__eyebrow"><span class="hero__eyebrow-dot" aria-hidden="true"></span>Featured Offer</span>
        <h2>${b.title}</h2>
        ${b.subtitle ? html`<p>${b.subtitle}</p>` : ''}
        <div class="hero__actions">
          <a class="btn btn--accent btn--lg hero__cta" href="${b.linkUrl}">${b.ctaText} <span aria-hidden="true">→</span></a>
          <a class="hero__link" href="/pages/offers.html">View all deals</a>
        </div>
        <div class="hero__meta">
          <span>✓ Free delivery ₹499+</span>
          <span>✓ Secure Razorpay & COD</span>
          <span>✓ Easy 7-day returns</span>
        </div>
      </div>
      ${b.imageUrl ? html`<div class="hero__art"><div class="hero__art-glow" aria-hidden="true"></div><div class="hero__art-frame"><img src="${b.imageUrl}" alt="" ${i === 0 ? '' : 'loading="lazy"'}></div></div>` : ''}
    </div>
  </div>`;

function startCarousel(host, count) {
  if (count < 2) return;
  const slides = [...host.querySelectorAll('.hero__slide')];
  let current = 0;
  let timer;
  const show = (n) => {
    current = (n + count) % count;
    slides.forEach((s, i) => {
      s.classList.toggle('is-active', i === current);
      if (i === current) s.removeAttribute('aria-hidden');
      else s.setAttribute('aria-hidden', 'true');
    });
  };
  const play = () => { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(current + 1), 5500); };
  host.addEventListener('mouseenter', () => clearInterval(timer));
  host.addEventListener('mouseleave', play);
  host.addEventListener('focusin', () => clearInterval(timer));
  play();
}

const section = (id, title, link) => html`<section class="section container" id="${id}" aria-labelledby="${id}-h"><div class="section__head"><h2 id="${id}-h">${title}</h2>${link ? html`<a href="${link}">See all</a>` : ''}</div><div data-body>${skeletonCards(4)}</div></section>`;

async function init() {
  await initLayout();
  mount(root, html`
    <section class="hero" aria-label="Featured offers" id="hero"><div class="hero__slides"><div class="skeleton" style="height:420px;background:#0e6f78"></div></div></section>

    <section class="section container" aria-labelledby="cats-h"><div class="section__head"><h2 id="cats-h">Shop by category</h2></div><div class="cat-grid" id="cat-grid"></div></section>
    <section class="section container hidden" id="coupons" aria-labelledby="coupons-h"><div class="section__head"><h2 id="coupons-h">Offers for you</h2></div><div class="coupon-strip" id="coupon-strip"></div></section>
    ${section('trending', 'Trending now', '/pages/products.html?featured=true&sort=popularity')}
    ${section('best', 'Best sellers', '/pages/products.html?sort=popularity')}
    ${section('offers', 'Special offers', '/pages/products.html?onSale=true&sort=discount')}
    ${section('recommended', 'Recommended for you', '/pages/products.html?minRating=4&sort=rating')}
    <section class="section container hidden" id="recent" aria-labelledby="recent-h"><div class="section__head"><h2 id="recent-h">Recently viewed</h2></div><div data-body></div></section>
    `);

  bindProductActions(root);

  // Banners (hero)
  get('/banners').then(({ data }) => {
    const host = document.getElementById('hero');
    if (!data.banners.length) { host.remove(); return; }
    mount(host, html`<div class="hero__slides">${data.banners.map(heroSlide)}</div>`);
    startCarousel(host, data.banners.length);
  }).catch(() => document.getElementById('hero')?.remove());

  // Categories
  get('/categories').then(({ data }) => {
    mount(document.getElementById('cat-grid'), html`${data.categories.map((c) => html`<a class="cat-tile" href="/pages/products.html?category=${c.slug}"><span class="cat-tile__icon" aria-hidden="true">${c.icon}</span>${c.name}<small>${c.productCount} items</small></a>`)}`);
  }).catch(() => {});

  // Coupons
  get('/coupons/available').then(({ data }) => {
    if (!data.coupons.length) return;
    const strip = document.getElementById('coupon-strip');
    document.getElementById('coupons').classList.remove('hidden');
    mount(strip, html`${data.coupons.map(couponTicket)}`);
    attachCouponCopyHandler(strip);
  }).catch(() => {});

  // Product sections
  get('/products/home').then(({ data }) => {
    const fill = (id, items) => { const body = document.querySelector(`#${id} [data-body]`); items.length ? mount(body, productGrid(items.slice(0, 8))) : document.getElementById(id).remove(); };
    fill('trending', data.trending); fill('best', data.bestSellers); fill('offers', data.offers); fill('recommended', data.recommended);
  }).catch(() => ['trending', 'best', 'offers', 'recommended'].forEach((id) => document.getElementById(id)?.remove()));

  // Recently viewed (stored in this browser)
  const recent = getRecent();
  if (recent.length) {
    get('/products/by-ids', { ids: recent.slice(0, 8).join(',') }).then(({ data }) => {
      if (!data.items.length) return;
      document.getElementById('recent').classList.remove('hidden');
      mount(document.querySelector('#recent [data-body]'), productGrid(data.items));
    }).catch(() => {});
  }

  const nlForm = document.getElementById('newsletter-form');
  if (nlForm) {
    nlForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('nl-email');
      if (!email?.checkValidity() || !email?.value) return toast('Enter a valid email address', 'error');
      await withLoading(e.submitter, async () => {
        try { const r = await post('/newsletter/subscribe', { email: email.value }); toast(r.message, 'success'); email.value = ''; }
        catch (err) { toastError(err); }
      });
    });
  }
}
init();
