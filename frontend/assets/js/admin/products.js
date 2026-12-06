import { get, post, put, patch, del } from '../api.js';
import { html, mount, formatPrice, toast, toastError, confirmDialog, openModal, withLoading, errorState, debounce, productImage, resolveColorCode } from '../ui.js';
import { formAlert } from '../forms.js';
import { freshView, tableTemplate, pagerTemplate, yesNo } from './common.js';

const linesToArray = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const parseImageUrls = (text) =>
  (text || '')
    .split(/[\r\n]+/)
    .flatMap((line) => line.split(/,\s*(?=https?:\/\/|\/)/i))
    .flatMap((item) => (item.includes(',') && !item.includes('?') ? item.split(',') : [item]))
    .map((l) => l.replace(/^[,\s]+|[,\s]+$/g, '').trim())
    .filter(Boolean);

const parseColorLine = (line) => {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/(https?:\/\/[^\s]+|\/(?:uploads|assets)\/[^\s]+)/i);
  const image = urlMatch ? urlMatch[0] : '';
  const withoutUrl = trimmed.replace(image, '').replace(/:\s*$/, '').trim();

  let name = withoutUrl;
  let code = '';
  const hexMatch = withoutUrl.match(/#([0-9a-f]{3,8})\b/i);
  if (hexMatch) {
    code = hexMatch[0];
    name = withoutUrl.replace(code, '').replace(/[:,\s]+$/, '').replace(/^[:,\s]+/, '').trim();
  }
  if (!name && code) name = code;
  if (!code && name) code = resolveColorCode(name);
  return name ? { name, code, image } : null;
};

const parseSizeLine = (line) => {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx === -1) {
    return { name: trimmed };
  }
  const name = trimmed.slice(0, colonIdx).trim();
  const rest = trimmed.slice(colonIdx + 1).trim();

  let mrp = null;
  let salePrice = null;

  const mrpMatch = rest.match(/MRP\s*:?[\s₹]*([0-9]+)/i);
  if (mrpMatch) {
    mrp = Number(mrpMatch[1]);
  }

  const cleanRest = rest.replace(/\(.*?MRP.*?\)/gi, '').replace(/[^0-9]/g, ' ').trim();
  const prices = cleanRest.split(/\s+/).filter(Boolean).map(Number);
  if (prices.length > 0) {
    salePrice = prices[0];
  }

  const result = { name };
  if (salePrice !== null && !isNaN(salePrice) && salePrice > 0) {
    result.salePrice = salePrice;
    result.mrp = (mrp !== null && !isNaN(mrp) && mrp >= salePrice) ? mrp : salePrice;
  }
  return result;
};

function productForm(product, categories, brands, onSaved) {
  const p = product || { highlights: [], specifications: [], tags: [], images: [], colors: [], sizes: [], discountPercent: 0, featured: false, isActive: true };
  const { dialog, close } = openModal({
    title: product ? 'Edit product' : 'Add product', wide: true,
    closeOnBackdrop: false,
    closeOnEsc: false,
    body: html`<form id="product-form" novalidate><div id="pf-alert"></div>
      <div class="form-grid">
        <div class="field span-2"><label for="pf-name">Product name</label><input class="input" id="pf-name" name="name" required maxlength="160" value="${p.name || ''}"></div>
        <div class="field"><label for="pf-brand">Brand</label><input class="input" id="pf-brand" name="brand" list="brand-list" required maxlength="60" value="${p.brand || ''}"><datalist id="brand-list">${brands.map((b) => html`<option value="${b.name}">`)}</datalist></div>
        <div class="field"><label for="pf-cat">Category</label><select class="select" id="pf-cat" name="category" required><option value="">Select…</option>${categories.map((c) => html`<option value="${c._id}" ${(p.category?._id || p.category) === c._id ? 'selected' : ''}>${c.name}</option>`)}</select></div>
        <div class="field"><label for="pf-mrp">MRP (₹)</label><input class="input" id="pf-mrp" name="mrp" type="number" min="1" step="1" required value="${p.mrp || ''}"></div>
        <div class="field"><label for="pf-disc">Discount (%)</label><input class="input" id="pf-disc" name="discountPercent" type="number" min="0" max="90" step="1" value="${p.discountPercent ?? 0}"><div class="field__hint" id="price-preview"></div></div>
        <div class="field"><label for="pf-stock">Stock quantity</label><input class="input" id="pf-stock" name="stock" type="number" min="0" step="1" required value="${p.stock ?? 0}"></div>
        <div class="field"><label class="label">Options</label><label class="check"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}> Featured (shown as trending)</label><label class="check"><input type="checkbox" name="isActive" ${p.isActive !== false ? 'checked' : ''}> Visible in the store</label></div>
        <div class="field span-2"><label for="pf-desc">Description</label><textarea class="textarea" id="pf-desc" name="description" required minlength="10" maxlength="4000">${p.description || ''}</textarea></div>
        <div class="field span-2"><label for="pf-colors">Colors (one per line — e.g. "Matte Black", "Pantone Regatta #3668a6", or "Red #dc2626: imageUrl")</label><textarea class="textarea" id="pf-colors" name="colors" placeholder="e.g.&#10;Matte Black&#10;Pantone Regatta #3668a6&#10;Rose Gold: https://...">${(p.colors || []).map((c) => `${c.name}${/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c.code || '') ? ` ${c.code}` : ''}${c.image ? `: ${c.image}` : ''}`).join('\n')}</textarea></div>
        <div class="field span-2"><label for="pf-sizes">Sizes (one per line — e.g. "S: 699 (MRP 999)", "M: 799", "128 GB: 54999")</label><textarea class="textarea" id="pf-sizes" name="sizes" placeholder="e.g.&#10;S: 699 (MRP 999)&#10;M: 799 (MRP 1099)&#10;L: 899 (MRP 1199)">${(p.sizes || []).map((s) => `${s.name}: ${s.salePrice || ''}${s.mrp && s.mrp !== s.salePrice ? ` (MRP ${s.mrp})` : ''}`).join('\n')}</textarea></div>
        <div class="field"><label for="pf-tags">Search tags (comma separated)</label><input class="input" id="pf-tags" name="tags" value="${(p.tags || []).join(', ')}"></div>
        <div class="field"><label for="pf-high">Highlights (one per line)</label><textarea class="textarea" id="pf-high" name="highlights">${(p.highlights || []).join('\n')}</textarea></div>
        <div class="field"><label for="pf-spec">Specifications (Name: Value, one per line)</label><textarea class="textarea" id="pf-spec" name="specifications">${(p.specifications || []).map((s) => `${s.key}: ${s.value}`).join('\n')}</textarea></div>
        <div class="field span-2"><label for="pf-up">Upload images (JPG, PNG, WebP · max 2 MB each)</label><input class="input" id="pf-up" type="file" accept="image/jpeg,image/png,image/webp" multiple></div>
        <div class="field span-2"><label for="pf-img">Image URLs (one per line or comma-separated, first is the main image)</label><textarea class="textarea" id="pf-img" name="images">${(p.images || []).join('\n')}</textarea></div>
      </div></form>`,
    footer: html`<button class="btn btn--ghost" data-modal-close>Cancel</button><button class="btn btn--primary" id="pf-save">${product ? 'Save changes' : 'Create product'}</button>`,
  });
  const form = dialog.querySelector('#product-form');
  const preview = () => {
    const mrp = Number(form.mrp.value), d = Number(form.discountPercent.value || 0);
    dialog.querySelector('#price-preview').textContent = mrp ? `Sale price: ${formatPrice(Math.max(1, Math.round(mrp * (1 - d / 100))))} (final price is calculated by the server)` : '';
  };
  form.mrp.addEventListener('input', preview); form.discountPercent.addEventListener('input', preview); preview();

  dialog.querySelector('#pf-up').addEventListener('change', async (e) => {
    if (!e.target.files.length) return;
    const fd = new FormData();
    [...e.target.files].forEach((f) => fd.append('images', f));
    try {
      const res = await post('/admin/uploads/product-images', fd);
      form.images.value = [...parseImageUrls(form.images.value), ...res.data.urls].join('\n');
      toast(res.message, 'success');
    } catch (err) { toastError(err); }
    e.target.value = '';
  });

  dialog.querySelector('#pf-save').addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    const specs = linesToArray(form.specifications.value).map((line) => { const i = line.indexOf(':'); return i > 0 ? { key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() } : null; }).filter((s) => s && s.value);
    const colors = linesToArray(form.colors.value).map(parseColorLine).filter(Boolean);
    const sizes = linesToArray(form.sizes.value).map(parseSizeLine).filter(Boolean);
    const payload = {
      name: form.name.value.trim(), brand: form.brand.value.trim(), category: form.category.value,
      mrp: Number(form.mrp.value), discountPercent: Number(form.discountPercent.value || 0), stock: Number(form.stock.value),
      description: form.description.value.trim(), highlights: linesToArray(form.highlights.value), specifications: specs,
      tags: form.tags.value.split(',').map((t) => t.trim()).filter(Boolean), images: parseImageUrls(form.images.value),
      colors,
      sizes,
      featured: form.featured.checked, isActive: form.isActive.checked,
    };
    await withLoading(dialog.querySelector('#pf-save'), async () => {
      try {
        const res = product ? await put(`/admin/products/${product._id}`, payload) : await post('/admin/products', payload);
        toast(res.message, 'success'); close(); onSaved();
      } catch (err) { formAlert(dialog.querySelector('#pf-alert'), err.message); }
    });
  });
}

export default async function render(host, { query = {} } = {}) {
  const view = freshView(host);
  const state = { q: '', category: '', status: '', lowStock: query.lowStock === 'true', page: 1 };
  let categories = [], brands = [], items = [], threshold = 10;

  const draw = (pagination) => {
    mount(view.querySelector('#p-table'), html`${tableTemplate(['', 'Product', 'Category', 'Price', 'Stock', 'Featured', 'Visible', ''], items.map((p) => html`<tr>
      <td><img class="thumb" src="${productImage(p)}" alt="" loading="lazy"></td>
      <td><strong>${p.name}</strong><br><span class="small muted">${p.brand}</span></td><td>${p.category?.name || '-'}</td>
      <td class="num">${formatPrice(p.salePrice)}<br>${p.discountPercent ? html`<span class="small muted"><s>${formatPrice(p.mrp)}</s> · ${p.discountPercent}% off</span>` : ''}</td>
      <td class="num"><span class="badge ${p.stock === 0 ? 'badge--danger' : p.stock <= threshold ? 'badge--warn' : 'badge--success'}">${p.stock}</span></td>
      <td>${yesNo(p.featured)}</td><td>${yesNo(p.isActive)}</td>
      <td class="actions"><button class="btn btn--outline btn--sm" data-stock="${p._id}">Stock</button><button class="btn btn--outline btn--sm" data-edit="${p._id}">Edit</button><button class="btn btn--danger-outline btn--sm" data-delete="${p._id}">Delete</button></td></tr>`), 'No products match.')}${pagerTemplate(pagination)}`);
  };

  const load = async () => {
    mount(view.querySelector('#p-table'), html`<div class="skeleton" style="height:240px"></div>`);
    try {
      const { data, pagination } = await get('/admin/products', { q: state.q, category: state.category, status: state.status, lowStock: state.lowStock || '', page: state.page, limit: 12 });
      items = data.items; threshold = data.lowStockThreshold; draw(pagination);
    } catch (err) { mount(view.querySelector('#p-table'), errorState(err.message)); }
  };

  const [catRes, brandRes] = await Promise.all([get('/admin/categories'), get('/admin/brands')]).catch(() => [{ data: { categories: [] } }, { data: { brands: [] } }]);
  categories = catRes.data.categories; brands = brandRes.data.brands;

  mount(view, html`<div class="admin-head"><h1>Products & inventory</h1><button class="btn btn--primary" data-action="add">+ Add product</button></div>
    <div class="toolbar"><label class="visually-hidden" for="pq">Search</label><input class="input" id="pq" type="search" placeholder="Search name or brand">
      <label class="visually-hidden" for="pc">Category</label><select class="select" id="pc"><option value="">All categories</option>${categories.map((c) => html`<option value="${c._id}">${c.name}</option>`)}</select>
      <label class="visually-hidden" for="ps">Visibility</label><select class="select" id="ps"><option value="">Any visibility</option><option value="active">Visible</option><option value="inactive">Hidden</option></select>
      <label class="check"><input type="checkbox" id="pl" ${state.lowStock ? 'checked' : ''}> Low stock only</label></div><div id="p-table"></div>`);

  view.querySelector('#pq').addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); state.page = 1; load(); }, 300));
  view.querySelector('#pc').addEventListener('change', (e) => { state.category = e.target.value; state.page = 1; load(); });
  view.querySelector('#ps').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  view.querySelector('#pl').addEventListener('change', (e) => { state.lowStock = e.target.checked; state.page = 1; load(); });

  view.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.action === 'retry') return load();
    if (b.dataset.page) { state.page = Number(b.dataset.page); return load(); }
    if (b.dataset.action === 'add') return productForm(null, categories, brands, load);
    const product = items.find((p) => p._id === (b.dataset.edit || b.dataset.delete || b.dataset.stock));
    if (b.dataset.edit) productForm(product, categories, brands, load);
    if (b.dataset.delete && await confirmDialog({ title: `Delete “${product.name}”?`, message: 'It will be removed from carts, wishlists and reviews. Past orders keep their details.', confirmText: 'Delete product', danger: true })) {
      try { await del(`/admin/products/${product._id}`); toast('Product deleted', 'success'); load(); } catch (err) { toastError(err); }
    }
    if (b.dataset.stock) {
      const { dialog, close } = openModal({ title: `Update stock - ${product.name}`,
        body: html`<p>Current stock: <strong>${product.stock}</strong></p><div class="field"><label for="st-val">New stock quantity</label><input class="input" id="st-val" type="number" min="0" step="1" value="${product.stock}"></div><div class="field"><label for="st-adj">…or add / remove units</label><input class="input" id="st-adj" type="number" step="1" placeholder="e.g. 20 or -5"></div>`,
        footer: html`<button class="btn btn--ghost" data-modal-close>Cancel</button><button class="btn btn--primary" id="st-save">Update stock</button>` });
      dialog.querySelector('#st-save').addEventListener('click', async (ev) => {
        const adj = dialog.querySelector('#st-adj').value;
        const body = adj !== '' ? { adjustment: Number(adj) } : { stock: Number(dialog.querySelector('#st-val').value) };
        await withLoading(ev.target, async () => { try { await patch(`/admin/products/${product._id}/stock`, body); toast('Stock updated', 'success'); close(); load(); } catch (err) { toastError(err); } });
      });
    }
  });
  load();
}
