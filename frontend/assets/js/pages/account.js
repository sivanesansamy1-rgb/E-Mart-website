import { get, post, patch, del } from '../api.js';
import { initLayout } from '../components/layout.js';
import { openAddressModal, addressLines } from '../components/addressForm.js';
import { field, passwordField, bindPasswordToggles, validateForm, rules, formAlert, showServerErrors } from '../forms.js';
import { html, mount, formatPrice, formatDate, statusBadge, emptyState, errorState, skeletonCards, toast, toastError, confirmDialog, withLoading } from '../ui.js';
import { requireLogin, setUser, logout } from '../state.js';

const root = document.getElementById('account-root');
let user;
let ordersPage = 1;
let ordersStatus = '';

const tabs = {
  async profile() {
    mount(root, html`<div class="panel"><h2>Profile</h2><form id="profile-form" novalidate style="max-width:460px"><div id="p-alert"></div>
      ${field({ id: 'p-name', name: 'name', label: 'Full name', value: user.name, required: true, autocomplete: 'name', maxlength: 80 })}
      <div class="field"><label for="p-email">Email</label><input class="input" id="p-email" value="${user.email}" disabled aria-describedby="p-email-hint"><div class="field__hint" id="p-email-hint">Email cannot be changed.</div></div>
      ${field({ id: 'p-phone', name: 'phone', label: 'Mobile number', value: user.phone, type: 'tel', autocomplete: 'tel-national', inputmode: 'numeric', maxlength: 10 })}
      <button class="btn btn--primary" type="submit">Save changes</button></form></div>`);
    const form = document.getElementById('profile-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { ok, values } = validateForm(form, { name: [rules.required('Name'), rules.minLength(2, 'Name')], phone: [rules.phone(true)] });
      if (!ok) return;
      await withLoading(e.submitter, async () => {
        try { const r = await patch('/users/me', { name: values.name, phone: values.phone }); user = r.data.user; setUser(user); toast(r.message, 'success'); }
        catch (err) { formAlert(document.getElementById('p-alert'), err.message); showServerErrors(form, err.details); }
      });
    });
  },

  async orders() {
    mount(root, html`<div class="panel"><div class="row row--between"><h2 style="margin:0">My orders</h2>
      <div><label class="visually-hidden" for="order-filter">Filter orders</label><select class="select" id="order-filter" style="width:auto"><option value="">All orders</option>${[['placed', 'Placed'], ['processing', 'Processing'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']].map(([v, l]) => html`<option value="${v}" ${ordersStatus === v ? 'selected' : ''}>${l}</option>`)}</select></div></div>
      <div id="orders-list" style="margin-top:var(--space-4)">${skeletonCards(1)}</div><div id="orders-pages"></div></div>`);
    document.getElementById('order-filter').addEventListener('change', (e) => { ordersStatus = e.target.value; ordersPage = 1; tabs.orders(); });
    try {
      const { data, pagination } = await get('/orders', { page: ordersPage, limit: 5, status: ordersStatus });
      const list = document.getElementById('orders-list');
      if (!data.orders.length) return mount(list, emptyState({ icon: '📦', title: 'No orders yet', text: 'When you place an order it will show up here.', actionHref: '/pages/products.html', actionText: 'Start shopping' }));
      mount(list, html`${data.orders.map((o) => html`<article class="order-card"><div class="row row--between"><div><strong>${o.orderNumber}</strong><div class="small muted">Placed ${formatDate(o.createdAt)} · ${o.items.reduce((s, i) => s + i.quantity, 0)} items</div></div>${statusBadge(o.status, o.statusLabel)}</div>
        <div class="order-card__thumbs">${o.items.slice(0, 5).map((i) => html`<img src="${i.image || '/assets/images/placeholder.svg'}" alt="${i.name}" loading="lazy">`)}${o.items.length > 5 ? html`<span class="muted small" style="align-self:center">+${o.items.length - 5} more</span>` : ''}</div>
        <div class="row row--between"><span class="price">${formatPrice(o.pricing.total)}</span><div class="row"><a class="btn btn--outline btn--sm" href="/pages/order-details.html?id=${o._id}">View & track</a>${o.cancellable ? html`<button class="btn btn--danger-outline btn--sm" data-cancel="${o._id}">Cancel</button>` : ''}</div></div></article>`)}`);
      mount(document.getElementById('orders-pages'), pagination.totalPages > 1 ? html`<nav class="pagination" aria-label="Orders pagination"><button data-opage="${pagination.page - 1}" ${pagination.hasPrev ? '' : 'disabled'}>‹</button><button aria-current="page">${pagination.page} / ${pagination.totalPages}</button><button data-opage="${pagination.page + 1}" ${pagination.hasNext ? '' : 'disabled'}>›</button></nav>` : '');
    } catch (err) { mount(document.getElementById('orders-list'), errorState(err.message)); }
  },

  async addresses() {
    mount(root, html`<div class="panel"><div class="row row--between"><h2 style="margin:0">Saved addresses</h2><button class="btn btn--primary btn--sm" data-action="add-address">+ Add address</button></div><div id="addr-list" style="margin-top:var(--space-4)">${skeletonCards(1)}</div></div>`);
    try {
      const { data } = await get('/users/me/addresses');
      mount(document.getElementById('addr-list'), data.addresses.length ? html`<div class="option-list">${data.addresses.map((a) => html`<div class="address-card" style="cursor:default"><div style="flex:1">${addressLines(a)}${a.isDefault ? html`<br><span class="badge badge--success">Default</span>` : ''}</div>
        <div class="stack" style="text-align:right"><button class="link-btn" data-edit="${a._id}">Edit</button><br>${a.isDefault ? '' : html`<button class="link-btn" data-default="${a._id}">Set default</button><br>`}<button class="link-btn" style="color:var(--chili-600)" data-delete="${a._id}">Delete</button></div></div>`)}</div>`
        : emptyState({ icon: '📍', title: 'No saved addresses', text: 'Add an address to check out faster.' }));
      root.addressData = data.addresses;
    } catch (err) { mount(document.getElementById('addr-list'), errorState(err.message)); }
  },

  async security() {
    mount(root, html`<div class="panel"><h2>Change password</h2><form id="pw-form" novalidate style="max-width:460px"><div id="pw-alert"></div>
      ${passwordField({ id: 'cur', name: 'currentPassword', label: 'Current password' })}
      ${passwordField({ id: 'new', name: 'newPassword', label: 'New password', autocomplete: 'new-password', meter: true, hint: 'At least 8 characters, with letters and numbers.' })}
      ${passwordField({ id: 'conf', name: 'confirmPassword', label: 'Confirm new password', autocomplete: 'new-password' })}
      <button class="btn btn--primary" type="submit">Update password</button></form>
      <hr><button class="btn btn--outline" data-action="logout">Log out of this device</button></div>`);
    const form = document.getElementById('pw-form');
    bindPasswordToggles(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { ok, values } = validateForm(form, { currentPassword: [rules.required('Current password')], newPassword: [rules.password()], confirmPassword: [rules.matches('newPassword', 'Passwords do not match')] });
      if (!ok) return;
      await withLoading(e.submitter, async () => {
        try { const r = await patch('/users/me/password', { currentPassword: values.currentPassword, newPassword: values.newPassword }); toast(r.message, 'success'); form.reset(); formAlert(document.getElementById('pw-alert'), ''); }
        catch (err) { formAlert(document.getElementById('pw-alert'), err.message); }
      });
    });
  },
};

async function show() {
  const tab = tabs[location.hash.slice(1)] ? location.hash.slice(1) : 'profile';
  document.querySelectorAll('.account-nav a').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  await tabs[tab]();
}

root.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  try {
    if (t.dataset.opage) { ordersPage = Number(t.dataset.opage); tabs.orders(); }
    if (t.dataset.cancel && await confirmDialog({ title: 'Cancel this order?', message: 'Items go back to stock. Any online payment will be refunded.', confirmText: 'Yes, cancel order', danger: true })) {
      await post(`/orders/${t.dataset.cancel}/cancel`, { reason: 'Cancelled by customer' });
      toast('Your order has been cancelled', 'success'); tabs.orders();
    }
    if (t.dataset.action === 'add-address') openAddressModal(null, () => tabs.addresses());
    if (t.dataset.edit) openAddressModal(root.addressData.find((a) => a._id === t.dataset.edit), () => tabs.addresses());
    if (t.dataset.default) { await patch(`/users/me/addresses/${t.dataset.default}/default`); toast('Default address updated', 'success'); tabs.addresses(); }
    if (t.dataset.delete && await confirmDialog({ title: 'Delete this address?', message: 'This cannot be undone.', confirmText: 'Delete', danger: true })) {
      await del(`/users/me/addresses/${t.dataset.delete}`); toast('Address removed', 'success'); tabs.addresses();
    }
    if (t.dataset.action === 'logout') await logout();
    if (t.dataset.action === 'retry') show();
  } catch (err) { toastError(err); }
});

window.addEventListener('hashchange', show);
(async () => {
  await initLayout();
  user = await requireLogin();
  if (user) show();
})();
