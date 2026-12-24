# API Contracts

**Project:** E-Commerce Platform (MERN)
**Week:** 4
**Prepared by:** Muhammad Rafieh

---

## 1. Style: REST, and why not GraphQL

The brief offers "REST/GraphQL". The system is **REST**, and the reasoning is
recorded here rather than left implicit.

| Criterion | REST (chosen) | GraphQL |
| --- | --- | --- |
| Over-fetching | Not a problem — the SPA's needs match the resource boundaries | Would help if a view needed many unrelated fields |
| Implementation cost | Already built: 10 route modules, 9 controllers | Would require a schema, resolvers, and query documents for every view |
| Caching | HTTP caching works natively | Needs field-level cache keys |
| Rate limiting | Per-route budgets, already implemented | One endpoint, harder to budget per operation |
| Client complexity | Axios + `baseURL` | Apollo/urql, codegen, normalised store |

**Verdict:** REST. Introducing GraphQL now would be architectural churn with no
requirement driving it. Revisit only if a view demonstrably needs a
non-resource-shaped query.

---

## 2. Conventions

| Rule | Value |
| --- | --- |
| Base URL | `/api` (dev proxy to `:5000`) |
| Content type | `application/json` |
| Auth | JWT in an `HttpOnly`, `SameSite=Strict` cookie |
| IDs | 24-char hex string (legacy MongoDB `ObjectId` preserved), exposed as `_id` |
| Dates | ISO 8601 UTC |
| Money | Number, rupees, no currency symbol in payloads |
| Auth verbs | `protect` (any signed-in user), `adminOnly` (role `admin`) |
| Pagination | `?page=1&limit=20` → `{ products, page, pages, total }` |

### Error envelope

Every error returns the same shape, so the client never parses prose:

```json
{ "message": "Product not found", "field": "price" }
```

| Status | Meaning |
| --- | --- |
| 400 | Validation failed — `field` identifies the input |
| 401 | Missing or invalid session |
| 403 | Authenticated but wrong role |
| 404 | Resource does not exist |
| 409 | Conflict — duplicate email, duplicate coupon code |
| 429 | Rate limited — `message` states the window |
| 500 | Unexpected — generic message in production, no stack trace |

---

## 3. Rate-limit budgets

Enforced by four separate limiters, deliberately not one shared budget —
exhausting the login limiter must not lock a user out of password recovery.

| Limiter | Budget | Applied to |
| --- | --- | --- |
| `authLimiter` | 10 / 15 min | Login, register |
| `passwordResetLimiter` | 5 / 1 hr | Forgot / reset password |
| `checkoutLimiter` | 20 / 1 hr | Payment and order creation |
| `generalLimiter` | 100 / 15 min | Everything else, including `/ai/chat` |

On serverless these use shared Redis counters; **without them the limit is not
applied at all**, because every cold start resets in-process counters.

---

## 4. Auth

### `POST /api/auth/register`

Public · `authLimiter`

```json
{ "name": "Ayesha Khan", "email": "ayesha@example.com", "password": "s3cret!" }
```

`201` → `{ "token": "<jwt>", "user": { "id", "name", "email", "role" } }`
`409` duplicate email · `400` password shorter than 6

Sets an `HttpOnly` cookie. `password` never appears in any response — the
schema's `toJSON` deletes it.

### `POST /api/auth/login`

Public · `authLimiter`

```json
{ "email": "ayesha@example.com", "password": "s3cret!" }
```

`200` → `{ "token", "user" }` · `401` invalid credentials (deliberately does not
distinguish unknown email from wrong password)

### `GET /api/auth/profile` · `PUT /api/auth/profile`

`protect` · `200` → `{ "id", "name", "email", "role", "createdAt" }`

`PUT` accepts `{ "name" }`. **Email and role are not updatable here** — role
changes are an admin action, and allowing self-promotion through this endpoint
would be a privilege escalation.

### `PUT /api/auth/password`

`protect` · `{ "currentPassword", "newPassword" }`

On success `tokenVersion` increments and **every existing token stops
verifying immediately**, rather than remaining valid for the remainder of its
7-day life.

### `POST /api/auth/forgot-password` · `POST /api/auth/reset-password/:token`

Public · `passwordResetLimiter`

`forgot-password` returns an **identical response whether or not the address is
registered**, so it cannot be used to enumerate accounts.

---

## 5. Products

### `GET /api/products`

Public · `cacheProducts` (Redis, unfiltered requests only)

| Param | Type | Notes |
| --- | --- | --- |
| `search` | string | Name, description, category, tags |
| `category` | string | Exact slug or name |
| `minPrice` / `maxPrice` | number | Inclusive |
| `sort` | string | `newest`, `price-asc`, `price-desc`, `rating` |
| `deals` | boolean | `originalPrice` > `price` |
| `page` / `limit` | number | Default 1 / 20 |

`200` → `{ "products": [...], "page", "pages", "total" }`

```json
{
  "id": "6a438e61…",
  "name": "Wireless Noise-Cancelling Headphones",
  "price": 349.99,
  "originalPrice": null,
  "description": "…",
  "category": "electronics",
  "image": "https://…",
  "images": ["https://…"],
  "rating": 4.8,
  "numReviews": 234,
  "stock": 45,
  "isDeal": false,
  "inStock": true,
  "createdAt": "2026-06-30T09:37:38.106Z"
}
```

### `GET /api/products/:id`

Public · `200` product · `404` unknown id

### `GET /api/products/:id/recommendations`

Public · Co-purchase / same-category heuristic. Returns product objects, not ids.

### `POST` `PUT` `DELETE /api/products` `/api/products/:id`

`protect` + `adminOnly`. No dedicated upload limiter exists — product writes fall
under `generalLimiter`, at 100 requests per 15 minutes.

`DELETE` on a product referenced by an order leaves embedded snapshots intact —
by design (§3.1 of `ERD.md`).

---

## 6. Cart

All `protect`. A user has exactly one cart, guaranteed by a unique index.

| Method | Path | Body / query |
| --- | --- | --- |
| `GET` | `/api/cart` | — |
| `POST` | `/api/cart/items` | `{ "productId", "quantity" }` |
| `PUT` | `/api/cart/items/:productId` | `{ "quantity" }` |
| `DELETE` | `/api/cart/items/:productId` | — |
| `DELETE` | `/api/cart` | Clear cart |

`200` → `{ "items": [{ "product": {...}, "quantity", "price" }], "totalPrice" }`

> **Open defect (ERD.md gap 4):** `price` is a snapshot taken at add-time and is
> never refreshed. Checkout must recompute from the live product row, or a
> stale cart shows a wrong total.

---

## 7. Coupons

### `POST /api/coupons/validate`

`protect` · `{ "code", "orderTotal" }`

```json
{ "valid": true, "discount": 200, "finalTotal": 1800,
  "coupon": { "code": "SAVE20", "discountType": "percentage" }, "message": "" }
```

`valid: false` with `message` for: unknown code, inactive, expired, exhausted,
below `minOrderValue`.

### `POST /api/coupons/apply`

`protect` · `{ "code", "orderTotal" }` · commits the discount to the cart/order
flow after validation. Distinct from `/validate`, which only checks.

### `POST /api/coupons` · `GET` `/api/coupons/:id` · `PUT` · `DELETE`

`protect` + `adminOnly`

---

## 8. Orders

### `POST /api/orders`

`protect` · `checkoutLimiter`

```json
{
  "shippingAddress": { "fullName", "address", "city", "postalCode", "country" },
  "paymentMethod": "stripe",
  "items": [{ "productId", "quantity" }],
  "couponCode": "SAVE20"
}
```

**Prices are never accepted from the client.** The server re-reads every product,
recomputes totals, and applies the coupon itself. A client-supplied `price` is
ignored.

`201` → created order

### `GET /api/orders/mine`

`protect` · The shopper's own orders.

### `GET /api/orders` · status transitions

`adminOnly` · Paged list with status filter.

Status is one of six states:

```
ordered → confirmed → dispatched → arrived_at_city → assigned_to_rider → delivered
```

Transitions append to `statusHistory`. `confirmed` deducts stock; **stock is not
deducted at payment**, only at fulfilment.

---

## 9. Payments

| Method | Path | Auth |
| --- | --- | --- |
| `POST` | `/api/create-checkout-session` | `protect` |
| `POST` | `/api/create-guest-checkout-session` | public · `checkoutLimiter` |
| `GET` | `/api/verify-session` | public |
| `POST` | `/api/create-jazzcash-order` | `protect` |
| `POST` | `/api/create-guest-jazzcash-order` | public |
| `POST` | `/api/verify-jazzcash-payment` | public |
| `POST` | `/api/webhook` | Stripe signature |

`verify-session` and `verify-jazzcash-payment` are public because the payment
provider redirects the browser there. Both must therefore be safe to call by an
attacker who guesses a session id — they only confirm payment for the matching
order and never return user data.

The Stripe webhook is mounted with `express.raw` **before** `express.json`,
because signature verification needs the unmodified body.

---

## 10. Assistant

### `POST /api/ai/chat`

Public · `generalLimiter`

```json
{
  "message": "gift for my dad under 2000",
  "previous": { "products": [{ "name": "Wireless Headphones" }] },
  "history": [{ "role": "user", "text": "show me electronics" }]
}
```

| Field | Required | Purpose |
| --- | --- | --- |
| `message` | yes | 1–500 chars |
| `previous` | no | Last assistant turn's products, for refinements |
| `history` | no | Last 4 turns, for cross-message references |

`history` is untrusted input: entries with an unexpected role or an empty body
are discarded, and only `user` / `assistant` roles are forwarded.

`200`:

```json
{
  "reply": "We have a Wireless Headphones for Rs 349.99…",
  "products": [ /* every id verified against the database */ ],
  "source": "local+llm+select",
  "meta": { "kind": "results", "total": 6 }
}
```

`source` tells you which path ran: `local`, `local+llm`, `local+llm+select`,
`api`, `local-fallback` (provider failed), or `unavailable` (no key configured).

### `GET /api/ai/health`

Public · `{ ok, engine, llm, rateLimit, products, indexed, vocabulary }`

---

## 11. Categories, Admin, Upload

| Method | Path | Auth |
| --- | --- | --- |
| `GET` | `/api/categories` | public |
| `POST` `PUT` `DELETE` | `/api/categories`, `/:id` | `adminOnly` |
| `GET` | `/api/admin/orders`, `/sales-analytics` | `adminOnly` |
| `GET` `POST` `PUT` `DELETE` | `/api/admin/products`, `/coupons` | `adminOnly` |
| `POST` | `/api/upload` | `adminOnly` |

`/api/upload` accepts images up to 5 MB, validating both extension and MIME
type. **Known limitation:** on Vercel the function filesystem is read-only
outside `/tmp`, so uploaded images do not persist in production.

---

## 12. Contract gaps

| Gap | Consequence |
| --- | --- |
| No `PUT /api/cart` full replace | Quantity changes need one call per line item |
| No order cancellation by the shopper | Cancellation is admin-only, though `status` implies it was planned |
| No `GET /api/coupons` for the shopper | Only validate-by-code; no "available offers" list |
| Recommendations contract unspecified | Co-purchase vs same-category is not stated, so the client cannot rely on shape or ordering |
| Shipping cost is never quoted | A `POST /api/shipping/quote` endpoint would let the cart show a total before checkout |
| Pagination shape differs by endpoint | `/products` returns `{products,page,pages,total}`; orders use a different envelope |
| `POST /api/upload` has no rate limiter | Only `protect` + `adminOnly`, so it falls under `generalLimiter`. 5 MB per request at 100 per 15 minutes is a plausible abuse vector |