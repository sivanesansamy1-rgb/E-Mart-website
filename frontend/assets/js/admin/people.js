/** Customers, brands, reviews and reports screens. */
import { get, patch, put, del } from '../api.js';
import { html, mount, formatPrice, formatDate, stars, toast, toastError, confirmDialog, openModal, withLoading, errorState, debounce } from '../ui.js';
import { freshView, tableTemplate, pagerTemplate } from './common.js';

export async function customers(host) {
  const view = freshView(host);
  const state = { q: '', status: '', page: 1 };
  let list = [];
  mount(view, html`<div class="admin-head"><h1>Customers</h1></div>
    <div class="toolbar"><label class="visually-hidden" for="cq">Search customers</label><input class="input" id="cq" type="search" placeholder="Name, email or phone">
      <label class="visually-hidden" for="cs">Account status</label><select class="select" id="cs"><option value="">All accounts</option><option value="active">Active</option><option value="inactive">Deactivated</option></select></div><div id="c-table"></div>`);
  const load = async () => {
    const t = view.querySelector('#c-table');
    mount(t, html`<div class="skeleton" style="height:200px"></div>`);
    try {
      const { data, pagination } = await get('/admin/customers', { ...state, limit: 15 });
      list = data.customers;
      mount(t, html`${tableTemplate(['Customer', 'Phone', 'Joined', 'Orders', 'Spent', 'Status', ''], list.map((c) => html`<tr><td><strong>${c.name}</strong><br><span class="small muted">${c.email}</span></td><td>${c.phone || '-'}</td><td>${formatDate(c.createdAt)}</td><td>${c.orders}</td><td class="num">${formatPrice(c.spent)}</td><td>${c.isActive ? html`<span class="badge badge--success">Active</span>` : html`<span class="badge badge--danger">Deactivated</span>`}</td>
        <td class="actions">
          ${c.isActive ? html`
            <button class="btn btn--danger-outline btn--sm" data-delete-customer="${c.id}">Deactivate</button>
          ` : html`
            <button class="btn btn--outline btn--sm" data-toggle="${c.id}">Activate</button>
            <button class="btn btn--danger-outline btn--sm" data-delete-customer="${c.id}">Remove</button>
          `}
        </td></tr>`), 'No customers found.')}${pagerTemplate(pagination)}`);
    } catch (err) { mount(t, errorState(err.message)); }
  };
  view.querySelector('#cq').addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); state.page = 1; load(); }, 300));
  view.querySelector('#cs').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  view.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.action === 'retry') load();
    if (b.dataset.page) { state.page = Number(b.dataset.page); load(); }
    if (b.dataset.deleteCustomer) {
      const c = list.find((x) => x.id === b.dataset.deleteCustomer);
      if (!c) return;
      if (!(await confirmDialog({
        title: `Remove ${c.name}?`,
        message: 'This account will be deactivated and removed completely from the database.',
        confirmText: 'Remove account',
        danger: true
      }))) return;
      try {
        const res = await del(`/admin/customers/${c.id}`);
        toast(res.message || 'Account removed completely', 'success');
        load();
      } catch (err) { toastError(err); }
      return;
    }
    if (b.dataset.toggle) {
      const c = list.find((x) => x.id === b.dataset.toggle);
      if (!c) return;
      try { await patch(`/admin/customers/${c.id}/status`, { isActive: !c.isActive }); toast('Account activated', 'success'); load(); } catch (err) { toastError(err); }
    }
  });
  load();
}

export async function brands(host) {
  const view = freshView(host);
  const load = async () => {
    mount(view, html`<div class="skeleton" style="height:200px"></div>`);
    try {
      const { data } = await get('/admin/brands');
      mount(view, html`<div class="admin-head"><h1>Brands</h1></div><p class="muted">Brands are created automatically when you add a product. Renaming updates every product with that brand.</p>
        ${tableTemplate(['Brand', 'Products', ''], data.brands.map((b) => html`<tr><td><strong>${b.name}</strong></td><td>${b.count}</td><td class="actions"><button class="btn btn--outline btn--sm" data-rename="${b.name}">Rename</button></td></tr>`), 'No brands yet.')}`);
    } catch (err) { mount(view, errorState(err.message)); }
  };
  view.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.action === 'retry') load();
    if (b.dataset.rename) {
      const { dialog, close } = openModal({ title: `Rename “${b.dataset.rename}”`, body: html`<div class="field"><label for="bn">New brand name</label><input class="input" id="bn" maxlength="60" value="${b.dataset.rename}"></div>`, footer: html`<button class="btn btn--ghost" data-modal-close>Cancel</button><button class="btn btn--primary" id="bn-save">Rename</button>` });
      dialog.querySelector('#bn-save').addEventListener('click', async (ev) => {
        const to = dialog.querySelector('#bn').value.trim();
        if (!to) return;
        await withLoading(ev.target, async () => { try { const r = await put('/admin/brands/rename', { from: b.dataset.rename, to }); toast(r.message, 'success'); close(); load(); } catch (err) { toastError(err); } });
      });
    }
  });
  load();
}

export async function reviews(host) {
  const view = freshView(host);
  let page = 1, list = [];
  const load = async () => {
    mount(view, html`<div class="skeleton" style="height:200px"></div>`);
    try {
      const { data, pagination } = await get('/admin/reviews', { page, limit: 12 });
      list = data.reviews;
      mount(view, html`<div class="admin-head"><h1>Reviews</h1></div>${tableTemplate(['Product', 'Customer', 'Rating', 'Review', 'Date', 'Visible', ''], list.map((r) => html`<tr><td>${r.product?.name || 'Deleted product'}</td><td>${r.user?.name || '-'}</td><td>${stars(r.rating)}</td><td style="max-width:320px"><strong>${r.title}</strong><br>${r.comment}</td><td>${formatDate(r.createdAt)}</td>
        <td>${r.isVisible ? html`<span class="badge badge--success">Visible</span>` : html`<span class="badge badge--warn">Hidden</span>`}</td>
        <td class="actions"><button class="btn btn--outline btn--sm" data-vis="${r._id}">${r.isVisible ? 'Hide' : 'Show'}</button><button class="btn btn--danger-outline btn--sm" data-del="${r._id}">Delete</button></td></tr>`), 'No reviews yet.')}${pagerTemplate(pagination)}`);
    } catch (err) { mount(view, errorState(err.message)); }
  };
  view.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.action === 'retry') load();
    if (b.dataset.page) { page = Number(b.dataset.page); load(); }
    try {
      if (b.dataset.vis) { const r = list.find((x) => x._id === b.dataset.vis); await patch(`/admin/reviews/${r._id}/visibility`, { isVisible: !r.isVisible }); load(); }
      if (b.dataset.del && await confirmDialog({ title: 'Delete this review?', message: 'The product rating will be recalculated.', confirmText: 'Delete', danger: true })) { await del(`/admin/reviews/${b.dataset.del}`); toast('Review deleted', 'success'); load(); }
    } catch (err) { toastError(err); }
  });
  load();
}

export async function reports(host) {
  const view = freshView(host);
  const iso = (d) => d.toISOString().slice(0, 10);
  const today = new Date(); const monthAgo = new Date(Date.now() - 29 * 86400000);
  mount(view, html`<div class="admin-head"><h1>Sales reports</h1></div>
    <form id="rep-form" class="toolbar"><label class="row"><span class="small muted">From</span><input class="input" type="date" name="from" value="${iso(monthAgo)}" required></label>
      <label class="row"><span class="small muted">To</span><input class="input" type="date" name="to" value="${iso(today)}" required></label>
      <button class="btn btn--primary" type="submit">Run report</button><a class="btn btn--outline" id="csv-link" href="#">Download CSV</a></form><div id="rep-out"></div>`);
  const form = view.querySelector('#rep-form');
  const csv = view.querySelector('#csv-link');
  const setCsv = () => { csv.href = `/api/admin/reports/sales?from=${form.from.value}&to=${form.to.value}&format=csv`; };
  form.addEventListener('input', setCsv); setCsv();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = view.querySelector('#rep-out');
    await withLoading(e.submitter, async () => {
      try {
        const { data } = await get('/admin/reports/sales', { from: form.from.value, to: form.to.value });
        const s = data.summary;
        mount(out, html`<div class="stat-grid"><div class="stat"><span>Revenue</span><strong>${formatPrice(s.revenue)}</strong></div><div class="stat"><span>Orders</span><strong>${s.orders}</strong></div><div class="stat"><span>Units sold</span><strong>${s.units}</strong></div><div class="stat"><span>Avg. order value</span><strong>${formatPrice(s.averageOrderValue)}</strong></div></div>
          ${tableTemplate(data.headers, data.rows.map((r) => html`<tr>${r.map((c) => html`<td>${c}</td>`)}</tr>`), 'No sales in this period.')}`);
      } catch (err) { mount(out, errorState(err.message)); }
    });
  });
}
