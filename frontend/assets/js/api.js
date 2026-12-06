import { API_BASE } from './config.js';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const base = API_BASE.startsWith('http') ? API_BASE : `${window.location.origin}${API_BASE}`;
let csrfToken = null;

/** The server hands out a CSRF token; it must be sent back in a header on every write request. */
async function fetchCsrfToken() {
  const res = await fetch(`${base}/csrf-token`, { credentials: 'include' });
  const body = await res.json();
  csrfToken = body.data.csrfToken;
  return csrfToken;
}

/**
 * api('/products', { query: { page: 2 } })
 * api('/cart/items', { method: 'POST', body: { productId, quantity } })
 * Resolves with { data, pagination, message }. Rejects with ApiError (message is safe to show to users).
 */
export async function api(path, { method = 'GET', body, query, retry = true } = {}) {
  const url = new URL(`${base}${path}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
    });
  }

  const headers = { Accept: 'application/json' };
  const options = { method, headers, credentials: 'include' };
  if (method !== 'GET') {
    headers['X-CSRF-Token'] = csrfToken || (await fetchCsrfToken());
    if (body instanceof FormData) options.body = body; // browser sets the multipart header
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (response.ok) return { data: await response.text() };
    throw new ApiError('Unexpected response from the server', response.status);
  }
  const payload = await response.json();

  if (!response.ok) {
    // Token expired or cookie cleared: get a fresh token and retry once.
    if (response.status === 403 && payload?.errors?.code === 'CSRF' && retry) {
      await fetchCsrfToken();
      return api(path, { method, body, query, retry: false });
    }
    throw new ApiError(payload.message || 'Something went wrong', response.status, payload.errors);
  }
  return payload;
}

export const get = (path, query) => api(path, { query });
export const post = (path, body) => api(path, { method: 'POST', body });
export const put = (path, body) => api(path, { method: 'PUT', body });
export const patch = (path, body) => api(path, { method: 'PATCH', body });
export const del = (path) => api(path, { method: 'DELETE' });
