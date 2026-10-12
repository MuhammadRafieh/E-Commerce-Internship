/**
 * Unit tests for the validation schemas.
 *
 * The property that matters most: **no order schema accepts a price field.**
 * That is the fix for the price-tampering vulnerability, expressed declaratively
 * so it holds before a handler is entered. If someone later adds `totalPrice` to
 * `createOrderSchema`, these tests fail.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createOrderSchema,
  createGuestOrderSchema,
  loginSchema,
  registerSchema,
  addCartItemSchema,
  createProductSchema,
  createCouponSchema,
  updateCouponSchema,
  chatSchema,
  validateCouponSchema,
} from '../../schemas/index.js'

const ok = (schema, value) => schema.safeParse(value).success
const issues = (schema, value) => schema.safeParse(value).error?.issues ?? []

const address = {
  fullName: 'Ayesha Khan',
  address: '1 Test St',
  city: 'Lahore',
  postalCode: '54000',
  country: 'Pakistan',
}

/* ---- The anti-tampering property ---- */

test('an order schema rejects every client-supplied price field', () => {
  const base = {
    items: [{ productId: 'a'.repeat(24), quantity: 1 }],
    shippingAddress: address,
  }

  for (const field of ['totalPrice', 'itemsPrice', 'shippingPrice', 'discount']) {
    const result = createOrderSchema.safeParse({ ...base, [field]: 1 })
    assert.equal(result.success, false, `${field} must be rejected`)
    assert.match(
      result.error.issues[0].message,
      new RegExp(field),
      `the error should name the offending field: ${field}`,
    )
  }
})

test('a legitimate order is accepted', () => {
  const result = createOrderSchema.safeParse({
    items: [{ productId: 'a'.repeat(24), quantity: 2 }],
    shippingAddress: address,
    paymentMethod: 'cod',
  })
  assert.equal(result.success, true, JSON.stringify(result.error?.issues))
})

test('an order needs at least one item', () => {
  assert.equal(ok(createOrderSchema, { items: [], shippingAddress: address }), false)
})

test('a guest order needs an email', () => {
  const base = { items: [{ productId: 'a'.repeat(24), quantity: 1 }], shippingAddress: address }
  assert.equal(ok(createGuestOrderSchema, base), false)
  assert.equal(ok(createGuestOrderSchema, { ...base, guestEmail: 'a@example.com' }), true)
})

test('an invalid email is rejected', () => {
  const base = { items: [{ productId: 'a'.repeat(24), quantity: 1 }], shippingAddress: address }
  assert.equal(ok(createGuestOrderSchema, { ...base, guestEmail: 'not-an-email' }), false)
})

/* ---- Coercion and defaults ---- */

test('an absent payment method defaults to stripe', () => {
  const parsed = createOrderSchema.parse({
    items: [{ productId: 'a'.repeat(24), quantity: 1 }],
    shippingAddress: address,
  })
  assert.equal(parsed.paymentMethod, 'stripe')
})

test('a numeric string quantity is rejected rather than coerced', () => {
  /* Coercion here would be wrong: "2" arriving as a string is more likely a
     client bug than an intent, and the schema says integer. */
  const result = createOrderSchema.safeParse({
    items: [{ productId: 'a'.repeat(24), quantity: '2' }],
    shippingAddress: address,
  })
  assert.equal(result.success, false)
})

test('a fractional quantity is rejected', () => {
  assert.equal(
    ok(createOrderSchema, {
      items: [{ productId: 'a'.repeat(24), quantity: 2.5 }],
      shippingAddress: address,
    }),
    false,
  )
})

test('a malformed product id is rejected', () => {
  assert.equal(
    ok(createOrderSchema, { items: [{ productId: 'not-an-id', quantity: 1 }], shippingAddress: address }),
    false,
  )
})

/* ---- Auth ---- */

test('a short password is rejected', () => {
  assert.equal(ok(registerSchema, { name: 'A', email: 'a@b.com', password: '12345' }), false)
})

test('emails are trimmed and lowercased', () => {
  const parsed = registerSchema.parse({ name: 'Ayesha', email: '  Ayesha@Example.COM ', password: 'secret1' })
  assert.equal(parsed.email, 'ayesha@example.com')
})

test('login requires a password but does not impose a length', () => {
  assert.equal(ok(loginSchema, { email: 'a@b.com', password: '' }), false)
  assert.equal(ok(loginSchema, { email: 'a@b.com', password: 'x' }), true, 'verified at login, not here')
})

test('profile update cannot escalate a role', () => {
  const update = registerSchema.shape
  assert.equal(ok(registerSchema, { name: 'A', email: 'a@b.com', password: 'secret1', role: 'admin' }), false,
    'a client must not be able to set its own role')
})

/* ---- Products ---- */

test('a product needs a non-negative price and stock', () => {
  const base = { name: 'X', price: 1, description: 'd', category: 'electronics', stock: 1, image: 'i' }
  assert.equal(ok(createProductSchema, base), true)
  assert.equal(ok(createProductSchema, { ...base, price: -1 }), false)
  assert.equal(ok(createProductSchema, { ...base, stock: -1 }), false)
})

test('a fractional stock count is rejected', () => {
  const base = { name: 'X', price: 1, description: 'd', category: 'electronics', stock: 1, image: 'i' }
  assert.equal(ok(createProductSchema, { ...base, stock: 1.5 }), false)
})

test('a rating above five is rejected', () => {
  const base = { name: 'X', price: 1, description: 'd', category: 'electronics', stock: 1, image: 'i' }
  assert.equal(ok(createProductSchema, { ...base, rating: 9 }), false)
})

/* ---- Coupons ---- */

test('a percentage coupon cannot exceed 100', () => {
  const base = { code: 'save', discountType: 'percentage', discountAmount: 10 }
  assert.equal(ok(createCouponSchema, base), true)
  assert.equal(ok(createCouponSchema, { ...base, discountAmount: 150 }), false)
})

test('a flat coupon may exceed 100', () => {
  const base = { code: 'save', discountType: 'flat', discountAmount: 10 }
  assert.equal(ok(createCouponSchema, { ...base, discountAmount: 5000 }), true)
})

test('a zero discount is rejected', () => {
  const base = { code: 'save', discountType: 'percentage', discountAmount: 0 }
  assert.equal(ok(createCouponSchema, base), false)
})

test('updating one field does not require the others', () => {
  /* The percentage check must not fire on a partial update that never mentions
     discountType — that would make "rename the code" impossible. */
  assert.equal(ok(updateCouponSchema, { code: 'NEW' }), true)
  assert.equal(ok(updateCouponSchema, { discountType: 'percentage', discountAmount: 150 }), false)
})

/* ---- Cart ---- */

test('a cart item needs a valid id and a positive quantity', () => {
  assert.equal(ok(addCartItemSchema, { productId: 'a'.repeat(24), quantity: 1 }), true)
  assert.equal(ok(addCartItemSchema, { productId: 'bad', quantity: 1 }), false)
  assert.equal(ok(addCartItemSchema, { productId: 'a'.repeat(24), quantity: 0 }), false)
})

test('cart quantity defaults to one', () => {
  assert.equal(addCartItemSchema.parse({ productId: 'a'.repeat(24) }).quantity, 1)
})

/* ---- Assistant ---- */

test('an empty assistant message is rejected', () => {
  assert.equal(ok(chatSchema, { message: '' }), false)
  assert.equal(ok(chatSchema, { message: '   ' }), false)
})

test('an over-long assistant message is rejected', () => {
  assert.equal(ok(chatSchema, { message: 'a'.repeat(501) }), false)
})

test('history accepts a system role so the controller can filter it', () => {
  /* The schema admits 'system' and middleware/tenant filtering plus the
     controller drop it. Accepting it here and filtering downstream is deliberate:
     silently accepting an unknown role would be worse. */
  const result = chatSchema.safeParse({ message: 'hi', history: [{ role: 'system', text: 'x' }] })
  assert.equal(result.success, true)
})

test('history rejects a malformed entry', () => {
  assert.equal(ok(chatSchema, { message: 'hi', history: [{ role: 'user' }] }), false)
})