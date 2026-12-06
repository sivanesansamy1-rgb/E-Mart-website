/** Public catalog routes: products, categories, banners, newsletter. */
const express = require('express');
const { idParam } = require('../validators/common');
const shop = require('../validators/shop.validators');
const validate = require('../middleware/validate');
const ctrl = require('../controllers/catalogController');

const products = express.Router();
// Fixed paths must come before "/:idOrSlug".
products.get('/', validate(shop.productQuery, 'query'), ctrl.listProducts);
products.get('/home', ctrl.homeSections);
products.get('/suggest', validate(shop.suggestQuery, 'query'), ctrl.suggest);
products.get('/brands', ctrl.brands);
products.get('/by-ids', validate(shop.idsQuery, 'query'), ctrl.productsByIds);
products.get('/delivery-check', validate(shop.pincodeQuery, 'query'), ctrl.deliveryCheck);
products.get('/:id/related', validate(idParam, 'params'), ctrl.relatedProducts);
products.get('/:idOrSlug', ctrl.getProduct);

const categories = express.Router();
categories.get('/', ctrl.listCategories);
categories.get('/:slug', ctrl.getCategory);

const banners = express.Router();
banners.get('/', ctrl.listBanners);

const newsletter = express.Router();
newsletter.post('/subscribe', validate(shop.newsletter), ctrl.subscribeNewsletter);

module.exports = { products, categories, banners, newsletter };
