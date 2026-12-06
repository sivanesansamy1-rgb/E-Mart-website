/** Used by order-details.html and order-success.html (see <body data-view>). */
import { BRAND } from '../config.js';
import { get, post } from '../api.js';
import { initLayout } from '../components/layout.js';
import { html, mount, formatPrice, formatPrice2, formatDateTime, formatDate, statusBadge, errorState, emptyState, getQuery, toast, toastError, confirmDialog, icon, withLoading } from '../ui.js';
import { addressLines } from '../components/addressForm.js';
import { requireLogin } from '../state.js';

const root = document.getElementById('order-root');
const view = document.body.dataset.view;
const FLOW = [['placed', 'Order placed'], ['processing', 'Processing'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered']];
let order;

function timeline() {
  const history = order.statusHistory || [];
  const when = (status) => history.find((h) => h.status === status)?.at;
  if (['cancelled', 'refunded', 'pending_payment'].includes(order.status)) {
    return html`<ol class="timeline">${history.map((h, i) => html`<li class="${i === history.length - 1 && order.status !== 'pending_payment' ? 'is-bad' : 'is-done'}"><strong>${h.status.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}</strong><span class="small muted">${formatDateTime(h.at)}${h.note ? ` · ${h.note}` : ''}</span></li>`)}</ol>`;
  }
  const currentIndex = FLOW.findIndex(([s]) => s === order.status);
  return html`<ol class="timeline">${FLOW.map(([s, label], i) => html`<li class="${i < currentIndex || (i === currentIndex && s === 'delivered') ? 'is-done' : i === currentIndex ? 'is-current' : ''}"><strong>${label}</strong><span class="small muted">${when(s) ? formatDateTime(when(s)) : 'Pending'}</span></li>`)}</ol>`;
}

const paymentLabel = () => {
  const p = order.payment;
  if (p.method === 'cod') return p.status === 'paid' ? 'Cash on delivery (paid)' : 'Cash on delivery';
  const map = { paid: 'Paid online', pending: 'Awaiting payment', failed: 'Payment failed', refund_pending: 'Refund in progress', refunded: 'Refunded', refund_failed: 'Refund being retried' };
  return `${map[p.status] || p.status}${p.isDevSimulated ? ' (DEV simulated)' : ''}`;
};

function render() {
  const p = order.pricing;
  const success = view === 'success' && ['placed', 'processing'].includes(order.status);
  document.title = `Order ${order.orderNumber} | ${BRAND}`;
  mount(root, html`
    ${success ? html`<div class="success-hero"><div class="success-hero__tick">${icon('check', 38)}</div><h1>Thank you, your order is confirmed!</h1><p class="muted">We have sent the details to your email. Order <strong>${order.orderNumber}</strong>.</p>
      <div class="row" style="justify-content:center"><a class="btn btn--primary" href="/pages/products.html">Continue shopping</a><a class="btn btn--outline" href="/pages/account.html#orders">All orders</a></div></div>`
      : html`<div class="breadcrumb"><a href="/pages/account.html#orders">My orders</a> / ${order.orderNumber}</div>
        <div class="page-title"><h1 style="margin:0">Order ${order.orderNumber}</h1>${statusBadge(order.status, order.statusLabel)}</div>`}
    ${order.status === 'pending_payment' ? html`<div class="alert alert--warn">Payment has not been completed. Unpaid orders are cancelled automatically after a short time and the items are released.</div>` : ''}
    ${order.payment.status === 'refund_failed' ? html`<div class="alert alert--warn">Your refund hit a snag and is being retried by our team.</div>` : ''}
    <div class="cart-layout" style="margin-top:var(--space-4)">
      <div class="stack">
        <section class="panel"><h2>Items</h2>
          ${order.items.map((i) => html`<div class="cart-item" style="padding-inline:0"><a href="/pages/product.html?id=${i.product}"><img src="${i.image || '/assets/images/placeholder.svg'}" alt="" loading="lazy"></a>
            <div><h3 class="cart-item__title">${i.name}</h3>
              <div class="row" style="gap:8px;margin-top:2px;flex-wrap:wrap">
                <span class="small muted">Qty ${i.quantity} · ${formatPrice(i.unitPrice)} each</span>
                ${i.size ? html`<span class="badge badge--neutral">Size: ${i.size}</span>` : ''}
                ${i.color ? html`<span class="badge badge--neutral">Color: ${i.color}</span>` : ''}
              </div>
              ${order.status === 'delivered' ? html`<div style="margin-top:var(--space-2)"><a class="btn btn--outline btn--sm" href="/pages/product.html?id=${i.product}#reviews">Rate & review</a></div>` : ''}</div>
            <div class="price text-right">${formatPrice(i.lineTotal)}</div></div>`)}</section>
        <section class="panel"><h2>Tracking</h2>${timeline()}
          ${order.shipment?.trackingId ? html`<p class="small">Carrier: <strong>${order.shipment.carrier || 'Courier'}</strong> · Tracking ID: <strong>${order.shipment.trackingId}</strong></p>` : ''}</section>
      </div>
      <aside class="stack">
        <section class="panel"><h2>Payment summary</h2>
          <div class="summary__row"><span>Items total</span><span class="num">${formatPrice(p.subtotal)}</span></div>
          ${p.couponDiscount ? html`<div class="summary__row"><span>Coupon (${p.couponCode})</span><span class="num discount-text">− ${formatPrice(p.couponDiscount)}</span></div>` : ''}
          <div class="summary__row"><span>Delivery</span><span class="num">${p.shipping ? formatPrice(p.shipping) : 'Free'}</span></div>
          <div class="summary__row summary__row--total"><span>Total</span><span class="num">${formatPrice(p.total)}</span></div>
          <div class="summary__row muted"><span>Includes GST</span><span class="num">${formatPrice2(p.taxIncluded)}</span></div>
          <hr><div class="small"><strong>Payment:</strong> ${paymentLabel()}</div>
          <div class="small muted">Placed on ${formatDate(order.createdAt)}</div></section>
        <section class="panel"><h2>Delivery address</h2><p style="margin:0">${addressLines(order.shippingAddress)}</p></section>
        ${order.cancellable ? html`<button class="btn btn--danger-outline btn--block" id="cancel-order">Cancel order</button>` : ''}
      </aside>
    </div>`);
}

async function load() {
  const { id } = getQuery();
  if (!id) return mount(root, emptyState({ icon: '📦', title: 'No order selected', actionHref: '/pages/account.html#orders', actionText: 'View my orders' }));
  try { order = (await get(`/orders/${encodeURIComponent(id)}`)).data.order; render(); }
  catch (err) { mount(root, err.status === 404 ? emptyState({ icon: '🫥', title: 'Order not found', actionHref: '/pages/account.html#orders', actionText: 'View my orders' }) : errorState(err.message)); }
}

root.addEventListener('click', async (e) => {
  if (e.target.dataset.action === 'retry') return load();
  const btn = e.target.closest('#cancel-order');
  if (!btn) return;
  if (!(await confirmDialog({ title: 'Cancel this order?', message: order.payment.status === 'paid' && order.payment.method !== 'cod' ? 'Your payment will be refunded to the original payment method.' : 'The items will go back to stock and you will not be charged.', confirmText: 'Yes, cancel order', danger: true }))) return;
  await withLoading(btn, async () => {
    try { const r = await post(`/orders/${order._id}/cancel`, { reason: 'Cancelled by customer' }); order = r.data.order; toast(r.message, 'success'); render(); }
    catch (err) { toastError(err); }
  });
});

(async () => {
  await initLayout();
  if (await requireLogin()) load();
})();
