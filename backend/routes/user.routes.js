const router = require('express').Router();
const { idParam } = require('../validators/common');
const auth = require('../validators/auth.validators');
const shop = require('../validators/shop.validators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const ctrl = require('../controllers/userController');

router.use(protect);

router.get('/me', ctrl.getProfile);
router.patch('/me', validate(auth.updateProfile), ctrl.updateProfile);
router.patch('/me/password', validate(auth.changePassword), ctrl.changePassword);

router.get('/me/addresses', ctrl.listAddresses);
router.post('/me/addresses', validate(shop.address), ctrl.createAddress);
router.put('/me/addresses/:id', validate(idParam, 'params'), validate(shop.address), ctrl.updateAddress);
router.patch('/me/addresses/:id/default', validate(idParam, 'params'), ctrl.setDefaultAddress);
router.delete('/me/addresses/:id', validate(idParam, 'params'), ctrl.deleteAddress);

module.exports = router;
