import { BRAND } from '../config.js';
import { post } from '../api.js';
import { initLayout } from '../components/layout.js';
import { setUser, refreshCounts } from '../state.js';
import { html, mount, withLoading, getQuery, safeNextPath } from '../ui.js';
import { field, passwordField, bindPasswordToggles, validateForm, rules, formAlert, showServerErrors } from '../forms.js';

const page = document.body.dataset.page;
const root = document.getElementById('auth-root');
const next = safeNextPath(getQuery().next, '/');

const templates = {
  login: () => html`<form id="auth-form" autocomplete="off" novalidate><div id="form-alert"></div>
      ${field({ id: 'email', name: 'email', label: 'Email', type: 'email', autocomplete: 'off', required: true })}
      ${passwordField({ id: 'password', name: 'password', label: 'Password', autocomplete: 'new-password' })}
      <p class="small" style="text-align:right"><a href="/pages/forgot-password.html">Forgot password?</a></p>
      <button class="btn btn--primary btn--block btn--lg" type="submit">Log in</button>
      <p class="small muted" style="margin-top:var(--space-4);text-align:center">New to ${BRAND}? <a href="/pages/register.html${location.search}">Create an account</a></p></form>`,
  register: () => html`<form id="auth-form" novalidate><div id="form-alert"></div>
      ${field({ id: 'name', name: 'name', label: 'Full name', autocomplete: 'name', required: true, maxlength: 80 })}
      ${field({ id: 'email', name: 'email', label: 'Email', type: 'email', autocomplete: 'email', required: true })}
      ${field({ id: 'phone', name: 'phone', label: 'Mobile number', type: 'tel', autocomplete: 'tel-national', inputmode: 'numeric', maxlength: 10, required: true })}
      ${passwordField({ id: 'password', name: 'password', label: 'Password', autocomplete: 'new-password', hint: 'At least 8 characters, with letters and numbers.', meter: true })}
      <button class="btn btn--primary btn--block btn--lg" type="submit">Create account</button>
      <p class="small muted" style="margin-top:var(--space-4);text-align:center">Already have an account? <a href="/pages/login.html${location.search}">Log in</a></p></form>`,
  forgot: () => html`<form id="auth-form" novalidate><div id="form-alert"></div>
      ${field({ id: 'email', name: 'email', label: 'Email', type: 'email', autocomplete: 'email', required: true })}
      <button class="btn btn--primary btn--block btn--lg" type="submit">Send reset link</button>
      <p class="small" style="margin-top:var(--space-4);text-align:center"><a href="/pages/login.html">Back to log in</a></p></form>`,
  reset: () => html`<form id="auth-form" novalidate><div id="form-alert"></div>
      ${passwordField({ id: 'password', name: 'password', label: 'New password', autocomplete: 'new-password', meter: true, hint: 'At least 8 characters, with letters and numbers.' })}
      ${passwordField({ id: 'confirmPassword', name: 'confirmPassword', label: 'Confirm new password', autocomplete: 'new-password' })}
      <button class="btn btn--primary btn--block btn--lg" type="submit">Update password</button></form>`,
};

const schemas = {
  login: { email: [rules.required('Email'), rules.email()], password: [rules.required('Password')] },
  register: { name: [rules.required('Name'), rules.minLength(2, 'Name')], email: [rules.required('Email'), rules.email()], phone: [rules.required('Mobile number'), rules.phone()], password: [rules.password()] },
  forgot: { email: [rules.required('Email'), rules.email()] },
  reset: { password: [rules.password()], confirmPassword: [rules.matches('password', 'Passwords do not match')] },
};

const actions = {
  login: (v) => post('/auth/login', { email: v.email, password: v.password }),
  register: (v) => post('/auth/register', { name: v.name, email: v.email, phone: v.phone, password: v.password }),
  forgot: (v) => post('/auth/forgot-password', { email: v.email }),
  reset: (v) => {
    const token = getQuery().token;
    if (!token) throw new Error('This reset link is incomplete. Please request a new one.');
    return post(`/auth/reset-password/${encodeURIComponent(token)}`, { password: v.password });
  },
};

async function init() {
  const user = await initLayout();
  if (user && (page === 'login' || page === 'register')) { window.location.replace(next); return; }

  mount(root, templates[page]());
  bindPasswordToggles(root);
  const form = document.getElementById('auth-form');
  const alertBox = document.getElementById('form-alert');

  if (page === 'login') {
    const clearInputs = () => {
      const emailInput = form.querySelector('#email');
      const passInput = form.querySelector('#password');
      if (emailInput && document.activeElement !== emailInput) emailInput.value = '';
      if (passInput && document.activeElement !== passInput) passInput.value = '';
    };
    clearInputs();
    setTimeout(clearInputs, 50);
    setTimeout(clearInputs, 250);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formAlert(alertBox, '');
    const { ok, values } = validateForm(form, schemas[page]);
    if (!ok) return;
    await withLoading(form.querySelector('button[type="submit"]'), async () => {
      try {
        const res = await actions[page](values);
        if (page === 'forgot') {
          formAlert(alertBox, res.message, 'success');
          form.reset();
        } else {
          setUser(res.data.user);
          await refreshCounts();
          window.location.href = page === 'reset' ? '/' : next;
        }
      } catch (err) {
        formAlert(alertBox, err.message);
        showServerErrors(form, err.details);
      }
    });
  });
}
init();
