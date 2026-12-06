import { get, patch, post } from '../api.js';
import { html, mount, formatPrice, formatDateTime, statusBadge, toast, toastError, confirmDialog, openModal, withLoading, errorState, debounce } from '../ui.js';
import { addressLines } from '../components/addressForm.js';
import { freshView, tableTemplate, pagerTemplate } from './common.js';

const STATUS_OPTIONS = [['pending_payment', 'Awaiting payment'], ['placed', 'Placed'], ['processing', 'Processing'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['refunded', 'Refunded']];
const LABEL = Object.fromEntries(STATUS_OPTIONS);

function openOrder(id, onChanged) {
  const { dialog, close } = openModal({ title: 'Order details', wide: true, body: html`<div class="skeleton" style="height:240px"></div>` });
  const body = dialog.querySelector('.modal__body');

  const draw = (order, next) => {
    const actionable = next.filter((s) => !(order.status === 'pending_payment' && s === 'placed'));
    mount(body, html`
      <div class="row row--between"><h3 style="margin:0">${order.orderNumber}</h3>${statusBadge(order.status, order.statusLabel)}</div>
      <p class="small muted">Placed ${formatDateTime(order.createdAt)}</p>
      <div class="detail-grid">
        <div><h3>Customer</h3><p style="margin:0">${order.user?.name}<br>${order.user?.email}<br>${order.user?.phone || ''}</p></div>
        <div><h3>Delivery address</h3><p style="margin:0">${addressLines(order.shippingAddress)}</p></div>
        <div><h3>Payment</h3><p style="margin:0">${order.payment.method === 'cod' ? 'Cash on delivery' : 'Razorpay'} · <strong>${order.payment.status.replace(/_/g, ' ')}</strong>${order.payment.isDevSimulated ? ' (DEV simulated)' : ''}<br>
          ${order.payment.razorpayPaymentId ? html`<span class="small muted">Provider ref: ${order.payment.razorpayPaymentId}</span>` : ''}</p></div>
        <div><h3>Totals</h3><p style="margin:0">Subtotal ${formatPrice(order.pricing.subtotal)}${order.pricing.couponDiscount ? html`<br>Coupon ${order.pricing.couponCode}: −${formatPrice(order.pricing.couponDiscount)}` : ''}<br>Shipping ${formatPrice(order.pricing.shipping)}<br><strong>Total ${formatPrice(order.pricing.total)}</strong></p></div>
      </div>
      <h3 style="margin-top:var(--space-4)">Items</h3>
      ${tableTemplate(['Item', 'Qty', 'Price', 'Total'], order.items.map((i) => html`<tr><td>${i.name}</td><td>${i.quantity}</td><td class="num">${formatPrice(i.unitPrice)}</td><td class="num">${formatPrice(i.lineTotal)}</td></tr>`))}
      <h3 style="margin-top:var(--space-4)">History</h3>
      <ul class="mini-list">${order.statusHistory.map((h) => html`<li><span><strong>${LABEL[h.status] || h.status}</strong>${h.note ? ` - ${h.note}` : ''}</span><span class="muted">${formatDateTime(h.at)}</span></li>`)}</ul>
      ${order.payment.status === 'refund_failed' ? html`<div class="alert alert--warn" style="margin-top:var(--space-3)">The refund failed. <button class="link-btn" data-retry-refund>Retry refund</button></div>` : ''}
      ${actionable.length ? html`
        <div class="order-update-wrap">
          <details class="order-update-dropdown" id="order-update-details">
            <summary class="btn btn--primary order-update-btn" id="order-update-trigger">
              <span>Update order</span>
              <svg class="order-update-caret" viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>
            </summary>
            <div class="order-update-dropdown__panel card">
              <form id="status-form">
                <h4 style="margin:0 0 var(--space-3) 0">Update order status</h4>
                <div class="form-grid">
                  <div class="field"><label for="os-status">Move to</label><select class="select" id="os-status" name="status">${actionable.map((s) => html`<option value="${s}">${LABEL[s]}</option>`)}</select></div>
                  <div class="field"><label for="os-note">Note (optional)</label><input class="input" id="os-note" name="note" maxlength="200" placeholder="e.g. verified with courier"></div>
                  <div class="field" data-ship><label for="os-carrier">Carrier</label><input class="input" id="os-carrier" name="carrier" maxlength="60" placeholder="e.g. Delhivery"></div>
                  <div class="field" data-ship><label for="os-track">Tracking ID</label><input class="input" id="os-track" name="trackingId" maxlength="60" placeholder="Tracking reference"></div>
                </div>
                <div class="row row--between" style="margin-top:var(--space-3);align-items:center">
                  <button type="button" class="btn btn--ghost btn--sm" data-close-update>Cancel</button>
                  <button class="btn btn--primary btn--sm" type="submit">Confirm update</button>
                </div>
              </form>
            </div>
          </details>
        </div>` : html`<p class="muted" style="margin-top:var(--space-4)">This order is in a final state.</p>`}`);
    const form = body.querySelector('#status-form');
    const updateDetails = body.querySelector('#order-update-details');
    if (updateDetails) {
      updateDetails.addEventListener('toggle', () => {
        if (updateDetails.open) {
          updateDetails.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
      body.querySelector('[data-close-update]')?.addEventListener('click', () => {
        updateDetails.open = false;
      });
    }
    if (form) {
      const toggleShip = () => body.querySelectorAll('[data-ship]').forEach((el) => el.classList.toggle('hidden', form.status.value !== 'shipped'));
      form.status.addEventListener('change', toggleShip); toggleShip();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const to = form.status.value;
        if (['cancelled', 'refunded'].includes(to) && !(await confirmDialog({ title: `${LABEL[to]} this order?`, message: 'Stock will be returned and any online payment refunded. This cannot be undone.', confirmText: `Yes, ${LABEL[to].toLowerCase()}`, danger: true }))) return;
        await withLoading(e.submitter, async () => {
          try { const r = await patch(`/admin/orders/${id}/status`, { status: to, note: form.note.value, carrier: form.carrier.value, trackingId: form.trackingId.value }); toast('Order updated', 'success'); draw(r.data.order, r.data.nextStatuses); onChanged(); }
          catch (err) { toastError(err); }
        });
      });
    }
    body.querySelector('[data-retry-refund]')?.addEventListener('click', async (e) => {
      await withLoading(e.target, async () => { try { await post(`/admin/orders/${id}/retry-refund`); toast('Refund processed', 'success'); const r = await get(`/admin/orders/${id}`); draw(r.data.order, r.data.nextStatuses); onChanged(); } catch (err) { toastError(err); } });
    });
  };
  get(`/admin/orders/${id}`).then((r) => draw(r.data.order, r.data.nextStatuses)).catch((err) => mount(body, errorState(err.message)));
  return close;
}

export default async function render(host, { query = {} } = {}) {
  const view = freshView(host);
  const state = { q: query.q || '', status: '', page: 1 };
  let orders = [];
  mount(view, html`<div class="admin-head"><h1>Orders</h1></div>
    <div class="toolbar"><label class="visually-hidden" for="oq">Search orders</label><input class="input" id="oq" type="search" placeholder="Order number, name or email" value="${state.q}">
      <label class="visually-hidden" for="os">Status</label><select class="select" id="os"><option value="">All statuses</option>${STATUS_OPTIONS.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></div><div id="o-table"></div>`);
  const load = async () => {
    const host2 = view.querySelector('#o-table');
    mount(host2, html`<div class="skeleton" style="height:240px"></div>`);
    try {
      const { data, pagination } = await get('/admin/orders', { q: state.q, status: state.status, page: state.page, limit: 12 });
      orders = data.orders;
      mount(host2, html`${tableTemplate(['Order', 'Customer', 'Date', 'Total', 'Payment', 'Status', ''], orders.map((o) => html`<tr><td><strong>${o.orderNumber}</strong></td><td>${o.user?.name || '-'}<br><span class="small muted">${o.user?.email || ''}</span></td><td>${formatDateTime(o.createdAt)}</td><td class="num">${formatPrice(o.pricing.total)}</td><td>${o.payment.method === 'cod' ? 'COD' : 'Online'} · ${o.payment.status.replace(/_/g, ' ')}</td><td>${statusBadge(o.status, o.statusLabel)}</td><td class="actions"><button class="btn btn--outline btn--sm" data-open="${o._id}">Manage</button></td></tr>`), 'No orders found.')}${pagerTemplate(pagination)}`);
    } catch (err) { mount(host2, errorState(err.message)); }
  };
  view.querySelector('#oq').addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); state.page = 1; load(); }, 300));
  view.querySelector('#os').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  view.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.action === 'retry') load();
    if (b.dataset.page) { state.page = Number(b.dataset.page); load(); }
    if (b.dataset.open) openOrder(b.dataset.open, load);
  });
  load();
}
