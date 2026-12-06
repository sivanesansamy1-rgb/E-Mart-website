const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const config = require('../config/env');
const { REVENUE_STATUSES } = require('./orderStateMachine');

async function getDashboardStats(days = 30) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));
  const revenueMatch = { status: { $in: REVENUE_STATUSES } };

  const [revenueAgg, totalOrders, totalCustomers, totalProducts, lowStock, recentOrders, dailyAgg, statusAgg, topProducts] = await Promise.all([
    Order.aggregate([{ $match: revenueMatch }, { $group: { _id: null, revenue: { $sum: '$pricing.total' } } }]),
    Order.countDocuments({ status: { $ne: 'pending_payment' } }),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments(),
    Product.find({ stock: { $lte: config.store.lowStockThreshold } }).sort({ stock: 1 }).limit(10).select('name stock brand images'),
    Order.find().sort({ createdAt: -1 }).limit(8).populate('user', 'name email').select('orderNumber user pricing.total status payment.method createdAt'),
    Order.aggregate([
      { $match: { ...revenueMatch, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$pricing.total' }, orders: { $sum: 1 } } },
    ]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: revenueMatch },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, units: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
      { $sort: { units: -1 } },
      { $limit: 5 },
    ]),
  ]);

  // Fill days with no sales so the chart has a continuous x-axis.
  const byDay = new Map(dailyAgg.map((d) => [d._id, d]));
  const salesByDay = [];
  for (let i = 0; i < days; i += 1) {
    const day = new Date(since);
    day.setDate(since.getDate() + i);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    const found = byDay.get(key);
    salesByDay.push({ date: key, revenue: found ? found.revenue : 0, orders: found ? found.orders : 0 });
  }

  return {
    totals: { revenue: revenueAgg[0]?.revenue || 0, orders: totalOrders, customers: totalCustomers, products: totalProducts },
    lowStockThreshold: config.store.lowStockThreshold,
    lowStock,
    recentOrders,
    salesByDay,
    ordersByStatus: statusAgg.map((s) => ({ status: s._id, count: s.count })),
    topProducts,
  };
}

module.exports = { getDashboardStats };
