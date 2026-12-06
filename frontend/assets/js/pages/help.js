import { initLayout } from '../components/layout.js';
import { html, mount } from '../ui.js';

const root = document.getElementById('help-root');

const FAQS = [
  {
    category: 'orders',
    catName: 'Orders & Tracking',
    icon: '📦',
    q: 'How do I track my order status?',
    a: 'You can check your live order status anytime in your <a href="/pages/account.html#orders" class="link-btn">Order History</a>. When your order ships, you can see tracking updates and the estimated delivery timeline directly on the order details page.'
  },
  {
    category: 'orders',
    catName: 'Orders & Tracking',
    icon: '📦',
    q: 'Can I cancel an order after placing it?',
    a: 'Yes, orders can be canceled before they are packed or shipped. Navigate to <a href="/pages/account.html#orders">My Orders</a>, open your active order, and select "Cancel order". If already shipped, you can refuse the parcel upon delivery or initiate a return.'
  },
  {
    category: 'orders',
    catName: 'Orders & Tracking',
    icon: '📦',
    q: 'How long does standard delivery take?',
    a: 'Standard deliveries typically arrive within 2 to 5 business days depending on your delivery pincode. You can check pincode delivery estimates directly on any product page before purchasing.'
  },
  {
    category: 'returns',
    catName: 'Returns & Refunds',
    icon: '🔄',
    q: 'What is the return and replacement policy?',
    a: 'We offer an easy 7-day replacement and return window on eligible electronics, fashion, and accessories for damaged, defective, or incorrect items in their original packaging with tags intact.'
  },
  {
    category: 'returns',
    catName: 'Returns & Refunds',
    icon: '🔄',
    q: 'How long does a refund take to reflect in my bank?',
    a: 'Once your return parcel passes quality verification at our fulfillment hub, refunds are processed within 3 to 5 business days directly back to your original payment method (UPI, credit/debit card, or net banking).'
  },
  {
    category: 'payments',
    catName: 'Payments & Offers',
    icon: '💳',
    q: 'What payment methods do you accept?',
    a: 'We accept all major payment modes including UPI (Google Pay, PhonePe, Paytm), Credit & Debit cards (Visa, MasterCard, RuPay), Net Banking, and Cash on Delivery (COD) for eligible locations.'
  },
  {
    category: 'payments',
    catName: 'Payments & Offers',
    icon: '💳',
    q: 'How do I apply a discount coupon?',
    a: 'During checkout or inside your <a href="/pages/cart.html">Shopping Cart</a>, locate the "Have a coupon?" box. Type your promo code and click "Apply". You can also browse active promo codes on our <a href="/pages/offers.html">Today\'s Offers</a> page!'
  },
  {
    category: 'account',
    catName: 'Account & Security',
    icon: '🔒',
    q: 'How do I change my shipping address?',
    a: 'Go to <a href="/pages/account.html#addresses">My Account > Addresses</a> to add, edit, or set default delivery addresses anytime.'
  },
  {
    category: 'account',
    catName: 'Account & Security',
    icon: '🔒',
    q: 'I forgot my account password. How do I recover it?',
    a: 'Visit the <a href="/pages/forgot-password.html">Forgot Password</a> page, enter your registered email address, and follow the link sent to your inbox to reset your password safely.'
  }
];

let selectedCategory = 'all';
let searchQuery = '';

function render() {
  const categories = [
    { id: 'all', name: 'All Topics', icon: '💡', desc: 'Browse all frequent questions' },
    { id: 'orders', name: 'Orders & Tracking', icon: '📦', desc: 'Delivery status, shipping, cancellations' },
    { id: 'returns', name: 'Returns & Refunds', icon: '🔄', desc: 'Policy, refund timelines, replacements' },
    { id: 'payments', name: 'Payments & Offers', icon: '💳', desc: 'UPI, cards, COD, and coupon codes' },
    { id: 'account', name: 'Account & Security', icon: '🔒', desc: 'Profile, addresses, password reset' },
  ];

  const filteredFaqs = FAQS.filter((f) => {
    const matchesCat = selectedCategory === 'all' || f.category === selectedCategory;
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery = !query || f.q.toLowerCase().includes(query) || f.a.toLowerCase().includes(query) || f.catName.toLowerCase().includes(query);
    return matchesCat && matchesQuery;
  });

  mount(root, html`
    <div class="breadcrumb"><a href="/">Home</a> / <span>Help Center</span></div>
    
    <div class="help-hero">
      <h1>How can we help you today?</h1>
      <p>Find answers to common questions about your orders, deliveries, returns, and payments.</p>
      <div class="help-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input type="search" id="help-search-input" placeholder="Search questions (e.g. tracking, refund, delivery, coupon)..." value="${searchQuery}" aria-label="Search help articles">
      </div>
    </div>

    <div class="help-categories" role="tablist" aria-label="Help categories">
      ${categories.map((c) => html`
        <div class="help-cat-card ${selectedCategory === c.id ? 'is-active' : ''}" data-cat="${c.id}" role="tab" aria-selected="${String(selectedCategory === c.id)}">
          <span class="icon">${c.icon}</span>
          <h3>${c.name}</h3>
          <p>${c.desc}</p>
        </div>
      `)}
    </div>

    <section class="panel" style="margin-top:var(--space-5)">
      <div class="row row--between" style="align-items:center;margin-bottom:var(--space-3)">
        <h2>Frequently asked questions</h2>
        <span class="small muted">${filteredFaqs.length} ${filteredFaqs.length === 1 ? 'result' : 'results'}</span>
      </div>

      ${filteredFaqs.length ? html`
        <div class="faq-list">
          ${filteredFaqs.map((f, i) => html`
            <details class="faq-item" ${i === 0 && !searchQuery ? 'open' : ''}>
              <summary>${f.q}</summary>
              <div class="faq-body">${html`${f.a}`}</div>
            </details>
          `)}
        </div>
      ` : html`
        <div class="empty-state" style="padding:var(--space-6) 0">
          <p>No matching questions found for "<strong>${searchQuery}</strong>".</p>
          <button class="btn btn--outline btn--sm" id="reset-search">View all FAQs</button>
        </div>
      `}
    </section>

    <div class="card" style="margin-top:var(--space-5);padding:var(--space-5);background:var(--surface);border:1px solid var(--line);text-align:center">
      <h3 style="margin-bottom:var(--space-2)">Still have questions?</h3>
      <p class="muted" style="max-width:550px;margin:0 auto var(--space-4)">Our customer support team is available Monday through Saturday from 9:00 AM to 6:00 PM IST to help you with anything you need.</p>
      <div class="row" style="justify-content:center;gap:var(--space-3)">
        <a class="btn btn--primary" href="/pages/contact.html">Contact customer support</a>
        <a class="btn btn--outline" href="mailto:support@e-mart.example">Email support@e-mart.example</a>
      </div>
    </div>
  `);

  const searchInput = document.getElementById('help-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      render();
      const updatedInput = document.getElementById('help-search-input');
      if (updatedInput) {
        updatedInput.focus();
        updatedInput.setSelectionRange(updatedInput.value.length, updatedInput.value.length);
      }
    });
  }

  root.querySelectorAll('.help-cat-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedCategory = card.dataset.cat;
      render();
    });
  });

  const resetBtn = document.getElementById('reset-search');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      searchQuery = '';
      selectedCategory = 'all';
      render();
    });
  }
}

(async () => {
  await initLayout();
  render();
})();
