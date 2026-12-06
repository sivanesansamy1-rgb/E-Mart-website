import { get, post, del } from '../api.js';
import { initLayout } from '../components/layout.js';
import { priceSummary, couponBox } from '../components/summary.js';
import { openAddressModal, addressLines } from '../components/addressForm.js';
import { html, mount, formatPrice, emptyState, errorState, skeletonCards, toast, toastError, withLoading, openModal } from '../ui.js';
import { BRAND } from '../config.js';
import { requireLogin, setCartCount, getUser } from '../state.js';

const root = document.getElementById('checkout-root');
let data;                       // { cart, addresses, payment }
let selectedAddress = null;
let paymentMethod = 'cod';
let attemptKey = crypto.randomUUID();   // same key on retry => same order (no duplicates)
let placing = false;

const newAttempt = () => { attemptKey = crypto.randomUUID(); };

function render() {
  const { cart, addresses, payment } = data;
  if (!cart.items.length) return mount(root, emptyState({ icon: '🛒', title: 'Your cart is empty', actionHref: '/pages/products.html', actionText: 'Browse products' }));
  if (!selectedAddress || !addresses.some((a) => a._id === selectedAddress)) selectedAddress = (addresses.find((a) => a.isDefault) || addresses[0])?._id || null;
  if (paymentMethod === 'razorpay' && !payment.methods.online) paymentMethod = 'cod';
  const total = cart.pricing.total;

  mount(root, html`
    <div class="checkout-layout">
      <div class="stack">
        ${cart.issues.length ? html`<div class="alert alert--error">Some items in your cart are unavailable. <a href="/pages/cart.html">Review your cart</a> before placing the order.</div>` : ''}
        <section class="panel" aria-labelledby="s1"><div class="step-title"><span class="step-title__n">1</span><h2 id="s1" style="margin:0">Delivery address</h2></div>
          <div class="option-list" style="margin-top:var(--space-4)" role="radiogroup" aria-labelledby="s1">
            ${addresses.map((a) => html`<label class="address-card"><input type="radio" name="address" value="${a._id}" ${selectedAddress === a._id ? 'checked' : ''}><div style="flex:1">${addressLines(a)}</div><button type="button" class="link-btn" data-edit-address="${a._id}">Edit</button></label>`)}
            ${addresses.length ? '' : html`<p class="muted">You have no saved addresses yet.</p>`}
          </div>
          <button class="btn btn--outline" data-action="add-address" style="margin-top:var(--space-4)">+ Add a new address</button></section>

        <section class="panel" aria-labelledby="s2"><div class="step-title"><span class="step-title__n">2</span><h2 id="s2" style="margin:0">Payment method</h2></div>
          <div class="option-list" style="margin-top:var(--space-4)" role="radiogroup" aria-labelledby="s2">
            <label class="pay-option"><input type="radio" name="payment" value="cod" ${paymentMethod === 'cod' ? 'checked' : ''}><div><strong>Cash on delivery</strong><br><span class="small muted">Pay ${formatPrice(total)} when your order arrives.</span></div></label>
            <label class="pay-option" ${payment.methods.online ? '' : 'style="opacity:.55;cursor:not-allowed"'}><input type="radio" name="payment" value="razorpay" ${paymentMethod === 'razorpay' ? 'checked' : ''} ${payment.methods.online ? '' : 'disabled'}><div><strong>Pay online</strong> <span class="badge badge--info">UPI · Cards · Netbanking</span><br><span class="small muted">${payment.methods.online ? 'Secure payment through Razorpay.' : 'Online payments are not available right now.'}</span></div></label>
          </div>
          ${payment.mode === 'dev' ? html`<div class="dev-banner"><strong>Development mode:</strong> Razorpay keys are not configured, so online payment uses a clearly-labelled <em>simulated</em> payment. No real money moves. Add keys to your <code>.env</code> to use Razorpay test mode.</div>` : ''}
        </section>

          <ul style="margin-top:var(--space-3)">${cart.items.map((i) => html`<li class="row row--between" style="padding:var(--space-2) 0;border-bottom:1px solid var(--line)">
            <div>
              <span>${i.name} <span class="muted">× ${i.quantity}</span></span>
              ${(i.size || i.color) ? html`<div class="row" style="gap:6px;margin-top:2px"><span class="small muted">${[i.size ? `Size: ${i.size}` : '', i.color ? `Color: ${i.color}` : ''].filter(Boolean).join(' · ')}</span></div>` : ''}
            </div>
            <span class="price">${formatPrice(i.lineTotal || 0)}</span>
          </li>`)}</ul>
          <a class="small" href="/pages/cart.html">Edit cart</a></section>
      </div>

      <aside class="panel summary" aria-label="Order summary"><h2>Order summary</h2>
        ${priceSummary(cart)}
        ${couponBox(cart)}
        <button class="btn btn--accent btn--lg btn--block" id="place-order" ${cart.canCheckout && selectedAddress ? '' : 'disabled'}>${paymentMethod === 'cod' ? 'Place order' : `Pay ${formatPrice(total)}`}</button>
        ${selectedAddress ? '' : html`<p class="small field__error" style="text-align:center">Add a delivery address to continue</p>`}
        <p class="small muted" style="text-align:center;margin:var(--space-3) 0 0">By placing your order you agree to our terms of sale.</p>
      </aside>
    </div>`);
}

async function load() {
  mount(root, html`<div class="checkout-layout"><div class="product-grid" style="grid-template-columns:1fr">${skeletonCards(2)}</div></div>`);
  try { data = (await get('/checkout/summary')).data; render(); }
  catch (err) { mount(root, errorState(err.message)); }
}

/* ---------- Online payment ---------- */
function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection.'));
    document.head.appendChild(s);
  });
}

const goToSuccess = (order) => { window.location.href = `/pages/order-success.html?id=${order._id}`; };

async function reportFailure(order, reason) {
  try { const r = await post('/payments/razorpay/failed', { orderId: order._id, reason }); if (r.data.paid) return goToSuccess(order); }
  catch (err) { toastError(err); }
  newAttempt();
  toast('Payment was not completed. Your cart is saved - you can try again.', 'error', 7000);
  placing = false;
  await load();
}

async function payWithRazorpay(order, payment) {
  await loadRazorpayScript();
  const user = getUser();
  let settled = false;
  let lastFailureReason = null;
  const rzp = new window.Razorpay({
    key: payment.keyId, amount: payment.amount, currency: payment.currency, order_id: payment.razorpayOrderId,
    name: BRAND, description: `Order ${order.orderNumber}`,
    prefill: { name: user?.name, email: user?.email, contact: user?.phone },
    theme: { color: '#0e6f78' },
    handler: async (response) => {
      settled = true;
      try {
        await post('/payments/razorpay/verify', { orderId: order._id, ...response });
        goToSuccess(order);
      } catch (err) { toastError(err); placing = false; newAttempt(); load(); }
    },
    modal: { ondismiss: () => { if (!settled) reportFailure(order, lastFailureReason || 'Payment window closed'); } },
  });
  rzp.on('payment.failed', (resp) => {
    lastFailureReason = resp?.error?.description || 'Payment failed';
  });
  rzp.open();
}

/** Development-only fake payment, clearly labelled. Only reachable when the server is in dev payment mode. */
function payWithDevSimulation(order, payment) {
  const { dialog, close } = openModal({
    title: 'Simulated payment (development mode)',
    body: html`<div class="dev-banner" style="margin:0 0 var(--space-3)">No real payment is made. Configure Razorpay test keys to try the real flow.</div><p>Order <strong>${order.orderNumber}</strong> · Amount <strong>${formatPrice(payment.amount / 100)}</strong></p>`,
    footer: html`<button class="btn btn--ghost" data-dev="fail">Cancel payment</button><button class="btn btn--primary" data-dev="ok">Simulate successful payment</button>`,
  });
  let handled = false;
  dialog.addEventListener('click', async (e) => {
    const choice = e.target.dataset.dev;
    if (!choice || handled) return;
    handled = true;
    close();
    if (choice === 'ok') {
      try { await post('/payments/dev/confirm', { orderId: order._id }); goToSuccess(order); }
      catch (err) { toastError(err); placing = false; newAttempt(); load(); }
    } else reportFailure(order, 'Payment cancelled');
  });
  dialog.addEventListener('close', () => { if (!handled) { handled = true; reportFailure(order, 'Payment cancelled'); } });
}

async function placeOrder(button) {
  if (placing) return;
  placing = true;
  await withLoading(button, async () => {
    try {
      const { data: result } = await post('/checkout', { addressId: selectedAddress, paymentMethod, idempotencyKey: attemptKey });
      if (result.order.payment.method === 'cod') { setCartCount(0); return goToSuccess(result.order); }
      if (!result.payment) return goToSuccess(result.order);
      if (result.payment.mode === 'dev') return payWithDevSimulation(result.order, result.payment);
      await payWithRazorpay(result.order, result.payment);
    } catch (err) { toastError(err); placing = false; if (err.status === 409) load(); }
  });
}

root.addEventListener('change', (e) => {
  if (e.target.name === 'address') selectedAddress = e.target.value;
  if (e.target.name === 'payment') { paymentMethod = e.target.value; render(); }
});
root.addEventListener('click', async (e) => {
  const t = e.target;
  if (t.closest('#place-order')) return placeOrder(t.closest('#place-order'));
  if (t.dataset.action === 'add-address') return openAddressModal(null, async (a) => { selectedAddress = a._id; await load(); });
  if (t.dataset.editAddress) { e.preventDefault(); return openAddressModal(data.addresses.find((a) => a._id === t.dataset.editAddress), load); }
  if (t.dataset.action === 'retry') return load();
  if (t.dataset.action === 'remove-coupon') { try { await del('/cart/coupon'); await load(); } catch (err) { toastError(err); } }
  if (t.dataset.useCoupon) { /* not shown on checkout */ }
});
root.addEventListener('submit', async (e) => {
  if (e.target.id !== 'coupon-form') return;
  e.preventDefault();
  const code = e.target.code.value.trim().toUpperCase();
  if (!code) return toast('Enter a coupon code', 'error');
  await withLoading(e.submitter, async () => {
    try { const r = await post('/cart/coupon', { code }); toast(r.message, 'success'); await load(); } catch (err) { toastError(err); }
  });
});

(async () => {
  await initLayout();
  if (await requireLogin()) load();
})();
