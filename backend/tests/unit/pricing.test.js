/**
 * Unit tests for the pricing engine.
 *
 * Pure functions, no database. These are the numbers a shopper pays, so the
 * tests are about arithmetic and edge cases rather than happy paths: rounding,
 * coupon clamping, negative totals, and duplicate lines.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  money,
  buildLineItems,
  applyCoupon,
  shippingFor,
  calculateOrder,
  policy,
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_FEE,
} from '../../utils/pricing.js'

const product = (over = {}) => ({
  _id: 'p1',
  name: 'Test Product',
  price: 100,
  stock: 10,
  image: 'img.jpg',
  ...over,
})

const coupon = (over = {}) => ({
  code: 'SAVE10',
  discountType: 'percentage',
  discountAmount: 10,
  minOrderValue: 0,
  maxUses: null,
  usedCount: 0,
  isActive: true,
  expiresAt: null,
  ...over,
})

/* ---- Money ---- */

test('money rounds to paise', () => {
  assert.equal(money(10.005), 10.01)
  assert.equal(money(0.1 + 0.2), 0.3, 'float drift must not survive')
  assert.equal(money(349.994), 349.99)
  assert.equal(money(1.005), 1.01, 'EPSILON guard, not naive rounding')
})

/* ---- Line items ---- */

test('builds line items from product rows', () => {
  const result = buildLineItems([{ product: product(), quantity: 2 }])
  assert.equal(result.ok, true)
  assert.equal(result.items[0].quantity, 2)
  assert.equal(result.itemsPrice, 200)
})

test('snapshots name, price and image onto the line', () => {
  // An order is an immutable financial record; editing the product later must
  // not rewrite what the customer was charged.
  const result = buildLineItems([{ product: product({ price: 349.99 }), quantity: 1 }])
  assert.equal(result.items[0].price, 349.99)
  assert.equal(result.items[0].name, 'Test Product')
  assert.ok(result.items[0].image)
})

test('rejects a quantity above available stock', () => {
  const result = buildLineItems([{ product: product({ stock: 5 }), quantity: 6 }])
  assert.equal(result.ok, false)
  assert.match(result.error, /Only 5/)
})

test('rejects an out-of-stock product with a clearer message', () => {
  const result = buildLineItems([{ product: product({ stock: 0 }), quantity: 1 }])
  assert.equal(result.ok, false)
  assert.match(result.error, /out of stock/i)
})

test('merges duplicate lines before checking stock', () => {
  // Splitting a line to dodge a stock check must not work: 6 + 6 = 12 > 10.
  const result = buildLineItems([
    { product: product({ stock: 10 }), quantity: 6 },
    { product: product({ stock: 10 }), quantity: 6 },
  ])
  assert.equal(result.ok, false)
  assert.match(result.error, /remain/)
})

test('rejects a fractional quantity', () => {
  const result = buildLineItems([{ product: product(), quantity: 2.5 }])
  assert.equal(result.ok, false)
  assert.match(result.error, /whole number/)
})

test('rejects a zero or negative quantity', () => {
  for (const q of [0, -1]) {
    assert.equal(buildLineItems([{ product: product(), quantity: q }]).ok, false)
  }
})

test('rejects an empty order', () => {
  assert.equal(buildLineItems([]).ok, false)
})

/* ---- Coupons ---- */

test('applies a percentage coupon', () => {
  const r = applyCoupon(coupon({ discountAmount: 10 }), 500)
  assert.equal(r.valid, true)
  assert.equal(r.discount, 50)
  assert.equal(r.coupon.code, 'SAVE10')
})

test('applies a flat coupon', () => {
  const r = applyCoupon(coupon({ discountType: 'flat', discountAmount: 75 }), 500)
  assert.equal(r.discount, 75)
})

test('a flat coupon cannot exceed the subtotal', () => {
  const r = applyCoupon(coupon({ discountType: 'flat', discountAmount: 5000 }), 200)
  assert.equal(r.discount, 200, 'discount is clamped to the subtotal')
})

test('a 100% coupon produces a zero total, never a negative one', () => {
  const r = applyCoupon(coupon({ discountAmount: 100 }), 349.99)
  assert.equal(r.discount, 349.99)
})

test('rejects a coupon below its minimum order value', () => {
  const r = applyCoupon(coupon({ minOrderValue: 1000 }), 500)
  assert.equal(r.valid, false)
  assert.match(r.message, /Minimum order value/)
})

test('rejects an expired coupon', () => {
  const r = applyCoupon(coupon({ expiresAt: new Date(Date.now() - 1000) }), 500)
  assert.equal(r.valid, false)
  assert.match(r.message, /expired/i)
})

test('accepts a coupon that has not yet expired', () => {
  const r = applyCoupon(coupon({ expiresAt: new Date(Date.now() + 60_000) }), 500)
  assert.equal(r.valid, true)
})

test('rejects an exhausted coupon', () => {
  const r = applyCoupon(coupon({ maxUses: 10, usedCount: 10 }), 500)
  assert.equal(r.valid, false)
  assert.match(r.message, /usage limit/)
})

test('accepts a coupon one use short of its limit', () => {
  const r = applyCoupon(coupon({ maxUses: 10, usedCount: 9 }), 500)
  assert.equal(r.valid, true)
})

test('rejects an inactive coupon', () => {
  const r = applyCoupon(coupon({ isActive: false }), 500)
  assert.equal(r.valid, false)
})

test('an unknown coupon yields no discount rather than an error', () => {
  const r = applyCoupon(null, 500)
  assert.equal(r.valid, false)
  assert.equal(r.discount, 0)
})

/* ---- Shipping ---- */

test('shipping is free at or above the threshold', () => {
  assert.equal(shippingFor(FREE_SHIPPING_THRESHOLD), 0)
  assert.equal(shippingFor(FREE_SHIPPING_THRESHOLD + 1), 0)
})

test('shipping is charged below the threshold', () => {
  assert.equal(shippingFor(1), SHIPPING_FEE)
})

test('shipping is free for a zero subtotal', () => {
  assert.equal(shippingFor(0), 0)
})

test('the free-shipping threshold is a rupee amount, not a token one', () => {
  // It used to be 50, applied in the frontend — which read as dollars and made
  // free shipping apply to almost everything.
  assert.ok(FREE_SHIPPING_THRESHOLD >= 500, 'threshold must be a plausible rupee amount')
})

/* ---- The order total ---- */

test('calculates a complete order', () => {
  const r = calculateOrder({
    selections: [{ product: product({ price: 3000 }), quantity: 2 }],
    coupon: coupon({ discountAmount: 10 }),
  })

  assert.equal(r.ok, true)
  assert.equal(r.order.itemsPrice, 6000)
  assert.equal(r.order.discount, 600)
  assert.equal(r.order.shippingPrice, 0, '6000 - 600 is above the threshold')
  assert.equal(r.order.totalPrice, 5400)
  assert.equal(r.order.coupon.code, 'SAVE10')
})

test('shipping is assessed after the discount', () => {
  // A 90% coupon drops 1000 to 100, which is below the threshold — so shipping
  // is charged on what is actually payable, not on the pre-discount subtotal.
  const r = calculateOrder({
    selections: [{ product: product({ price: 1000 }), quantity: 1 }],
    coupon: coupon({ discountAmount: 90 }),
  })

  assert.equal(r.order.itemsPrice, 1000)
  assert.equal(r.order.discount, 900)
  assert.equal(r.order.shippingPrice, SHIPPING_FEE)
  assert.equal(r.order.totalPrice, 100 + SHIPPING_FEE)
})

test('total equals items minus discount plus shipping, always', () => {
  const cases = [
    { price: 50, qty: 1, c: null },
    { price: 500, qty: 3, c: coupon({ discountAmount: 15 }) },
    { price: 2000, qty: 1, c: coupon({ discountType: 'flat', discountAmount: 250 }) },
    { price: 349.99, qty: 3, c: coupon({ discountAmount: 33 }) },
  ]

  for (const { price, qty, c } of cases) {
    const r = calculateOrder({
      selections: [{ product: product({ price }), quantity: qty }],
      coupon: c,
    })
    const { itemsPrice, discount, shippingPrice, totalPrice } = r.order
    assert.equal(
      money(itemsPrice - discount + shippingPrice),
      totalPrice,
      `totals disagree for ${price} x ${qty}`,
    )
  }
})

test('an invalid coupon is ignored and the order still prices', () => {
  const r = calculateOrder({
    selections: [{ product: product({ price: 3000 }), quantity: 1 }],
    coupon: coupon({ expiresAt: new Date(Date.now() - 1000) }),
  })
  assert.equal(r.ok, true)
  assert.equal(r.order.discount, 0)
  assert.equal(r.order.totalPrice, 3000)
})

test('rejects an order with no selections', () => {
  const r = calculateOrder({ selections: [] })
  assert.equal(r.ok, false)
  assert.equal(r.status, 400)
})

test('policy exposes the thresholds for the UI', () => {
  const p = policy()
  assert.equal(p.freeShippingThreshold, FREE_SHIPPING_THRESHOLD)
  assert.equal(p.shippingFee, SHIPPING_FEE)
  assert.equal(p.currency, 'Rs')
})