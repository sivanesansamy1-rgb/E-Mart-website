/** Shared helpers for the admin dashboard modules. */
import { get, post, put, del } from '../api.js';
import { html, mount, raw, formatDate, toast, toastError, confirmDialog, openModal, withLoading, errorState, emptyState } from '../ui.js';
import { formAlert } from '../forms.js';

export const pagerTemplate = (p) => (!p || p.totalPages <= 1 ? '' : html`<nav class="pagination" aria-label="Pagination"><button data-page="${p.page - 1}" ${p.hasPrev ? '' : 'disabled'}>‹</button><button aria-current="page">${p.page} / ${p.totalPages}</button><button data-page="${p.page + 1}" ${p.hasNext ? '' : 'disabled'}>›</button></nav>`);

/** Gives each module a fresh container so old event listeners disappear on navigation. */
export function freshView(host) { const view = document.createElement('div'); host.replaceChildren(view); return view; }

export const tableTemplate = (headers, rows, empty = 'Nothing to show yet.') =>
  rows.length ? html`<div class="table-wrap"><table class="table"><thead><tr>${headers.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead><tbody>${rows}</tbody></table></div>`
              : emptyState({ icon: '🗂️', title: empty });

export const yesNo = (v) => (v ? html`<span class="badge badge--success">Yes</span>` : html`<span class="badge">No</span>`);

/* ---------- generic CRUD screen for simple resources (categories, coupons, banners) ---------- */
const inputFor = (f, value) => {
  const id = `f-${f.name}`;
  const v = value === undefined || value === null ? (f.default ?? '') : value;
  if (f.type === 'checkbox') return html`<div class="field ${f.span2 ? 'span-2' : ''}"><label class="check"><input type="checkbox" name="${f.name}" id="${id}" ${(value ?? f.default) ? 'checked' : ''}> ${f.label}</label></div>`;
  let control;
  if (f.type === 'select') control = html`<select class="select" name="${f.name}" id="${id}">${f.options.map(([val, label]) => html`<option value="${val}" ${String(v) === String(val) ? 'selected' : ''}>${label}</option>`)}</select>`;
  else if (f.type === 'textarea') control = html`<textarea class="textarea" name="${f.name}" id="${id}" maxlength="${f.max || 500}">${v}</textarea>`;
  else control = html`<input class="input" name="${f.name}" id="${id}" type="${f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : f.type === 'color' ? 'color' : 'text'}" value="${f.type === 'date' && v ? String(v).slice(0, 10) : v}" ${f.required ? raw('required') : ''} ${f.min !== undefined ? raw(`min="${f.min}"`) : ''} ${f.max && f.type === 'number' ? raw(`max="${f.max}"`) : ''}>`;
  return html`<div class="field ${f.span2 ? 'span-2' : ''}"><label for="${id}">${f.label}</label>${control}${f.hint ? html`<div class="field__hint">${f.hint}</div>` : ''}</div>`;
};

const readField = (form, f) => {
  const el = form.elements[f.name];
  if (f.type === 'checkbox') return el.checked;
  const raw = el.value.trim();
  if (f.type === 'number') return raw === '' ? (f.default ?? 0) : Number(raw);
  if (f.type === 'date') return raw ? (f.endOfDay ? `${raw}T23:59:59.000Z` : `${raw}T00:00:00.000Z`) : null;
  return raw;
};

export function openFormModal({ title, fields, record, onSave, wide = false }) {
  const { dialog, close } = openModal({
    title, wide,
    body: html`<form id="crud-form" novalidate><div id="crud-alert"></div><div class="form-grid">${fields.map((f) => inputFor(f, record?.[f.name]))}</div></form>`,
    footer: html`<button class="btn btn--ghost" data-modal-close>Cancel</button><button class="btn btn--primary" id="crud-save">Save</button>`,
  });
  const form = dialog.querySelector('#crud-form');
  const submit = async () => {
    if (!form.reportValidity()) return;
    const payload = Object.fromEntries(fields.map((f) => [f.name, readField(form, f)]));
    await withLoading(dialog.querySelector('#crud-save'), async () => {
      try { await onSave(payload); close(); }
      catch (err) { formAlert(dialog.querySelector('#crud-alert'), err.message); }
    });
  };
  dialog.querySelector('#crud-save').addEventListener('click', submit);
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  return { dialog, close };
}

/**
 * crudScreen({ title, endpoint, listKey, singular, columns:[{label, cell(item)}], fields:[...], defaults, extraNote })
 * Builds a full list + add/edit/delete screen.
 */
export function crudScreen({ title, endpoint, listKey, singular, columns, fields, intro = '' }) {
  return async function render(host) {
    const view = freshView(host);
    let items = [];
    const draw = () => {
      mount(view, html`<div class="admin-head"><h1>${title}</h1><button class="btn btn--primary" data-action="add">+ Add ${singular}</button></div>${intro ? html`<p class="muted">${intro}</p>` : ''}
        ${tableTemplate([...columns.map((c) => c.label), ''], items.map((it) => html`<tr>${columns.map((c) => html`<td>${c.cell(it)}</td>`)}<td class="actions"><button class="btn btn--outline btn--sm" data-edit="${it._id}">Edit</button><button class="btn btn--danger-outline btn--sm" data-delete="${it._id}">Delete</button></td></tr>`), `No ${singular}s yet.`)}`);
    };
    const load = async () => {
      mount(view, html`<div class="skeleton" style="height:220px"></div>`);
      try { items = (await get(endpoint)).data[listKey]; draw(); } catch (err) { mount(view, errorState(err.message)); }
    };
    view.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.action === 'retry') return load();
      if (b.dataset.action === 'add') openFormModal({ title: `Add ${singular}`, fields, onSave: async (p) => { await post(endpoint, p); toast(`${singular[0].toUpperCase() + singular.slice(1)} created`, 'success'); load(); } });
      if (b.dataset.edit) { const rec = items.find((i) => i._id === b.dataset.edit); openFormModal({ title: `Edit ${singular}`, fields, record: rec, onSave: async (p) => { await put(`${endpoint}/${rec._id}`, p); toast(`${singular[0].toUpperCase() + singular.slice(1)} updated`, 'success'); load(); } }); }
      if (b.dataset.delete) {
        const rec = items.find((i) => i._id === b.dataset.delete);
        if (!(await confirmDialog({ title: `Delete this ${singular}?`, message: 'This cannot be undone.', confirmText: 'Delete', danger: true }))) return;
        try { await del(`${endpoint}/${rec._id}`); toast(`${singular[0].toUpperCase() + singular.slice(1)} deleted`, 'success'); load(); } catch (err) { toastError(err); }
      }
    });
    load();
  };
}

export { formatDate };
