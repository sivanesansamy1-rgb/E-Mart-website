# E-Mart — full-stack e-commerce marketplace

A complete online shop built with **plain HTML/CSS/JavaScript** on the front end and **Node.js + Express + MongoDB** on the back end. It has an original brand ("E-Mart"), a design system, a customer storefront, a protected admin dashboard, Razorpay (test mode) payments and a server-side order/inventory workflow.

> Built as a final-year CSE project / portfolio piece. It is inspired by the *shopping experience* of large marketplaces but uses its own name, logo and interface.

## Features

**Customers** – home page (banner carousel, categories, trending / best sellers / offers / recommended, recently viewed, newsletter) · product listing with category, brand, price, rating and availability filters, sorting, pagination and "clear all" · search with live suggestions and a no-results state · product page (gallery, price & savings, stock, quantity, add-to-cart, buy-now, wishlist, pincode check, reviews, related products) · registration, login, logout, forgot/reset password, profile & password change · cart with stock checks, coupons, shipping and a server-calculated total · checkout with address book, COD or online payment · order history, tracking timeline, cancellation · wishlist · verified-purchase reviews (one per product).

**Admin** – dashboard (revenue, orders, customers, products, low-stock alerts, recent orders, sales chart, top products) · product CRUD with image upload and stock adjustment · categories & brands · orders (search, filter, status updates with a state machine, cancellations & refunds) · customers (search, activate/deactivate) · coupons · promotional banners · review moderation · sales reports with CSV export.

**Engineering** – REST API, modular controllers/services, Joi validation, centralised error handling, atomic stock reservation (no overselling), idempotent checkout, signature-verified payments, order status history, rate limiting, CSRF protection, CSP and other secure headers.

## Project structure

```
ecommerce-project/
├─ frontend/                    static site (served by Express in production)
│  ├─ index.html
│  ├─ pages/                    products, search, product, login, register, forgot/reset password,
│  │                            cart, checkout, order-success, order-details, wishlist, account, admin, 404
│  └─ assets/
│     ├─ css/                   base (design tokens) · components · layout · pages · admin
│     ├─ images/                logo/favicon + placeholder
│     └─ js/
│        ├─ config.js api.js state.js ui.js forms.js   shared modules
│        ├─ components/         layout (header/footer), productCard, summary, addressForm
│        ├─ pages/              one script per page
│        └─ admin/              dashboard, products, orders, people (customers/brands/reviews/reports), simple CRUD screens, charts
├─ backend/
│  ├─ config/  controllers/  middleware/  models/  routes/  services/  utils/  validators/
│  ├─ scripts/                  seed.js, seedData.js, createAdmin.js
│  ├─ uploads/products/         uploaded product images (git-ignored)
│  ├─ app.js                    Express app (exported for tests)
│  └─ server.js                 DB connection + HTTP server
├─ tests/                       Jest: pricing, state machine, security, frontend integrity
├─ scripts/                     check-syntax.js, e2e.js (needs MongoDB)
├─ docs/API.md                  API documentation
├─ .env.example  .gitignore  package.json  README.md
```

**Differences from the suggested structure (and why):** shared UI "components" are JavaScript modules in `frontend/assets/js/components/` (a plain-HTML project has no component system, and this avoids a flash of un-rendered header/footer); `services/` holds all business rules (pricing, orders, payments, inventory) so controllers stay thin; extra `scripts/` and `docs/` folders hold tooling and documentation. `bcrypt` (native) is used as requested.

## Quick start

Requirements: **Node.js 18+** and **MongoDB** (local install or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

```bash
cd ecommerce-project
npm install
cp .env.example .env          # Windows: copy .env.example .env
# edit .env: set JWT_SECRET (see below) and MONGODB_URI if you are not using local MongoDB
npm run seed                  # 7 categories, 56 products, 3 banners, 4 coupons
npm run create-admin          # prompts for name, email and password (no credentials are hard-coded)
npm run dev                   # or: npm start        -> http://localhost:5000
```

Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Then open <http://localhost:5000>, register a customer account, and log in with the admin account you created to reach **Account menu → Admin dashboard** (`/pages/admin.html`).
`npm run seed:reset` replaces the catalogue (it never deletes users or orders).

## Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` / `production` / `test` |
| `PORT`, `CLIENT_URL` | Server port and the site's public URL (used for CORS and emailed links) |
| `MONGODB_URI` | Local MongoDB or Atlas connection string |
| `JWT_SECRET` | **Required in production** (32+ random characters); `JWT_EXPIRES_DAYS`, `BCRYPT_ROUNDS` |
| `COOKIE_SAMESITE` | `lax` (default). Use `none` only when frontend and API are on different domains (needs HTTPS) |
| `FREE_SHIPPING_THRESHOLD`, `SHIPPING_FEE`, `GST_RATE`, `LOW_STOCK_THRESHOLD`, `MAX_QTY_PER_ITEM`, `PENDING_PAYMENT_TIMEOUT_MINUTES` | Store rules |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay **test** keys (optional, see below) |
| `ALLOW_DEV_PAYMENTS` | Enables the clearly-labelled fake payment when no Razorpay keys exist and `NODE_ENV` ≠ production |
| `SMTP_*`, `EMAIL_FROM` | Optional email. Without SMTP, reset links and order emails are printed to the server console |

### Razorpay test mode
1. Create a free account at razorpay.com, switch the dashboard to **Test Mode**, then *Settings → API Keys → Generate*.
2. Put the Key Id and Secret in `.env`, restart the server.
3. At checkout choose *Pay online* and use Razorpay's [test cards / UPI IDs](https://razorpay.com/docs/payments/payments/test-card-details/).

Without keys, *Pay online* opens a dialog labelled **"Simulated payment (development mode)"**. Orders paid this way are flagged `isDevSimulated` and the endpoint refuses to work in production. Card numbers and CVVs never touch this server — Razorpay's hosted checkout collects them.

## How the important rules work

* **Prices are never trusted from the browser.** The cart/checkout re-read prices, discounts and stock from MongoDB; totals, coupon discounts, shipping and GST are computed in `services/pricingService.js`. Prices are GST-inclusive, so "Includes GST" is shown inside the total.
* **No overselling.** Stock is reserved with an atomic conditional update (`stock >= qty`) when an order is created; if any item fails, earlier reservations are rolled back. Stock is released on cancellation, failed payment, refund, or when an unpaid online order times out (checked every 5 min).
* **Order state machine** (`services/orderStateMachine.js`): `pending_payment → placed → processing → shipped → out_for_delivery → delivered → refunded`; `cancelled` is allowed from the first three. Every change is recorded in `statusHistory`, and updates are compare-and-set so two admins cannot apply conflicting changes.
* **Payments:** the server creates the Razorpay order for the server-side total, verifies the HMAC signature, and only then marks the order paid. Verification is idempotent; a payment arriving after an order expired is automatically refunded; paid cancellations trigger a refund (retryable by admins).
* **Security:** bcrypt hashing; JWT in an HTTP-only, SameSite cookie; token versioning (password change / deactivation signs users out); role checks on every admin route; Joi validation with unknown fields stripped (so `role`, `salePrice`, etc. cannot be injected); NoSQL-operator and HTML stripping; escaped output in the browser (`html` template tag); CSRF double-submit token; rate limiting; Helmet + CSP; upload type/size/magic-byte checks; safe error messages; CSV-injection-safe exports.

## What is simulated or needs configuration

* **Delivery/pincode check** is a *simulated rule* (pincodes starting with 9 are "not serviceable", others get 2–6 days). Plug in a courier API for real estimates.
* **Product photos** in the seed data are keyword-based placeholders from `loremflickr.com` (random photos, not the real products). Broken images fall back to a local placeholder; replace URLs or upload your own in the admin dashboard.
* **Seeded ratings** (e.g. 4.3 from 1,200 ratings) are demo numbers. When the first real review is added, the product's rating is recalculated from real reviews only.
* **Emails** go to the console unless SMTP is configured.
* **Razorpay** needs your own test keys. **Guest carts are not supported** – cart, wishlist and checkout ask you to log in.
* Shipping carriers/tracking are entered manually by admins; there is no courier integration.

## Testing

```bash
npm test          # Jest: 90 tests, no database needed
npm run check     # syntax-checks all 94 JS files
npm run e2e       # end-to-end API walk-through; needs MongoDB (uses & drops database "haat_e2e")
```

**Results from my own verification runs (honest summary):**

| Check | Result |
|---|---|
| `npm test` (pricing, coupons, shipping/GST, state machine, CSRF, auth guards, forged tokens, NoSQL/XSS sanitising, validation, Razorpay signature verification, model rules, every HTML page served, every asset and ES-module import/export resolved) | **90 / 90 passed** |
| `npm run check` | 94 files parse OK |
| `npm run e2e` (registration → login → catalogue/filters/search → wishlist → cart → coupons → COD & simulated-online checkout → idempotency → payment failure → cancel/restock → admin CRUD/state machine/refund/reports/deactivation) | Ran against **FerretDB 1.24 (a MongoDB-compatible server), because no MongoDB was available in my environment: 91 of 94 checks passed.** The 3 failures are the admin dashboard statistics and the "review updates the product rating" checks, which use the `$first` / `$avg` aggregation operators that FerretDB does not implement. Those two code paths are standard MongoDB and *should* work, but **I have not seen them run** — please run `npm run e2e` against real MongoDB. |
| Concurrency | The "3 simultaneous buyers, 1 unit in stock" check passed in one FerretDB run and showed 2 sales in another; FerretDB's SQLite backend is not guaranteed to make concurrent updates atomic, MongoDB is. The sequential version (logic only) passes. Please re-run on real MongoDB. |
| Real Razorpay payments, real SMTP email | **Not tested** (no keys available). The signature-verification maths is unit-tested; the dev-mode flow is exercised end to end. |
| Browser UI (layout, responsiveness, keyboard use, carousel, dialogs) | **Not tested in a real browser.** Only static checks were possible (pages load, assets and imports resolve, no inline scripts/handlers). Please click through the site once and report anything odd. |

Manual test checklist: register → log in → browse/filter/search → add to cart → apply `WELCOME10` → checkout (COD) → view the order → cancel it → place a *Pay online* order → admin: move an order to *delivered* → back as the customer, write a review → admin: edit a product, adjust stock, create a coupon.

## Deployment

**Easiest: one service for everything** (Express serves the frontend, uploads and API).
1. **Database** – create a free MongoDB Atlas cluster, add a database user, allow your host's IP (or `0.0.0.0/0` for a demo), copy the connection string.
2. **Backend + frontend** – push the repo to GitHub, then create a *Web Service* on Render / Railway / Fly.io: build `npm install`, start `npm start`. Set env vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL=https://your-app-url`, and optionally Razorpay + SMTP keys.
3. Seed and create the admin once (from your machine with the production `MONGODB_URI`, or the host's shell): `npm run seed` and `npm run create-admin`.
4. **Uploads:** most hosts have ephemeral disks, so uploaded product images vanish on redeploy. Use a persistent disk/volume mounted at `backend/uploads`, or paste hosted image URLs instead.
5. In production the server refuses to start with a missing/weak `JWT_SECRET`, cookies are `Secure`, and simulated payments are disabled.

**Split hosting (frontend on Netlify/Vercel, API elsewhere):** deploy `frontend/` as a static site; before the module scripts load, define `window.HAAT_API_BASE = "https://api.example.com/api"` (or edit `assets/js/config.js`); set the API's `CLIENT_URL` to the frontend origin and `COOKIE_SAMESITE=none` (HTTPS required). Same-origin hosting is simpler and safer.

## Troubleshooting
* *"Failed to start server: connect ECONNREFUSED"* – MongoDB is not running / `MONGODB_URI` is wrong.
* *Security check failed (403)* – refresh the page; the CSRF token cookie expired or was blocked.
* *Online payment says "not available"* – no Razorpay keys and `ALLOW_DEV_PAYMENTS=false` or `NODE_ENV=production`.
* *No emails* – set `SMTP_*`; until then read the link in the server console.

## License
MIT – free to use for learning and portfolios.
