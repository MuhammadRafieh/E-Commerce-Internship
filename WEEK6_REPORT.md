# Week 6 — Core Business Logic & Vertical Slice

**Project:** E-Commerce Platform (MERN)
**Reporting period:** Week 6
**Prepared by:** Muhammad Rafieh

---

## ⚠️ Deliverable status

| Required deliverable | Status | Artefact |
| --- | --- | --- |
| Primary calculation engine / business logic | ✅ **Delivered** | `backend/utils/pricing.js` |
| Input validation schemas | ✅ **Delivered** | `backend/schemas/index.js` |
| End-to-end frontend-to-database vertical slice | ✅ **Delivered** | `backend/tests/integration/verticalSlice.test.js` |

**This week the work turned up a critical security vulnerability.** It is the
first thing in this report because it matters more than any deliverable:
`POST /api/orders/guest` accepted the order total from the request body, on an
unauthenticated route. A Rs 15,000 necklace could be bought for Rs 1.

---

## 1. Work Completed

### 1.1 A critical vulnerability, found and fixed

**`POST /api/orders/guest` wrote client-supplied prices to the database.**

The handler read `itemsPrice`, `shippingPrice`, `totalPrice` and `discount`
straight from `req.body` and passed them to `Order.create()`. The route had
**no authentication and no rate limit**.

Demonstrated, not theorised — `backend/scripts/prove-price-tampering.mjs`:

```
Product : necklace
Real cost: Rs 15000

1. legitimate order
   status 201
   server computed totalPrice = Rs 15000
   OK — matches the real price

2. tampered order (client asserts a Rs 1 total)
   status 400
   {"message":"Unrecognized keys: \"itemsPrice\", \"shippingPrice\", \"discount\", \"totalPrice\"","errors":[{"field":"(root)",
   BLOCKED — rejected by validation before any handler ran.

3. quantity overflow (10x the stock)
   status 400 — Only 50 of "necklace" remain
```

The same script demonstrated the vulnerability before the fix, recording
`tampered -> 201  stored totalPrice = Rs 1`.

**Root cause was not a single bad line — pricing had no owner.**

| Where the money lived | Problem |
| --- | --- |
| `Checkout.jsx` (frontend) | `shipping = totalPrice >= 50 ? 0 : 9.99` — a threshold that reads like **dollars** in a store charging rupees, so free shipping applied to almost everything |
| `couponController.js` | Coupon arithmetic inlined in a handler, duplicating rules |
| `orderController.js` | Order totals were whatever the browser said |

So the fix is structural rather than a patch: **one module owns every number a
shopper pays.** The client sends *what they want*; the server decides what it
costs.

### 1.2 The calculation engine — `backend/utils/pricing.js`

Pure functions, no database, fully unit-tested:

| Function | Responsibility |
| --- | --- |
| `money()` | Rounds to paise at every boundary, so repeated arithmetic cannot accumulate float drift |
| `buildLineItems()` | Quantities aggregated, then validated, then snapshotted onto the line |
| `applyCoupon()` | Percentage and flat, clamped to the subtotal; checks expiry, `maxUses`, `minOrderValue`, `isActive` |
| `shippingFor()` | Free above the threshold, never negative |
| `calculateOrder()` | The single authoritative total |

Two decisions worth stating:

- **A 100% coupon produces Rs 0, never a negative order.** Percentage discounts
  are clamped to the subtotal.
- **Shipping is assessed *after* the discount.** A 90% coupon on Rs 1,000
  leaves Rs 100 payable, which is below the free-shipping threshold, so shipping
  is charged. Charging it on the pre-discount value would hand out free shipping
  as a side effect of using a coupon.

### 1.3 Validation schemas — `backend/schemas/index.js`

Zod, replacing ad-hoc per-controller checks. Twenty schemas covering auth,
products, cart, orders, coupons, categories and the assistant.

The property that matters most:

> **No order schema accepts a price field.**

That is the tampering fix expressed declaratively — it holds *before a handler
is entered*, and a test asserts it, so it cannot be reintroduced quietly.

Two supporting decisions:

- **`.strict()` on every schema.** Unknown keys are rejected and the offending
  key is named, rather than silently dropped. A payload smuggling
  `totalPrice` now fails visibly and appears in the log.
- **`req.validated` is a distinct property**, not an in-place mutation of
  `req.body`. Handlers read the parsed, coerced, defaulted copy; reading
  `req.body` would silently get the raw input.

Applied to `auth`, `cart`, `coupons` and `orders`. `products` and `categories`
still validate in-controller — recorded as outstanding.

### 1.4 Vertical slice — `tests/integration/verticalSlice.test.js`

**Guest checkout → order created → admin confirms → stock deducted.**

Chosen because it touches more layers than any other flow in the project:
validation middleware, controller, pricing engine, coupons, Mongoose, the
database, the order state machine, stock accounting, and audit history. Twelve
tests covering the request shape, the server-owned price, coupon application,
stock limits, unknown ids, every state transition, and the all-or-nothing stock
deduction on confirmation.

### 1.5 Four more defects fixed while in there

| Defect | Impact |
| --- | --- |
| `getOrderById` read `order.user._id` unconditionally | A **500** instead of a 403 when an admin opened a guest order |
| Order status accepted any string | The model enum caught it at save time, but as an unhandled write error rather than a 400 |
| Guest order route had no `checkoutLimiter` | Unbounded order creation |
| Coupon logic duplicated in the controller | A rule could pass its own tests and still disagree with checkout |

---

## 2. Verified Deliverables

| Check | Command | Result |
| --- | --- | --- |
| Unit + integration tests | `npm test` | **290 pass, 0 fail, 1 skipped** |
| Pure unit tests | `npm run test:unit` | 243 pass, no database needed |
| Deployment surface | `npm run verify:deploy` | Consistent, including dependency parity |
| Assistant reachability | `npm run test:ai` | **11/11 products** reachable |
| Production build | `npm run build` | Clean |
| **Live exploit attempt** | `prove-price-tampering.mjs` | **Blocked** at validation |

### 68 new tests

| Suite | Tests | Covers |
| --- | --- | --- |
| `unit/pricing.test.js` | 30 | Rounding, coupon clamping, shipping, the `total = items − discount + shipping` invariant |
| `unit/schemas.test.js` | 26 | Every schema, plus the anti-tampering property |
| `integration/verticalSlice.test.js` | 12 | The full flow, frontend shape → database |

### Two bugs caught by writing those tests

Both in code I had written earlier the same session:

1. **Duplicate-line stock bypass.** `buildLineItems` validated stock on the
   first occurrence of a repeated product, so splitting an order into `6 + 6`
   against a stock of 10 passed. Quantities are now aggregated *before*
   validation.
2. **Fractional quantities were floored.** `2.5` became `2`, quietly changing
   what the shopper ordered. Now rejected.

### The Week 5 guard paid for itself

`verify:deploy` — extended in Week 5 to compare dependency *declarations* —
caught `zod` missing from `api/package.json` immediately after `npm install`.
Without it, the serverless function would have failed to cold start, exactly as
`@upstash/redis` would have the week before. Two deployment breaks caught by a
check written to catch the first one.

---

## 3. Design decisions

### 3.1 Why Zod

| Criterion | Zod | Alternatives |
| --- | --- | --- |
| First-class TypeScript inference | Yes — the schema *is* the type | Joi/express-validator: no |
| Shareable with the frontend | Yes, one definition for both | Hand-rolled: duplicated |
| Error messages | Field-specific by default | Hand-rolled: whatever you write |
| Strict mode rejecting unknown keys | Yes | Joi: `.unknown(false)` |

The deciding factor is shareability. Validation rules are currently declared
twice — once in the schema and once in the controller. Sharing one definition
with the SPA removes that duplication, which is the same reasoning as ADR 0001
for the monorepo.

### 3.2 Why the engine is a module and not middleware

Pricing is not a transport concern. It is invoked from checkout, from the coupon
endpoint, and from the cart, and it must be testable without an HTTP server —
which is why it takes plain objects and returns plain objects, and why its 30
tests need no database.

---

## 4. Outstanding

### Needs your action

| # | Item | Why I cannot do it |
| --- | --- | --- |
| A1 | **Apply branch protection** | Server-side GitHub state. `docs/BRANCH_PROTECTION.md` |
| A2 | Create the `develop` branch | Your call on branching strategy |
| A6 | **Rotate the Groq API key** | Pasted in plaintext twice; assume compromised |

### Engineering debt created or found

| # | Item |
| --- | --- |
| **B1** | `products` and `categories` routes still validate in-controller — migrate to schemas |
| **B2** | Free shipping threshold and fee are in `.env` but undocumented in the SRS |
| **B3** | `Product.category` is still a string, not a foreign key (ERD gap 1) — deleting a category orphans products |
| **B4** | Order creation is not transactional: a failure between reading products and writing the order leaves nothing behind, but a partial coupon `usedCount` increment would |
| **B5** | `Coupon.usedCount` is still incremented by application code, not derived from orders |

### Documentation drift (D1–D8) — carried for five weeks

Now contradicted by six documents:

| ID | Defect |
| --- | --- |
| **D1** | `SRD.md` §9.2 and `SRS.md` REQ-AI-1 specify **Google Gemini**; the code uses **Groq** |
| **D2** | SRS scope calls the assistant "local NLP" only |
| **D3** | NFR-29 claims 121 tests; actual is **290** |
| **D4** | NFR-4 requires < 200 ms assistant response; measured 1.5–3.2 s |
| **D5** | `SRD.md` §4 titled "Data Flow Diagrams" holds process flows |
| **D6** | Use case specs live in `SRD.md`, not the SRS (IEEE 830) |
| **D7** | Use case diagram is textual only |
| **D8** | NFR-33 overstates cache coverage |

`API_CONTRACTS.md` also stated "prices are never accepted from the client" —
**which was false until this week**. That document is now accurate.

### Still outstanding from Week 1

The user interviews. Nine weeks on, and they now affect scope rather than only
the report.

---

## 5. Next Week Objectives — Week 7

**Expected deliverable:** not yet supplied. Proposed, in priority order:

**W7.1 — Apply the schemas everywhere (B1).** `products` and `categories` are
the last two modules validating in-controller. Completing this means every
endpoint's input is declared once, and validation stops being something a
developer must remember.

**W7.2 — Make order creation transactional (B4).** MongoDB transactions are not
supported on every deployment target — Atlas requires a replica set, standalone
`mongod` does not. So: decide, document, and implement idempotency keys or
compensating writes rather than assuming transactions are available. Record the
decision as an ADR.

**W7.3 — Derive `Coupon.usedCount` from orders (B5).** Now that `couponCode` is
stored on the order, usage can be counted rather than incremented. Removes a
counter that can drift from the history it purports to reflect.

**W7.4 — Fix the category foreign key (B3).** The last of the three ERD
defects. Requires a migration: backfill an `ObjectId` from the existing string,
then enforce it.

**W7.5 — Close the documentation drift (D1–D8).** Six documents now disagree
with each other and with the code. Cheaper to fix than to keep explaining, and
it is the kind of inconsistency a reviewer finds first.

**W7.6 — E2E over the UI.** The vertical slice is tested from the HTTP layer
down. Playwright or Cypress over the real SPA would cover the layer above it,
including the guest checkout form and admin order confirmation.