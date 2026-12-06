const mongoose = require('mongoose');
const config = require('../backend/config/env');
const User = require('../backend/models/User');
const Product = require('../backend/models/Product');
const Cart = require('../backend/models/Cart');
const { addToCart, buildCartSummary } = require('../backend/services/cartService');

async function test() {
  await mongoose.connect(config.mongoUri);
  const user = await User.findOne({});
  const product = await Product.findOne({ 'sizes.0': { $exists: true } });
  console.log('User:', user?.email);
  console.log('Product:', product?.name, 'Sizes:', product?.sizes);

  const cart = await addToCart(user._id, product._id, 1, product.sizes[1].name, product.colors?.[0]?.name || '');
  console.log('Cart items raw:', cart.items);

  const summary = await buildCartSummary(cart, user._id);
  console.log('Summary items:', JSON.stringify(summary.items, null, 2));
  console.log('Totals:', summary.pricing);
}

test()
  .catch(console.error)
  .finally(() => mongoose.disconnect());
