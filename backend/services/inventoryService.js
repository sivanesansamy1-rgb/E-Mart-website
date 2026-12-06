const Product = require('../models/Product');
const AppError = require('../utils/AppError');

/**
 * Reserve stock for every item. Each decrement is a single atomic update that only
 * succeeds when enough stock remains, so two customers can never buy the last unit.
 * If any item fails, the ones already reserved are put back.
 * items: [{ productId, quantity, name }]
 */
async function reserveStock(items) {
  const reserved = [];
  for (const item of items) {
    const result = await Product.updateOne(
      { _id: item.productId, isActive: true, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity, soldCount: item.quantity } }
    );
    if (result.modifiedCount !== 1) {
      await releaseStock(reserved);
      throw AppError.conflict(`Sorry, "${item.name}" just ran out of stock. Please update your cart.`);
    }
    reserved.push(item);
  }
}

async function releaseStock(items) {
  for (const item of items) {
    await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.quantity, soldCount: -item.quantity } });
  }
}

module.exports = { reserveStock, releaseStock };
