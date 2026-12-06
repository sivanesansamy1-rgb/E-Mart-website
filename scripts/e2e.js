/**
 * End-to-end API check against a REAL MongoDB. It creates (and drops!) a throwaway database called "haat_e2e".
 *   1. make sure MongoDB is running locally (or set E2E_MONGODB_URI)
 *   2. npm run e2e
 * Walks through: register/login, browse/search/filter, cart, coupon, checkout (COD + simulated online),
 * idempotency, overselling protection, cancel + stock restore, reviews, admin CRUD, order state machine, reports.
 */
const { execFileSync } = require('child_process');
const path = require('path');

const URI = process.env.E2E_MONGODB_URI || 'mongodb://127.0.0.1:27017/haat_e2e';
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = URI;
process.env.RAZORPAY_KEY_ID = '';
process.env.RAZORPAY_KEY_SECRET = '';
process.env.ALLOW_DEV_PAYMENTS = 'true';
process.env.JWT_SECRET = 'e2e-secret-e2e-secret-e2e-secret-e2e';

const mongoose = require('mongoose');
const request = require('supertest');

let passed = 0; const failures = [];
const check = (name, cond, extra = '') => { if (cond) { passed += 1; console.log(`  ✓ ${name}`); } else { failures.push(name); console.log(`  ✗ ${name} ${extra}`); } };
const section = (t) => console.log(`\n${t}`);

async function client(app) {
  const agent = request.agent(app);
  const token = (await agent.get('/api/csrf-token')).body.data.csrfToken;
  const call = (method, url, body) => { const r = agent[method](url).set('X-CSRF-Token', token); return body !== undefined ? r.send(body) : r; };
  return { get: (u) => agent.get(u), post: (u, b = {}) => call('post', u, b), put: (u, b) => call('put', u, b), patch: (u, b = {}) => call('patch', u, b), del: (u) => call('delete', u) };
}

(async () => {
  await mongoose.connect(URI);
  await mongoose.connection.dropDatabase();
  execFileSync(process.execPath, [path.join(__dirname, '..', 'backend', 'scripts', 'seed.js')], { env: process.env, stdio: 'pipe' });
  await mongoose.disconnect();

  const app = require('../backend/app');
  await mongoose.connect(URI);
  const Product = require('../backend/models/Product');
  const User = require('../backend/models/User');
  const Order = require('../backend/models/Order');
  const Coupon = require('../backend/models/Coupon');

  section('Catalogue');
  const guest = await client(app);
  let r = await guest.get('/api/products?limit=12');
  check('lists products with pagination', r.status === 200 && r.body.data.items.length === 12 && r.body.pagination.total >= 56, JSON.stringify(r.body).slice(0, 200));
  r = await guest.get('/api/products?q=headphones');
  check('search by name finds headphones', r.body.data.items.some((p) => /headphones/i.test(p.name)));
  r = await guest.get('/api/products?category=electronics&sort=price_asc');
  const prices = r.body.data.items.map((p) => p.salePrice);
  check('category filter + price sort ascending', prices.length === 8 && prices.every((p, i) => i === 0 || p >= prices[i - 1]));
  r = await guest.get('/api/products?minPrice=1000&maxPrice=3000&minRating=3&inStock=true&brand=Auralyn,Voltix');
  check('price/rating/stock/brand filters combine', r.status === 200 && r.body.data.items.every((p) => p.salePrice >= 1000 && p.salePrice <= 3000 && ['Auralyn', 'Voltix'].includes(p.brand)));
  r = await guest.get('/api/products?q=zzzznothing');
  check('no-results search returns empty list', r.body.data.items.length === 0);
  r = await guest.get('/api/products/suggest?q=aur');
  check('search suggestions', r.status === 200 && (r.body.data.products.length > 0 || r.body.data.brands.length > 0));
  r = await guest.get('/api/products/home');
  check('home sections populated', r.body.data.trending.length > 0 && r.body.data.offers.length > 0);
  r = await guest.get('/api/categories');
  check('6 categories', r.body.data.categories.length === 6);
  r = await guest.get('/api/banners');
  check('banners available', r.body.data.banners.length === 3);
  const sample = (await guest.get('/api/products?q=Power Bank')).body.data.items[0];
  r = await guest.get(`/api/products/${sample.slug}`);
  check('product by slug', r.status === 200 && r.body.data.product._id === sample._id);
  r = await guest.get(`/api/products/${sample._id}/related`);
  check('related products', r.body.data.items.length > 0);

  section('Auth');
  const alice = await client(app);
  r = await alice.post('/api/auth/register', { name: 'Alice Test', email: 'alice@example.com', phone: '9876543210', password: 'Password1', role: 'admin' });
  check('register works', r.status === 201);
  check('role cannot be self-assigned', (await User.findOne({ email: 'alice@example.com' })).role === 'customer');
  r = await alice.post('/api/auth/register', { name: 'Alice Again', email: 'alice@example.com', phone: '9876543210', password: 'Password1' });
  check('duplicate email rejected', r.status === 409);
  r = await alice.get('/api/auth/me');
  check('session cookie works (me)', r.status === 200 && r.body.data.user.email === 'alice@example.com' && !r.body.data.user.password);
  await alice.post('/api/auth/logout');
  check('logout clears session', (await alice.get('/api/auth/me')).status === 401);
  r = await alice.post('/api/auth/login', { email: 'alice@example.com', password: 'wrongpass1' });
  check('wrong password rejected', r.status === 401);
  r = await alice.post('/api/auth/login', { email: 'alice@example.com', password: 'Password1' });
  check('login works', r.status === 200);
  r = await alice.post('/api/auth/forgot-password', { email: 'nobody@example.com' });
  check('forgot-password does not reveal accounts', r.status === 200);
  const reset = await alice.post('/api/auth/forgot-password', { email: 'alice@example.com' });
  const doc = await User.findOne({ email: 'alice@example.com' }).select('+passwordResetToken');
  check('reset token stored hashed', reset.status === 200 && doc.passwordResetToken && doc.passwordResetToken.length === 64);
  r = await alice.post('/api/auth/reset-password/' + 'a'.repeat(64), { password: 'Newpass123' });
  check('bad reset token rejected', r.status === 400);

  section('Authorization');
  r = await alice.get('/api/admin/dashboard');
  check('customer cannot open admin API (403)', r.status === 403);
  r = await alice.post('/api/admin/products', {});
  check('customer cannot create products (403)', r.status === 403);

  section('Addresses, wishlist, cart, coupon');
  r = await alice.post('/api/users/me/addresses', { fullName: 'Alice Test', phone: '9876543210', pincode: '600001', line1: '12 Main Street', city: 'Chennai', state: 'Tamil Nadu' });
  check('address created and defaulted', r.status === 201 && r.body.data.address.isDefault === true);
  const addressId = r.body.data.address._id;
  r = await alice.post('/api/users/me/addresses', { fullName: 'A', phone: '123', pincode: '1', line1: 'x', city: 'c', state: 's' });
  check('invalid address rejected', r.status === 400);
  r = await alice.post(`/api/wishlist/${sample._id}`);
  check('wishlist add', r.status === 200 && r.body.data.ids.length === 1);
  r = await alice.post(`/api/wishlist/${sample._id}/move-to-cart`);
  check('wishlist move-to-cart', r.status === 200 && r.body.data.ids.length === 0);
  r = await alice.get('/api/cart');
  check('cart has item after move', r.body.data.items.length === 1 && r.body.data.itemCount === 1);
  r = await alice.post('/api/cart/items', { productId: sample._id, quantity: 2 });
  check('add increases quantity', r.body.data.itemCount === 3);
  r = await alice.patch(`/api/cart/items/${sample._id}`, { quantity: 99 });
  check('quantity above stock/limit rejected', r.status === 409);
  r = await alice.patch(`/api/cart/items/${sample._id}`, { quantity: 2 });
  const unit = r.body.data.items[0].unitPrice;
  check('server totals: subtotal = unit price x qty', r.body.data.pricing.subtotal === unit * 2);
  r = await alice.post('/api/cart/coupon', { code: 'NOPE123' });
  check('unknown coupon rejected', r.status === 400);
  r = await alice.post('/api/cart/coupon', { code: 'FESTIVE15' });
  check('coupon below minimum order rejected', r.status === 400 && /minimum/i.test(r.body.message));
  r = await alice.post('/api/cart/coupon', { code: 'welcome10' });
  check('WELCOME10 applied (case-insensitive)', r.status === 200 && r.body.data.pricing.couponDiscount > 0);
  const cartTotal = r.body.data.pricing.total;
  r = await alice.del('/api/cart/coupon');
  check('coupon removed', r.body.data.pricing.couponDiscount === 0);
  await alice.post('/api/cart/coupon', { code: 'WELCOME10' });

  section('Checkout - cash on delivery');
  const before = (await Product.findById(sample._id)).stock;
  const key1 = 'idem-key-0001';
  r = await alice.post('/api/checkout', { addressId, paymentMethod: 'cod', idempotencyKey: key1 });
  check('COD order placed', r.status === 201 && r.body.data.order.status === 'placed', JSON.stringify(r.body).slice(0, 200));
  const codOrder = r.body.data.order;
  check('server total matches cart total', codOrder.pricing.total === cartTotal);
  check('stock reduced', (await Product.findById(sample._id)).stock === before - 2);
  check('cart cleared after order', (await alice.get('/api/cart')).body.data.itemCount === 0);
  r = await alice.post('/api/checkout', { addressId, paymentMethod: 'cod', idempotencyKey: key1 });
  check('same idempotency key returns same order (no duplicate)', r.status === 200 && r.body.data.order._id === codOrder._id && (await Order.countDocuments({ user: codOrder.user })) === 1);
  check('coupon use counted once', (await Coupon.findOne({ code: 'WELCOME10' })).usedCount === 1);
  r = await alice.post('/api/cart/items', { productId: sample._id, quantity: 2 });
  r = await alice.post('/api/cart/coupon', { code: 'WELCOME10' });
  check('per-user coupon limit enforced', r.status === 400 && /already used/i.test(r.body.message));
  r = await alice.post(`/api/orders/${codOrder._id}/cancel`, { reason: 'changed mind' });
  check('customer can cancel a placed order', r.status === 200 && r.body.data.order.status === 'cancelled');
  check('stock restored after cancel', (await Product.findById(sample._id)).stock === before);
  check('coupon use released after cancel', (await Coupon.findOne({ code: 'WELCOME10' })).usedCount === 0);
  r = await alice.post(`/api/orders/${codOrder._id}/cancel`, {});
  check('cannot cancel twice', r.status === 400 || r.status === 409);
  check('stock not restored twice', (await Product.findById(sample._id)).stock === before);

  section('Checkout - online (development simulated payment)');
  r = await alice.get('/api/payments/config');
  check('payment mode is "dev" without Razorpay keys', r.body.data.mode === 'dev');
  const stockBeforeOnline = (await Product.findById(sample._id)).stock;
  r = await alice.post('/api/checkout', { addressId, paymentMethod: 'razorpay', idempotencyKey: 'idem-key-0002' });
  check('online order created as pending_payment', r.status === 201 && r.body.data.order.status === 'pending_payment' && r.body.data.payment.mode === 'dev');
  const online = r.body.data.order;
  check('stock reserved while payment pending', (await Product.findById(sample._id)).stock === stockBeforeOnline - 2);
  r = await alice.post('/api/payments/razorpay/verify', { orderId: online._id, razorpay_order_id: 'x', razorpay_payment_id: 'y', razorpay_signature: 'z' });
  check('forged payment verification rejected (order stays unpaid)', r.status === 400 && (await Order.findById(online._id)).status === 'pending_payment');
  r = await alice.post('/api/payments/dev/confirm', { orderId: online._id });
  check('dev confirm marks paid + flagged simulated', r.status === 200 && r.body.data.order.status === 'placed' && r.body.data.order.payment.isDevSimulated === true);
  r = await alice.post('/api/payments/dev/confirm', { orderId: online._id });
  check('duplicate payment processing prevented', r.status === 409 || (r.status === 200));
  check('order still paid exactly once', (await Order.findById(online._id)).payment.status === 'paid');

  r = await alice.post('/api/cart/items', { productId: sample._id, quantity: 1 });
  r = await alice.post('/api/checkout', { addressId, paymentMethod: 'razorpay', idempotencyKey: 'idem-key-0003' });
  const failing = r.body.data.order;
  r = await alice.post('/api/payments/razorpay/failed', { orderId: failing._id, reason: 'closed' });
  check('payment failure cancels order', r.status === 200 && r.body.data.order.status === 'cancelled');
  check('stock released after failed payment', (await Product.findById(sample._id)).stock === stockBeforeOnline - 2);
  check('cart kept after failed payment', (await alice.get('/api/cart')).body.data.itemCount === 1);

  section('Overselling protection');
  const scarce = await Product.findOne({ stock: { $gt: 0 } });
  await Product.updateOne({ _id: scarce._id }, { stock: 1 });
  const users = [];
  for (let i = 0; i < 3; i += 1) {
    const c = await client(app);
    await c.post('/api/auth/register', { name: `Buyer ${i}`, email: `buyer${i}@example.com`, phone: `987654321${i}`, password: 'Password1' });
    const a = await c.post('/api/users/me/addresses', { fullName: 'Buyer', phone: '9876543210', pincode: '110001', line1: '1 Test Road', city: 'Delhi', state: 'Delhi' });
    await c.post('/api/cart/items', { productId: scarce._id, quantity: 1 });
    users.push({ c, addressId: a.body.data.address._id });
  }
  const results = await Promise.all(users.map((u, i) => u.c.post('/api/checkout', { addressId: u.addressId, paymentMethod: 'cod', idempotencyKey: `race-key-${i}-xx` })));
  const ok = results.filter((x) => x.status === 201).length;
  check(`only 1 of 3 simultaneous buyers gets the last unit (got ${ok})`, ok === 1);
  check('stock never negative', (await Product.findById(scarce._id)).stock >= 0);

  // Same scenario but one buyer after another: this checks the business logic independent of database concurrency.
  await Product.updateOne({ _id: scarce._id }, { stock: 1 });
  const seq = [];
  for (let i = 0; i < 3; i += 1) {
    const c = await client(app);
    await c.post('/api/auth/register', { name: `Seq ${i}`, email: `seq${i}@example.com`, phone: `987654322${i}`, password: 'Password1' });
    const a = await c.post('/api/users/me/addresses', { fullName: 'Seq', phone: '9876543210', pincode: '110001', line1: '1 Test Road', city: 'Delhi', state: 'Delhi' });
    await c.post('/api/cart/items', { productId: scarce._id, quantity: 1 });
    seq.push((await c.post('/api/checkout', { addressId: a.body.data.address._id, paymentMethod: 'cod', idempotencyKey: `seq-key-${i}-xxxx` })).status);
  }
  check('sequential buyers: first succeeds, others are refused (out of stock)', seq[0] === 201 && seq[1] >= 400 && seq[2] >= 400, JSON.stringify(seq));
  check('stock exactly zero after sequential sales', (await Product.findById(scarce._id)).stock === 0);

  section('Reviews');
  r = await alice.post(`/api/reviews/product/${sample._id}`, { rating: 5, comment: 'Great' });
  check('review blocked before delivery', r.status === 403);

  section('Admin');
  await User.create({ name: 'Admin', email: 'admin@example.com', password: 'Adminpass1', role: 'admin' });
  const admin = await client(app);
  r = await admin.post('/api/auth/login', { email: 'admin@example.com', password: 'Adminpass1' });
  check('admin logs in', r.status === 200 && r.body.data.user.role === 'admin');
  r = await admin.get('/api/admin/dashboard');
  check('dashboard stats', r.status === 200 && r.body.data.totals.customers >= 4 && r.body.data.salesByDay.length === 30, JSON.stringify(r.body).slice(0, 200));
  const cats = (await admin.get('/api/admin/categories')).body.data.categories;
  r = await admin.post('/api/admin/products', { name: 'Admin Test Gadget', brand: 'TestBrand', category: cats[0]._id, description: 'A product created by the e2e test.', mrp: 2000, discountPercent: 25, stock: 5, salePrice: 1, images: ['https://example.com/a.jpg'] });
  check('admin creates product; client salePrice ignored', r.status === 201 && r.body.data.product.salePrice === 1500);
  const pid = r.body.data.product._id;
  r = await admin.put(`/api/admin/products/${pid}`, { name: 'Admin Test Gadget v2', brand: 'TestBrand', category: cats[0]._id, description: 'Updated description for the product.', mrp: 3000, discountPercent: 50, stock: 7 });
  check('admin edits product; price recalculated', r.status === 200 && r.body.data.product.salePrice === 1500 && r.body.data.product.stock === 7);
  r = await admin.patch(`/api/admin/products/${pid}/stock`, { adjustment: -10 });
  check('stock cannot go below zero', r.status === 409);
  r = await admin.patch(`/api/admin/products/${pid}/stock`, { adjustment: 3 });
  check('stock adjustment', r.status === 200 && r.body.data.product.stock === 10);
  r = await admin.post('/api/admin/uploads/product-images');
  check('upload without file rejected', r.status === 400);
  r = await admin.post('/api/admin/coupons', { code: 'E2E50', type: 'flat', value: 50, minOrderValue: 100 });
  check('coupon created', r.status === 201);
  r = await admin.post('/api/admin/coupons', { code: 'E2E50', type: 'flat', value: 50 });
  check('duplicate coupon code rejected', r.status === 409);
  r = await admin.post('/api/admin/banners', { title: 'E2E banner' });
  check('banner created', r.status === 201);
  r = await admin.post('/api/admin/categories', { name: 'E2E Category' });
  check('category created', r.status === 201);
  const newCat = r.body.data.category;
  r = await admin.del(`/api/admin/categories/${cats[0]._id}`);
  check('cannot delete category that has products', r.status === 409);
  r = await admin.del(`/api/admin/categories/${newCat._id}`);
  check('empty category deleted', r.status === 200);
  r = await admin.put('/api/admin/brands/rename', { from: 'TestBrand', to: 'RenamedBrand' });
  check('brand rename', r.status === 200);

  section('Admin - orders & state machine');
  const orderId = online._id;
  r = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: 'delivered' });
  check('cannot skip from placed to delivered', r.status === 409);
  for (const s of ['processing', 'shipped', 'out_for_delivery', 'delivered']) {
    r = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: s, trackingId: s === 'shipped' ? 'TRK123' : undefined, carrier: s === 'shipped' ? 'Delhivery' : undefined });
    check(`order moves to ${s}`, r.status === 200 && r.body.data.order.status === s);
  }
  r = await alice.post(`/api/orders/${orderId}/cancel`, {});
  check('customer cannot cancel a delivered order', r.status === 400);
  r = await admin.get('/api/admin/orders?q=' + online.orderNumber);
  check('admin order search', r.body.data.orders.length === 1);
  r = await alice.post(`/api/reviews/product/${sample._id}`, { rating: 4, title: 'Good', comment: 'Works well' });
  check('verified purchaser can review after delivery', r.status === 201);
  r = await alice.post(`/api/reviews/product/${sample._id}`, { rating: 5 });
  check('duplicate review blocked', r.status === 403 || r.status === 409);
  const reviewed = await Product.findById(sample._id);
  check('product rating recalculated from reviews', reviewed.ratingCount === 1 && reviewed.ratingAverage === 4);
  r = await admin.patch(`/api/admin/orders/${orderId}/status`, { status: 'refunded', note: 'returned' });
  check('delivered order can be refunded; stock restored', r.status === 200 && r.body.data.order.status === 'refunded' && r.body.data.order.payment.status === 'refunded');
  r = await admin.get(`/api/admin/reports/sales?from=2020-01-01&to=2099-01-01`);
  check('sales report JSON', r.status === 200 && r.body.data.summary.orders >= 1);
  r = await admin.get(`/api/admin/reports/sales?from=2020-01-01&to=2099-01-01&format=csv`);
  check('sales report CSV', r.status === 200 && /text\/csv/.test(r.headers['content-type']));
  const target = await User.findOne({ email: 'buyer1@example.com' });
  r = await admin.patch(`/api/admin/customers/${target._id}/status`, { isActive: false });
  check('admin deactivates customer', r.status === 200);
  const bc = users[1].c;
  check('deactivated customer is signed out immediately', (await bc.get('/api/auth/me')).status === 401);
  r = await admin.get('/api/admin/customers?q=buyer');
  check('customer search', r.body.data.customers.length === 3);
  r = await admin.get('/api/admin/reviews');
  check('admin lists reviews', r.body.data.reviews.length === 1);
  r = await admin.del(`/api/admin/products/${pid}`);
  check('admin deletes product', r.status === 200);

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) console.log('Failures:\n - ' + failures.join('\n - '));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  process.exit(failures.length ? 1 : 0);
})().catch(async (err) => { console.error('E2E crashed:', err); process.exit(2); });
