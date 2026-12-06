const router = require('express').Router();
const { idParam } = require('../validators/common');
const v = require('../validators/admin.validators');
const validate = require('../middleware/validate');
const { protect, restrictTo } = require('../middleware/auth');
const { uploadProductImages, verifyUploadedImages } = require('../middleware/upload');
const ctrl = require('../controllers/adminController');

// Every admin route requires a logged-in administrator. Checked on the server for every request.
router.use(protect, restrictTo('admin'));

router.get('/dashboard', validate(v.dashboardQuery, 'query'), ctrl.dashboard);

// Products & inventory
router.get('/products', validate(v.listQuery, 'query'), ctrl.listProducts);
router.post('/products', validate(v.product), ctrl.createProduct);
router.get('/products/:id', validate(idParam, 'params'), ctrl.getProduct);
router.put('/products/:id', validate(idParam, 'params'), validate(v.product), ctrl.updateProduct);
router.delete('/products/:id', validate(idParam, 'params'), ctrl.deleteProduct);
router.patch('/products/:id/stock', validate(idParam, 'params'), validate(v.stockUpdate), ctrl.updateStock);
router.post('/uploads/product-images', uploadProductImages, verifyUploadedImages, ctrl.uploadImages);

// Categories & brands
router.get('/categories', ctrl.listCategories);
router.post('/categories', validate(v.category), ctrl.createCategory);
router.put('/categories/:id', validate(idParam, 'params'), validate(v.category), ctrl.updateCategory);
router.delete('/categories/:id', validate(idParam, 'params'), ctrl.deleteCategory);
router.get('/brands', ctrl.listBrands);
router.put('/brands/rename', validate(v.brandRename), ctrl.renameBrand);

// Orders
router.get('/orders', validate(v.listQuery, 'query'), ctrl.listOrders);
router.get('/orders/:id', validate(idParam, 'params'), ctrl.getOrder);
router.patch('/orders/:id/status', validate(idParam, 'params'), validate(v.orderStatusUpdate), ctrl.updateOrderStatus);
router.post('/orders/:id/retry-refund', validate(idParam, 'params'), ctrl.retryRefund);

// Customers
router.get('/customers', validate(v.listQuery, 'query'), ctrl.listCustomers);
router.patch('/customers/:id/status', validate(idParam, 'params'), validate(v.customerStatus), ctrl.setCustomerStatus);
router.delete('/customers/:id', validate(idParam, 'params'), ctrl.deleteCustomer);

// Coupons, banners, reviews
router.get('/coupons', ctrl.listCoupons);
router.post('/coupons', validate(v.coupon), ctrl.createCoupon);
router.put('/coupons/:id', validate(idParam, 'params'), validate(v.coupon), ctrl.updateCoupon);
router.delete('/coupons/:id', validate(idParam, 'params'), ctrl.deleteCoupon);

router.get('/banners', ctrl.listBanners);
router.post('/banners', validate(v.banner), ctrl.createBanner);
router.put('/banners/:id', validate(idParam, 'params'), validate(v.banner), ctrl.updateBanner);
router.delete('/banners/:id', validate(idParam, 'params'), ctrl.deleteBanner);

router.get('/reviews', validate(v.listQuery, 'query'), ctrl.listReviews);
router.patch('/reviews/:id/visibility', validate(idParam, 'params'), validate(v.reviewVisibility), ctrl.setReviewVisibility);
router.delete('/reviews/:id', validate(idParam, 'params'), ctrl.deleteReview);

// Reports
router.get('/reports/sales', validate(v.reportQuery, 'query'), ctrl.salesReport);

module.exports = router;
