import { PLACEHOLDER_IMG } from './config.js';

/* ============ Safe HTML templating ============
 * html`<p>${userText}</p>` escapes every interpolated value automatically (prevents XSS).
 * Use raw(...) only for trusted markup, and nested html`` results are trusted automatically.
 */
class Raw { constructor(value) { this.value = value; } toString() { return this.value; } }
export const raw = (value) => new Raw(String(value));

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);

const renderValue = (value) => {
  if (value instanceof Raw) return value.value;
  if (Array.isArray(value)) return value.map(renderValue).join('');
  if (value === null || value === undefined || value === false) return '';
  return esc(value);
};

export function html(strings, ...values) {
  let out = '';
  strings.forEach((str, i) => { out += str; if (i < values.length) out += renderValue(values[i]); });
  return new Raw(out);
}

/** Put a template into an element. */
export const mount = (element, template) => { element.innerHTML = template instanceof Raw ? template.value : esc(template); return element; };

/* ============ Formatting ============ */
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatPrice = (n) => inr.format(Number(n) || 0);
export const formatPrice2 = (n) => inr2.format(Number(n) || 0);
export const formatDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(d).toLocaleDateString('en-IN', opts);
export const formatDateTime = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/* ============ Icons ============ */
const ICONS = {
  search: '<path d="M11 19a8 8 0 1 1 5.3-14 8 8 0 0 1-5.3 14zM21 21l-4.3-4.3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  heart: '<path d="M12 20.5s-8-4.6-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 6-8 10.6-8 10.6z"/>',
  cart: '<path d="M3 4h2.4l2.2 11h10.6l2-8H6.4"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  truck: '<path d="M2 6h11v10H2zM13 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
};
export const icon = (name, size = 24) =>
  raw(`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`);

export const LOGO_SVG = raw('<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 5h28l4 12H2z" fill="#f2a900"/><circle cx="6.5" cy="17" r="4.5" fill="#f2a900"/><circle cx="15.5" cy="17" r="4.5" fill="#fff"/><circle cx="24.5" cy="17" r="4.5" fill="#f2a900"/><circle cx="33.5" cy="17" r="4.5" fill="#fff"/><rect x="6" y="22" width="28" height="14" rx="2" fill="#fff"/><path d="M24 25h-8v8h8M16 29h6" stroke="#0e6f78" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>');

/* ============ Reusable fragments ============ */
export const stars = (rating) =>
  html`<span class="stars" style="--rating:${Number(rating) || 0}" role="img" aria-label="${Number(rating) || 0} out of 5 stars"></span>`;

export const productImage = (product) => (product.images && product.images[0]) || PLACEHOLDER_IMG;

export const cartButtonText = (qty) => {
  const n = Number(qty) || 0;
  if (n <= 0) return 'Add to cart';
  return n === 1 ? '1 element added to cart' : `${n} elements added to cart`;
};

export const skeletonCards = (count = 8) =>
  html`${Array.from({ length: count }, () => html`<div class="skeleton-card" aria-hidden="true"><div class="skeleton" style="aspect-ratio:1"></div><div class="skeleton" style="height:14px;margin-top:12px"></div><div class="skeleton" style="height:14px;width:60%"></div><div class="skeleton" style="height:18px;width:40%"></div></div>`)}`;

export const emptyState = ({ icon: emoji = '🛍️', title, text = '', actionHref, actionText }) =>
  html`<div class="empty"><div class="empty__icon" aria-hidden="true">${emoji}</div><h2>${title}</h2>${text ? html`<p>${text}</p>` : ''}${actionHref ? html`<a class="btn btn--primary" href="${actionHref}">${actionText}</a>` : ''}</div>`;

export const errorState = (message, retryLabel = 'Try again') =>
  html`<div class="empty" role="alert"><div class="empty__icon" aria-hidden="true">⚠️</div><h2>We could not load this</h2><p>${message}</p><button class="btn btn--primary" data-action="retry">${retryLabel}</button></div>`;

export const statusBadge = (status, label) => {
  const tone = { delivered: 'success', placed: 'info', processing: 'info', shipped: 'info', out_for_delivery: 'info', pending_payment: 'warn', cancelled: 'danger', refunded: 'danger' }[status] || '';
  return html`<span class="badge badge--${tone}">${label || status}</span>`;
};

/* ============ Toasts ============ */
export function toast(message, type = 'info', timeout = 4200) {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);
  }
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span>${esc(message)}</span><button class="toast__close" aria-label="Dismiss">×</button>`;
  const remove = () => el.remove();
  el.querySelector('button').addEventListener('click', remove);
  root.appendChild(el);
  if (timeout) setTimeout(remove, timeout);
}
export const toastError = (err) => toast(err?.message || 'Something went wrong', 'error', 6000);

/* ============ Dialogs ============ */
export function openModal({ title, body, footer = '', wide = false, closeOnBackdrop = false, closeOnEsc = false }) {
  const dialog = document.createElement('dialog');
  dialog.className = `modal${wide ? ' modal--wide' : ''}`;
  dialog.setAttribute('aria-labelledby', 'modal-title');
  mount(dialog, html`
    <div class="modal__header"><h2 id="modal-title">${title}</h2><button class="icon-btn" data-modal-close aria-label="Close dialog" style="color:var(--ink-700)">${icon('close', 20)}</button></div>
    <div class="modal__body">${body}</div>${footer ? html`<div class="modal__footer">${footer}</div>` : ''}`);
  document.body.appendChild(dialog);
  const close = () => { if (dialog.open) dialog.close(); };

  const triggerShake = () => {
    dialog.classList.remove('modal--shake');
    void dialog.offsetWidth; // force reflow
    dialog.classList.add('modal--shake');
    setTimeout(() => dialog.classList.remove('modal--shake'), 350);
  };

  dialog.addEventListener('click', (e) => {
    if (e.target.closest('[data-modal-close]')) {
      close();
    } else if (e.target === dialog) {
      if (closeOnBackdrop) {
        close();
      } else {
        triggerShake();
      }
    }
  });

  dialog.addEventListener('cancel', (e) => {
    if (!closeOnEsc) {
      e.preventDefault();
      triggerShake();
    }
  });

  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  return { dialog, close };
}

/** Resolves true / false. Always use this before destructive actions. */
export function confirmDialog({ title = 'Are you sure?', message = '', confirmText = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    const { dialog, close } = openModal({
      title,
      body: html`<p>${message}</p>`,
      footer: html`<button class="btn btn--ghost" data-modal-close>Cancel</button><button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-confirm>${confirmText}</button>`,
      closeOnBackdrop: true,
      closeOnEsc: true,
    });
    let answered = false;
    dialog.querySelector('[data-confirm]').addEventListener('click', () => { answered = true; close(); });
    dialog.addEventListener('close', () => resolve(answered));
  });
}

/* ============ Misc helpers ============ */
export const debounce = (fn, ms = 250) => { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; };

/** Disables a button and shows a spinner while an async action runs. */
export async function withLoading(button, action) {
  if (button) { button.classList.add('is-loading'); button.disabled = true; }
  try { return await action(); }
  finally { if (button) { button.classList.remove('is-loading'); button.disabled = false; } }
}

export const getQuery = () => Object.fromEntries(new URLSearchParams(window.location.search));
export function setQuery(params, { replace = true } = {}) {
  const url = new URL(window.location.href);
  url.search = '';
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) url.searchParams.set(k, v); });
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
}

/** Only allow redirects to paths on this site (prevents open-redirect abuse). */
export const safeNextPath = (value, fallback = '/') => (typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : fallback);

/* Recently viewed products live in this browser only. */
const RECENT_KEY = 'haat_recent';
export const getRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; } };
export const pushRecent = (id) => {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...getRecent().filter((x) => x !== id)].slice(0, 12))); } catch { /* storage unavailable */ }
};

/* ============ Color swatch helpers ============ */
const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOR_NAMES_MAP = {
  'black': '#18181b', 'matte black': '#18181b', 'jet black': '#0a0a0a', 'charcoal': '#334155', 'charcoal black': '#18181b', 'carbon black': '#0f172a', 'cosmic black': '#0f172a', 'phantom black': '#18181b', 'stealth black': '#1e1e24', 'classic black': '#18181b', 'obsidian black': '#111827', 'midnight black': '#18181b',
  'white': '#ffffff', 'pure white': '#ffffff', 'arctic white': '#f8fafc', 'retro white': '#f1f5f9', 'off white': '#fef9c3', 'warm white': '#fff8e7', 'cool daylight': '#e0f2fe', 'ivory': '#fffff0', 'cream': '#fffdd0',
  'gray': '#6b7280', 'grey': '#6b7280', 'silver': '#cbd5e1', 'silver frost': '#cbd5e1', 'platinum silver': '#e2e8f0', 'starlight silver': '#e2e8f0', 'space gray': '#4b5563', 'space grey': '#4b5563', 'titanium grey': '#334155', 'slate': '#475569', 'slate grey': '#475569', 'slate gray': '#475569', 'corsair': '#3b4652', 'pantone corsair': '#3b4652',
  'blue': '#2563eb', 'navy': '#1e3a8a', 'navy blue': '#1e3a8a', 'midnight blue': '#1e3a5f', 'midnight navy': '#1e3a8a', 'royal blue': '#1d4ed8', 'electric blue': '#2563eb', 'sky blue': '#38bdf8', 'baby blue': '#7dd3fc', 'ocean blue': '#0284c7', 'ocean teal': '#0e7490', 'teal': '#0f766e', 'cyan': '#06b6d4', 'celestial blue': '#1e40af', 'mystic blue': '#1e293b', 'deep blue': '#172554', 'fluidity': '#8ec8dc', 'pantone fluidity': '#8ec8dc', 'regatta': '#3668a6', 'pantone regatta': '#3668a6',
  'red': '#dc2626', 'carbon red': '#dc2626', 'crimson': '#991b1b', 'crimson red': '#991b1b', 'ruby': '#e11d48', 'ruby red': '#e11d48', 'cherry': '#be123c', 'cherry red': '#be123c', 'wine': '#831843', 'burgundy': '#831843', 'maroon': '#800000',
  'pink': '#ec4899', 'rose': '#f43f5e', 'rose gold': '#b76e79', 'coral': '#f97316', 'sunset coral': '#f97316', 'blush': '#fbcfe8', 'blush pink': '#fbcfe8', 'hot pink': '#ec4899', 'salmon': '#fa8072',
  'green': '#16a34a', 'forest green': '#166534', 'emerald': '#059669', 'emerald green': '#059669', 'aurora emerald': '#065f46', 'mint': '#6ee7b7', 'mint green': '#6ee7b7', 'sage': '#84a98c', 'sage green': '#84a98c', 'olive': '#65a30d', 'olive green': '#4d7c0f', 'army green': '#4b5320', 'lime': '#84cc16', 'lime green': '#84cc16', 'khaki': '#c3b091',
  'yellow': '#eab308', 'mustard': '#ca8a04', 'mustard yellow': '#ca8a04', 'gold': '#d97706', 'titanium gold': '#d97706', 'amber': '#f59e0b', 'orange': '#f97316', 'tangerine': '#ea580c', 'peach': '#ffdab9',
  'purple': '#9333ea', 'twilight purple': '#581c87', 'deep purple': '#581c87', 'violet': '#7c3aed', 'lavender': '#c084fc', 'lilac': '#c8a2c8', 'indigo': '#4f46e5', 'magenta': '#d946ef', 'neon': '#6366f1', 'cyber neon': '#6366f1', 'rgb ambient': '#8b5cf6',
  'brown': '#78350f', 'tan': '#d2b48c', 'beige': '#f5f5dc', 'sand': '#e6c280', 'caramel': '#c68642', 'chocolate': '#7b3f00', 'espresso': '#3d2314', 'copper': '#b87333', 'bronze': '#cd7f32',
};
const COLOR_MAP_KEYS = Object.keys(COLOR_NAMES_MAP).sort((a, b) => b.length - a.length);
const FALLBACK_SWATCHES = ['#334155', '#2563eb', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#059669', '#4f46e5'];

const isCssColor = (val) => {
  const s = String(val || '').trim();
  if (!s) return false;
  if (HEX_COLOR_RE.test(s)) return true;
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', s);
};

export function resolveColorCode(name = '') {
  const clean = String(name || '').toLowerCase().trim().replace(/\s+/g, ' ');
  if (!clean) return '#4b5563';
  if (COLOR_NAMES_MAP[clean]) return COLOR_NAMES_MAP[clean];
  const words = new Set(clean.split(/[\s\-_/]+/));
  const wordMatch = COLOR_MAP_KEYS.find((k) => (k.includes(' ') ? clean.includes(k) : words.has(k)));
  if (wordMatch) return COLOR_NAMES_MAP[wordMatch];
  if (isCssColor(clean)) return clean;
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) hash = (hash * 31 + clean.charCodeAt(i)) | 0;
  return FALLBACK_SWATCHES[Math.abs(hash) % FALLBACK_SWATCHES.length];
}

export const swatchColor = (color) => {
  if (!color) return '#4b5563';
  if (typeof color === 'string') return isCssColor(color) ? color.trim() : resolveColorCode(color);
  if (isCssColor(color.code)) return color.code.trim();
  return resolveColorCode(color.name || '');
};

/* Broken product images fall back to a local placeholder instead of showing a broken icon. */
window.addEventListener('error', (event) => {
  const target = event.target;
  if (target && target.tagName === 'IMG' && !target.dataset.fallbackApplied) {
    target.dataset.fallbackApplied = '1';
    target.src = PLACEHOLDER_IMG;
  }
}, true);
