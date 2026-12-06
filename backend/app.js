const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const config = require('./config/env');
const { sanitizeRequest } = require('./middleware/sanitize');
const { issueCsrfToken, verifyCsrf } = require('./middleware/csrf');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const routes = require('./routes');

const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
const app = express();

app.disable('x-powered-by');
if (config.isProduction) app.set('trust proxy', 1); // correct client IPs / secure cookies behind a proxy (Render, Nginx...)

/* ---- security headers (Content Security Policy blocks injected scripts) ---- */
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", 'https://checkout.razorpay.com', 'https://*.razorpay.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'connect-src': ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com', 'https://*.razorpay.com'],
        'frame-src': ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com', 'https://*.razorpay.com'],
        'form-action': ["'self'", 'https:'],
        'object-src': ["'none'"],
        'upgrade-insecure-requests': config.isProduction ? [] : null,
      },
    },
  })
);
app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(compression());
if (!config.isTest) app.use(morgan(config.isProduction ? 'combined' : 'dev'));

/* ---- body parsing & sanitising ---- */
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeRequest);

/* ---- static files ---- */
app.use('/uploads', express.static(config.uploads.dir, { maxAge: '7d', index: false }));
app.use(express.static(FRONTEND_DIR, { maxAge: config.isProduction ? '1h' : 0, extensions: ['html'] }));

/* ---- API ---- */
app.use('/api', apiLimiter);
app.get('/api/csrf-token', issueCsrfToken);
app.use('/api', verifyCsrf, routes);
app.use(notFound);

/* ---- anything else that is not an API call gets the friendly 404 page ---- */
app.use((err, req, res, next) => {
  if (err.statusCode === 404 && !req.originalUrl.startsWith('/api')) {
    return res.status(404).sendFile(path.join(FRONTEND_DIR, 'pages', '404.html'));
  }
  next(err);
});
app.use(errorHandler);

module.exports = app;
