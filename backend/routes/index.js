const router = require('express').Router();
const catalog = require('./catalog.routes');
const shopping = require('./shopping.routes');

router.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/products', catalog.products);
router.use('/categories', catalog.categories);
router.use('/banners', catalog.banners);
router.use('/newsletter', catalog.newsletter);
router.use('/cart', shopping.cartRouter);
router.use('/wishlist', shopping.wishlistRouter);
router.use('/coupons', shopping.couponRouter);
router.use('/checkout', shopping.checkoutRouter);
router.use('/orders', shopping.orderRouter);
router.use('/payments', shopping.paymentRouter);
router.use('/reviews', shopping.reviewRouter);
router.use('/admin', require('./admin.routes'));

module.exports = router;
