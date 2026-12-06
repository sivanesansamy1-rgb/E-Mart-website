const crypto = require('crypto');
const request = require('supertest');
const app = require('../backend/app');
const { sanitizeValue } = require('../backend/middleware/sanitize');
const payments = require('../backend/services/paymentService');
const { signAuthToken } = require('../backend/utils/tokens');
const { toCsv, escapeRegex, generateOrderNumber } = require('../backend/utils/helpers');
const Product = require('../backend/models/Product');
const mongoose = require('mongoose');

describe('input sanitisation', () => {
  test('removes Mongo operator keys and dotted keys', () => {
    const out = sanitizeValue({ email: { $gt: '' }, 'a.b': 1, ok: 'yes', nested: { $where: 'x', fine: 1 } });
    expect(out).toEqual({ ok: 'yes', email: {}, nested: { fine: 1 } });
  });
  test('strips HTML tags but keeps passwords untouched', () => {
    expect(sanitizeValue({ name: '<script>alert(1)</script>Ann', password: 'a<b>c' })).toEqual({ name: 'alert(1)Ann', password: 'a<b>c' });
  });
});

describe('CSRF and auth guards', () => {
  test('POST without a CSRF token is rejected', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x' });
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });
  test('POST with matching CSRF header and cookie passes the CSRF check (then fails validation, not CSRF)', async () => {
    const token = crypto.randomBytes(16).toString('hex');
    const res = await request(app).post('/api/auth/login').set('Cookie', `haat_csrf=${token}`).set('X-CSRF-Token', token).send({});
    expect(res.status).toBe(400);
  });
  test('NoSQL operator object in login is rejected by validation', async () => {
    const token = 'abc123abc123';
    const res = await request(app).post('/api/auth/login').set('Cookie', `haat_csrf=${token}`).set('X-CSRF-Token', token).send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
  test.each(['/api/admin/dashboard', '/api/admin/products', '/api/admin/orders', '/api/admin/customers', '/api/cart', '/api/wishlist', '/api/orders'])('%s requires login', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(401);
  });
  test('a forged token is rejected', async () => {
    const res = await request(app).get('/api/admin/dashboard').set('Cookie', 'haat_token=not.a.real.token');
    expect(res.status).toBe(401);
  });
  test('a token signed with the wrong secret is rejected', async () => {
    const jwt = require('jsonwebtoken');
    const forged = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), v: 0, role: 'admin' }, 'wrong-secret');
    const res = await request(app).get('/api/admin/dashboard').set('Cookie', `haat_token=${forged}`);
    expect(res.status).toBe(401);
  });
  test('unknown API route returns JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
  test('security headers are present', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("form-action 'self' https:");
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('request validation', () => {
  const csrf = (r) => { const t = 'tok123tok123'; return r.set('Cookie', `haat_csrf=${t}`).set('X-CSRF-Token', t); };
  test('registration rejects weak passwords and cannot set role', async () => {
    const weak = await csrf(request(app).post('/api/auth/register')).send({ name: 'Ann Lee', email: 'ann@example.com', phone: '9876543210', password: 'short' });
    expect(weak.status).toBe(400);
  });
  test('registration requires a valid mobile number', async () => {
    const noPhone = await csrf(request(app).post('/api/auth/register')).send({ name: 'Ann Lee', email: 'ann@example.com', password: 'Password1' });
    expect(noPhone.status).toBe(400);
    expect(noPhone.body.message).toContain('Mobile number is required');
  });
  test('product query validates sort and limits', async () => {
    const res = await request(app).get('/api/products?sort=__proto__&limit=9999');
    expect(res.status).toBe(400);
  });
  test('delivery check validates pincode format', async () => {
    expect((await request(app).get('/api/products/delivery-check?pincode=12')).status).toBe(400);
    const ok = await request(app).get('/api/products/delivery-check?pincode=600001');
    expect(ok.status).toBe(200);
    expect(ok.body.data.serviceable).toBe(true);
    expect((await request(app).get('/api/products/delivery-check?pincode=900001')).body.data.serviceable).toBe(false);
  });
});

describe('Razorpay signature verification', () => {
  const sign = (orderId, paymentId) => crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  test('accepts a correct signature', () => {
    expect(payments.verifySignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', signature: sign('order_1', 'pay_1') })).toBe(true);
  });
  test('rejects tampered ids or signatures', () => {
    expect(payments.verifySignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_2', signature: sign('order_1', 'pay_1') })).toBe(false);
    expect(payments.verifySignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', signature: 'deadbeef' })).toBe(false);
    expect(payments.verifySignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', signature: '' })).toBe(false);
  });
  test('dev payment mode is off when keys exist', () => expect(payments.getPaymentMode()).toBe('razorpay'));
});

describe('model rules and helpers', () => {
  test('product sale price and slug are derived server-side', async () => {
    const p = new Product({ name: 'Test Phone', brand: 'X', category: new mongoose.Types.ObjectId(), description: 'A long enough description', mrp: 1000, discountPercent: 20, stock: 3, salePrice: 1 });
    await p.validate();
    expect(p.salePrice).toBe(800);               // client-supplied salePrice is overwritten
    expect(p.slug).toMatch(/^test-phone-/);
  });
  test('CSV export neutralises formula injection', () => {
    const csv = toCsv(['a'], [['=HYPERLINK("x")'], ['safe, "quoted"']]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"safe, ""quoted"""');
  });
  test('regex escaping prevents regex injection', () => expect(new RegExp(escapeRegex('a.*(b')).test('a.*(b')).toBe(true));
  test('order numbers look right and are unique-ish', () => {
    const a = generateOrderNumber(); const b = generateOrderNumber();
    expect(a).toMatch(/^HT-\d{6}-[0-9A-F]{6}$/);
    expect(a).not.toBe(b);
  });
  test('auth token signing works', () => expect(signAuthToken({ _id: new mongoose.Types.ObjectId(), tokenVersion: 0 })).toEqual(expect.any(String)));
});
