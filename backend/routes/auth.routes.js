const router = require('express').Router();
const { Joi } = require('../validators/common');
const v = require('../validators/auth.validators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiters');
const ctrl = require('../controllers/authController');

const tokenParam = Joi.object({ token: Joi.string().hex().length(64).required() });

router.post('/register', authLimiter, validate(v.register), ctrl.register);
router.post('/login', authLimiter, validate(v.login), ctrl.login);
router.post('/logout', ctrl.logout);
router.get('/me', protect, ctrl.me);
router.post('/forgot-password', authLimiter, validate(v.forgotPassword), ctrl.forgotPassword);
router.post('/reset-password/:token', authLimiter, validate(tokenParam, 'params'), validate(v.resetPassword), ctrl.resetPassword);

module.exports = router;
