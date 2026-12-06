/** Logged-in shopping routes: cart, wishlist, coupons, checkout, orders, payments, reviews. */
const express = require('express');
const { Joi, objectId, idParam } = require('../validators/common');
const shop = require('../validators/shop.validators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { paymentLimiter } = require('../middleware/rateLimiters');
const cart = require('../controllers/cartController');
const wishlist = require('../controllers/wishlistController');
const coupons = require('../controllers/couponController');
const orders = require('../controllers/orderController');
const payments = require('../controllers/paymentController');
const reviews = require('../controllers/reviewController');

const productIdParam = Joi.object({ productId: objectId.required() });

/* ---- cart ---- */
const cartRouter = express.Router();
cartRouter.use(protect);
cartRouter.get('/', cart.getCart);
cartRouter.delete('/', cart.clear);
cartRouter.post('/items', validate(shop.addCartItem), cart.addItem);
cartRouter.patch('/items/:productId', validate(productIdParam, 'params'), validate(shop.updateCartItem), cart.updateItem);
cartRouter.delete('/items/:productId', validate(productIdParam, 'params'), cart.removeItem);
cartRouter.post('/coupon', validate(shop.couponCode), cart.applyCoupon);
cartRouter.delete('/coupon', cart.removeCoupon);

/* ---- wishlist ---- */
const wishlistRouter = express.Router();
wishlistRouter.use(protect);
wishlistRouter.get('/', wishlist.getWishlist);
wishlistRouter.post('/:productId', validate(productIdParam, 'params'), wishlist.add);
wishlistRouter.delete('/:productId', validate(productIdParam, 'params'), wishlist.remove);
wishlistRouter.post('/:productId/move-to-cart', validate(productIdParam, 'params'), wishlist.moveToCart);

/* ---- coupons ---- */
const couponRouter = express.Router();
couponRouter.get('/available', coupons.available);
couponRouter.post('/validate', protect, validate(shop.couponCode), coupons.validate);

/* ---- checkout ---- */
const checkoutRouter = express.Router();
checkoutRouter.use(protect);
checkoutRouter.get('/summary', orders.checkoutSummary);
checkoutRouter.post('/', paymentLimiter, validate(shop.checkout), orders.placeOrder);

/* ---- orders ---- */
const orderRouter = express.Router();
orderRouter.use(protect);
orderRouter.get('/', orders.myOrders);
orderRouter.get('/:id', validate(idParam, 'params'), orders.getMyOrder);
orderRouter.post('/:id/cancel', validate(idParam, 'params'), validate(shop.cancelOrder), orders.cancelMyOrder);

/* ---- payments ---- */
const paymentRouter = express.Router();
paymentRouter.get('/config', payments.getConfig);
paymentRouter.use(protect, paymentLimiter);
paymentRouter.post('/razorpay/verify', validate(shop.verifyPayment), payments.verifyRazorpay);
paymentRouter.post('/razorpay/failed', validate(shop.paymentFailed), payments.paymentFailed);
paymentRouter.post('/dev/confirm', validate(shop.devConfirm), payments.devConfirm);

/* ---- reviews ---- */
const reviewRouter = express.Router();
reviewRouter.get('/product/:productId', validate(productIdParam, 'params'), reviews.listForProduct);
reviewRouter.get('/product/:productId/eligibility', protect, validate(productIdParam, 'params'), reviews.eligibility);
reviewRouter.post('/product/:productId', protect, validate(productIdParam, 'params'), validate(shop.review), reviews.create);
reviewRouter.delete('/:id', protect, validate(idParam, 'params'), reviews.removeOwn);

module.exports = { cartRouter, wishlistRouter, couponRouter, checkoutRouter, orderRouter, paymentRouter, reviewRouter };
