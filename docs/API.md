# E-Mart REST API

Base URL: `/api` · All responses are JSON.

```jsonc
// success
{ "success": true, "message": "optional", "data": { ... }, "pagination": { "page": 1, "limit": 12, "total": 56, "totalPages": 5, "hasNext": true, "hasPrev": false } }
// error
{ "success": false, "message": "Human-readable, safe to display", "errors": [ { "field": "email", "message": "..." } ] }
```

## Authentication & CSRF
* Login sets an **HTTP-only** cookie (`haat_token`). A `Authorization: Bearer <jwt>` header is also accepted for API clients.
* Every `POST / PUT / PATCH / DELETE` needs a CSRF token: call `GET /api/csrf-token` (sets cookie `haat_csrf`, returns `{ data: { csrfToken } }`) and send the value in the `X-CSRF-Token` header.
* Roles: `customer`, `admin`. `🔒` = login required, `👑` = admin only. Roles are always read from the database.
* Status codes: 200/201 OK · 400 validation · 401 not logged in · 403 forbidden / CSRF · 404 not found · 409 conflict (stock, state, duplicates) · 429 rate limited · 502/503 payment provider problems.

## Auth
| Method & path | Description |
|---|---|
| `GET /csrf-token` | Issue CSRF token |
| `POST /auth/register` | `{ name, email, phone, password }` – password ≥ 8 chars with letter + number |
| `POST /auth/login` | `{ email, password }` |
| `POST /auth/logout` | Clear session |
| `GET /auth/me` 🔒 | Current user |
| `POST /auth/forgot-password` | `{ email }` – always returns the same message |
| `POST /auth/reset-password/:token` | `{ password }` – token from the emailed link (valid 30 min) |

## Users & addresses 🔒
| Method & path | Description |
|---|---|
| `GET /users/me` · `PATCH /users/me` | Profile `{ name?, phone? }` |
| `PATCH /users/me/password` | `{ currentPassword, newPassword }` – signs out other devices |
| `GET /users/me/addresses` | List |
| `POST /users/me/addresses` | `{ fullName, phone, pincode, line1, line2?, landmark?, city, state, type?, isDefault? }` (max 10) |
| `PUT /users/me/addresses/:id` · `DELETE …/:id` · `PATCH …/:id/default` | Edit / delete / make default |

## Catalogue (public)
| Method & path | Description |
|---|---|
| `GET /products` | Query: `q, category (slug), brand (comma list), minPrice, maxPrice, minRating, inStock, onSale, featured, sort (relevance, price_asc, price_desc, popularity, rating, newest, discount), page, limit` |
| `GET /products/home` | `{ trending, bestSellers, recommended, offers, newArrivals }` |
| `GET /products/suggest?q=` | Search suggestions (products, brands, categories) |
| `GET /products/brands?category=` | Brands with counts |
| `GET /products/by-ids?ids=a,b,c` | Used for "recently viewed" |
| `GET /products/delivery-check?pincode=` | **Simulated** delivery estimate (see README) |
| `GET /products/:idOrSlug` · `GET /products/:id/related` | Detail / related |
| `GET /categories` · `GET /categories/:slug` | Categories (with product counts) |
| `GET /banners` | Active promotional banners |
| `POST /newsletter/subscribe` | `{ email }` |
| `GET /coupons/available` | Public offers |

## Cart 🔒
| Method & path | Description |
|---|---|
| `GET /cart` | Items + server-calculated `pricing`, `coupon`, `issues`, `canCheckout` |
| `POST /cart/items` | `{ productId, quantity }` (adds; respects stock and max-per-item) |
| `PATCH /cart/items/:productId` | `{ quantity }` |
| `DELETE /cart/items/:productId` · `DELETE /cart` | Remove one / clear |
| `POST /cart/coupon` `{ code }` · `DELETE /cart/coupon` | Apply / remove coupon |
| `POST /coupons/validate` `{ code }` | Check a coupon without applying it |

## Wishlist 🔒
`GET /wishlist` · `POST /wishlist/:productId` · `DELETE /wishlist/:productId` · `POST /wishlist/:productId/move-to-cart`

## Checkout, orders, payments 🔒
| Method & path | Description |
|---|---|
| `GET /checkout/summary` | `{ cart, addresses, payment: { mode, keyId, methods } }` |
| `POST /checkout` | `{ addressId, paymentMethod: "cod" \| "razorpay", idempotencyKey? }` → `{ order, payment }`. Re-prices the cart, reserves stock atomically, consumes the coupon. COD orders are `placed`; online orders are `pending_payment`. The same `idempotencyKey` always returns the same order. |
| `GET /orders` · `GET /orders/:id` | Own orders (`?page&limit&status`) |
| `POST /orders/:id/cancel` | `{ reason? }` – allowed while `pending_payment`, `placed`, `processing`; restores stock and refunds paid online orders |
| `GET /payments/config` | `{ mode: "razorpay" \| "dev" \| "disabled", keyId, methods }` |
| `POST /payments/razorpay/verify` | `{ orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }` – signature verified with HMAC-SHA256 |
| `POST /payments/razorpay/failed` | `{ orderId, reason? }` – cancels the order and releases stock (unless Razorpay says the payment was captured) |
| `POST /payments/dev/confirm` | `{ orderId }` – **development mode only** (no Razorpay keys, `NODE_ENV` ≠ production) |

### Order statuses
`pending_payment → placed → processing → shipped → out_for_delivery → delivered → refunded`, with `cancelled` reachable from `pending_payment`, `placed`, `processing`. `shipped` may jump to `delivered`. `cancelled` and `refunded` are final.

## Reviews
| Method & path | Description |
|---|---|
| `GET /reviews/product/:productId` | Visible reviews + rating distribution (`?page&limit`) |
| `GET /reviews/product/:productId/eligibility` 🔒 | `{ canReview, reason }` |
| `POST /reviews/product/:productId` 🔒 | `{ rating 1-5, title?, comment? }` – only after a delivered order, one per product |
| `DELETE /reviews/:id` 🔒 | Delete own review |

## Admin 👑
| Method & path | Description |
|---|---|
| `GET /admin/dashboard?days=` | Totals, sales by day, orders by status, top products, low stock, recent orders |
| `GET/POST /admin/products` · `GET/PUT/DELETE /admin/products/:id` | Product CRUD (`salePrice` is always recalculated) |
| `PATCH /admin/products/:id/stock` | `{ stock }` or `{ adjustment }` |
| `POST /admin/uploads/product-images` | multipart field `images` (JPG/PNG/WebP, ≤ 2 MB, magic-byte checked) → `{ urls }` |
| `GET/POST /admin/categories` · `PUT/DELETE /admin/categories/:id` | Category CRUD |
| `GET /admin/brands` · `PUT /admin/brands/rename` | `{ from, to }` |
| `GET /admin/orders` · `GET /admin/orders/:id` | List (`?q&status&page`) / detail |
| `PATCH /admin/orders/:id/status` | `{ status, note?, carrier?, trackingId? }` – validated by the state machine; `cancelled` / `refunded` restore stock and refund |
| `POST /admin/orders/:id/retry-refund` | Retry a failed refund |
| `GET /admin/customers` · `PATCH /admin/customers/:id/status` | Search / `{ isActive }` |
| `GET/POST /admin/coupons` · `PUT/DELETE /admin/coupons/:id` | Coupon CRUD |
| `GET/POST /admin/banners` · `PUT/DELETE /admin/banners/:id` | Banner CRUD |
| `GET /admin/reviews` · `PATCH …/:id/visibility` · `DELETE …/:id` | Moderation |
| `GET /admin/reports/sales?from&to&format=json\|csv` | Sales report |
