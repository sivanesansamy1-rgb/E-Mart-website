const config = require('./config/env');
const { connectDatabase } = require('./config/db');
const app = require('./app');
const { expireStalePendingOrders } = require('./services/orderService');

async function start() {
  config.assertProductionReady();
  await connectDatabase();

  const server = app.listen(config.port, () => {
    console.log(`E-Mart is running at http://localhost:${config.port} (${config.env})`);
  });

  // Release stock held by online orders that were never paid.
  const sweeper = setInterval(() => {
    expireStalePendingOrders()
      .then((n) => n && console.log(`Expired ${n} unpaid order(s)`))
      .catch((err) => console.error('Order expiry job failed:', err.message));
  }, 5 * 60 * 1000);
  sweeper.unref();

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
// Server entry point
