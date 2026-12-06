/** Small form helpers: accessible fields, client-side validation, password toggle. */
import { html, raw, icon } from './ui.js';

export const field = ({ id, name, label, type = 'text', value = '', placeholder = '', autocomplete = '', required = false, hint = '', maxlength = '', inputmode = '', min = '', max = '', step = '' }) => html`
  <div class="field">
    <label for="${id}">${label}${required ? html` <span aria-hidden="true" style="color:var(--chili-600)">*</span>` : ''}</label>
    <input class="input" id="${id}" name="${name}" type="${type}" value="${value}" placeholder="${placeholder}"
      ${autocomplete ? raw(`autocomplete="${autocomplete}"`) : ''} ${required ? raw('required') : ''} ${maxlength ? raw(`maxlength="${maxlength}"`) : ''}
      ${inputmode ? raw(`inputmode="${inputmode}"`) : ''} ${min !== '' ? raw(`min="${min}"`) : ''} ${max !== '' ? raw(`max="${max}"`) : ''} ${step !== '' ? raw(`step="${step}"`) : ''}
      aria-describedby="${id}-err${hint ? ` ${id}-hint` : ''}">
    ${hint ? html`<div class="field__hint" id="${id}-hint">${hint}</div>` : ''}
    <div class="field__error" id="${id}-err" role="alert"></div>
  </div>`;

export const passwordField = ({ id, name, label, autocomplete = 'current-password', hint = '', meter = false }) => html`
  <div class="field">
    <label for="${id}">${label}</label>
    <div class="input-group">
      <input class="input" id="${id}" name="${name}" type="password" autocomplete="${autocomplete}" required maxlength="72" aria-describedby="${id}-err${hint ? ` ${id}-hint` : ''}">
      <button type="button" class="input-group__btn" data-toggle-password="${id}" aria-label="Show password" aria-pressed="false">${icon('eye', 20)}</button>
    </div>
    ${meter ? html`<div class="pw-meter" aria-hidden="true"><span id="${id}-meter"></span></div>` : ''}
    ${hint ? html`<div class="field__hint" id="${id}-hint">${hint}</div>` : ''}
    <div class="field__error" id="${id}-err" role="alert"></div>
  </div>`;

export function bindPasswordToggles(root) {
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-toggle-password]');
    if (!btn) return;
    const input = root.querySelector(`#${btn.dataset.togglePassword}`);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.innerHTML = icon(show ? 'eye-off' : 'eye', 20).value;
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
  root.addEventListener('input', (e) => {
    const meter = root.querySelector(`#${e.target.id}-meter`);
    if (!meter) return;
    const v = e.target.value;
    const score = [v.length >= 8, /[a-z]/i.test(v) && /\d/.test(v), v.length >= 12, /[^A-Za-z0-9]/.test(v) && /[A-Z]/.test(v)].filter(Boolean).length;
    meter.style.width = `${score * 25}%`;
    meter.style.background = ['#d03a27', '#d03a27', '#f2a900', '#1b8a4a', '#1b8a4a'][score];
  });
}

/* ---- validation rules: each returns an error message or '' ---- */
export const rules = {
  required: (label) => (v) => (v ? '' : `${label} is required`),
  minLength: (n, label) => (v) => (v.length >= n ? '' : `${label} must be at least ${n} characters`),
  email: () => (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address'),
  phone: (optional = false) => (v) => (optional && !v ? '' : /^[6-9]\d{9}$/.test(v) ? '' : 'Enter a valid 10-digit mobile number'),
  pincode: () => (v) => (/^[1-9]\d{5}$/.test(v) ? '' : 'Enter a valid 6-digit pincode'),
  password: () => (v) => (v.length < 8 ? 'Password must be at least 8 characters' : !/[A-Za-z]/.test(v) || !/\d/.test(v) ? 'Include at least one letter and one number' : ''),
  matches: (otherName, message) => (v, form) => (v === form.elements[otherName].value ? '' : message),
};

const NO_TRIM = new Set(['password', 'newPassword', 'currentPassword', 'confirmPassword']);

/** schema = { fieldName: [rule, rule] }. Returns { ok, values }. Shows errors under each field. */
export function validateForm(form, schema) {
  const values = {};
  let ok = true;
  let firstBad = null;
  for (const [name, checks] of Object.entries(schema)) {
    const input = form.elements[name];
    const raw = input.value;
    const value = NO_TRIM.has(name) ? raw : raw.trim();
    values[name] = value;
    let message = '';
    for (const check of checks) { message = check(value, form); if (message) break; }
    setFieldError(form, input, message);
    if (message) { ok = false; firstBad = firstBad || input; }
  }
  firstBad?.focus();
  return { ok, values };
}

export function setFieldError(form, input, message) {
  const err = form.querySelector(`#${input.id}-err`);
  if (err) err.textContent = message || '';
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

/** Show server-side validation details beneath matching fields (if any). */
export function showServerErrors(form, details) {
  if (!Array.isArray(details)) return;
  details.forEach((d) => { const input = form.elements[d.field]; if (input && input.id) setFieldError(form, input, d.message); });
}

export const formAlert = (container, message, type = 'error') => {
  container.innerHTML = '';
  if (!message) return;
  const div = document.createElement('div');
  div.className = `alert alert--${type}`;
  div.setAttribute('role', type === 'error' ? 'alert' : 'status');
  div.textContent = message;
  container.appendChild(div);
};
