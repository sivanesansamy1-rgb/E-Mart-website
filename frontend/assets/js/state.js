/** Shared session state: who is logged in, cart count and wishlist ids. */
import { get, post } from './api.js';

let currentUser;                  // undefined = not loaded yet, null = guest
let loadingUser = null;
let cartCount = 0;
let wishlistIds = new Set();
let cartItemQuantities = new Map();

const notify = () => document.dispatchEvent(new CustomEvent('haat:counts'));

export async function loadUser(force = false) {
  if (currentUser !== undefined && !force) return currentUser;
  if (!loadingUser || force) {
    loadingUser = get('/auth/me').then((r) => r.data.user).catch(() => null).then((u) => { currentUser = u; return u; });
  }
  return loadingUser;
}
export const getUser = () => currentUser || null;
export const setUser = (user) => { currentUser = user; loadingUser = null; };

/** Redirects guests to the login page and returns null; returns the user otherwise. */
export async function requireLogin() {
  const user = await loadUser();
  if (!user) {
    const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.location.href = `/pages/login.html?next=${encodeURIComponent(next)}`;
    return null;
  }
  return user;
}

export async function refreshCounts() {
  const user = await loadUser();
  if (!user) { cartCount = 0; wishlistIds = new Set(); cartItemQuantities = new Map(); return notify(); }
  const [cart, wish] = await Promise.allSettled([get('/cart'), get('/wishlist')]);
  if (cart.status === 'fulfilled') {
    cartCount = cart.value.data.itemCount;
    setCartItems(cart.value.data.items);
  }
  if (wish.status === 'fulfilled') wishlistIds = new Set(wish.value.data.ids.map(String));
  notify();
}

let rawCartItems = [];

export const getCartCount = () => cartCount;
export const setCartCount = (n) => { cartCount = n; notify(); };
export const getCartItemQty = (id) => cartItemQuantities.get(String(id)) || 0;
export const getCartVariantQty = (id, size = '', color = '') => {
  const cleanSize = (size || '').trim().toLowerCase();
  const cleanColor = (color || '').trim().toLowerCase();
  const match = rawCartItems.find((i) =>
    String(i.productId) === String(id) &&
    (cleanSize ? (i.size || '').trim().toLowerCase() === cleanSize : true) &&
    (cleanColor ? (i.color || '').trim().toLowerCase() === cleanColor : true)
  );
  return match ? match.quantity : 0;
};
export const setCartItems = (items = []) => {
  rawCartItems = items;
  cartItemQuantities = new Map();
  items.forEach((i) => {
    const k = String(i.productId);
    cartItemQuantities.set(k, (cartItemQuantities.get(k) || 0) + Number(i.quantity));
  });
  notify();
};
export const isWishlisted = (id) => wishlistIds.has(String(id));
export const getWishlistCount = () => wishlistIds.size;
export const setWishlistIds = (ids) => { wishlistIds = new Set(ids.map(String)); notify(); };

export async function logout() {
  await post('/auth/logout');
  setUser(null);
  window.location.href = '/';
}
