import { get } from '../api.js';
import { html, mount, formatPrice, formatDateTime, statusBadge, errorState } from '../ui.js';
import { freshView, tableTemplate } from './common.js';
import { barChart } from './charts.js';

export default async function render(host) {
  const view = freshView(host);
  let days = 30;
  const load = async () => {
    mount(view, html`<div class="admin-head"><h1>Dashboard</h1></div><div class="stat-grid">${Array.from({ length: 4 }, () => html`<div class="skeleton" style="height:92px"></div>`)}</div><div class="skeleton" style="height:260px"></div>`);
    try {
      const { data } = await get('/admin/dashboard', { days });
      const t = data.totals;
      const maxStatus = Math.max(1, ...data.ordersByStatus.map((s) => s.count));
      mount(view, html`
        <div class="admin-head"><h1>Dashboard</h1><label class="row"><span class="small muted">Period</span><select class="select" id="days" style="width:auto">${[7, 14, 30, 60, 90].map((d) => html`<option value="${d}" ${d === days ? 'selected' : ''}>Last ${d} days</option>`)}</select></label></div>
        <div class="stat-grid">
          <div class="stat"><span>Total revenue</span><strong>${formatPrice(t.revenue)}</strong></div>
          <div class="stat"><span>Orders</span><strong>${t.orders.toLocaleString('en-IN')}</strong></div>
          <div class="stat"><span>Customers</span><strong>${t.customers.toLocaleString('en-IN')}</strong></div>
          <div class="stat"><span>Products</span><strong>${t.products.toLocaleString('en-IN')}</strong></div>
        </div>
        <div class="dash-grid">
          <section class="panel"><h2>Sales - last ${days} days</h2>${barChart(data.salesByDay.map((d) => ({ label: d.date.slice(5), value: d.revenue })))}</section>
          <section class="panel"><h2>Orders by status</h2>${data.ordersByStatus.length ? data.ordersByStatus.map((s) => html`<div class="bar-row"><span>${s.status.replace(/_/g, ' ')}</span><div class="bar-row__track"><div class="bar-row__fill" style="width:${Math.round((s.count / maxStatus) * 100)}%"></div></div><strong>${s.count}</strong></div>`) : html`<p class="muted">No orders yet.</p>`}
            <h3 style="margin-top:var(--space-5)">Top products</h3><ul class="mini-list">${data.topProducts.length ? data.topProducts.map((p) => html`<li><span>${p.name}</span><strong>${p.units} sold</strong></li>`) : html`<li class="muted">No sales yet.</li>`}</ul></section>
        </div>
        <div class="dash-grid">
          <section class="panel"><h2>Recent orders</h2>${tableTemplate(['Order', 'Customer', 'Total', 'Status', 'Placed'], data.recentOrders.map((o) => html`<tr><td><a href="#/orders?q=${o.orderNumber}">${o.orderNumber}</a></td><td>${o.user?.name || '-'}</td><td class="num">${formatPrice(o.pricing.total)}</td><td>${statusBadge(o.status)}</td><td>${formatDateTime(o.createdAt)}</td></tr>`), 'No orders yet.')}</section>
          <section class="panel"><h2>Low stock <span class="badge badge--danger">≤ ${data.lowStockThreshold}</span></h2>
            <ul class="mini-list">${data.lowStock.length ? data.lowStock.map((p) => html`<li><span>${p.name}</span><strong style="color:var(--chili-600)">${p.stock} left</strong></li>`) : html`<li class="muted">All products are well stocked.</li>`}</ul>
            <a class="btn btn--outline btn--sm" href="#/products?lowStock=true" style="margin-top:var(--space-3)">Manage stock</a></section>
        </div>`);
      view.querySelector('#days').addEventListener('change', (e) => { days = Number(e.target.value); load(); });
    } catch (err) { mount(view, errorState(err.message)); }
  };
  view.addEventListener('click', (e) => { if (e.target.dataset.action === 'retry') load(); });
  load();
}
