/**
 * Vertical slice: guest checkout → order created → admin confirms → stock deducted.
 *
 * One flow, every layer. Frontend request shape → validation middleware →
 * controller → pricing engine → Mongoose → database, then the fulfilment
 * transition and its stock side effects.
 *
 * The reason this flow: it touches more layers than any other in the project.
 * Cart pricing, the coupon engine, order creation, the order state machine,
 * stock accounting, and admin RBAC are all on this path. A regression anywhere
 * between the browser and the database shows up here.
 *
 * Requires MongoDB. Skips rather than fails when it is unreachable, matching
 * every other integration suite.
 */
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { createServer } from 'node:http'

import mongoose from 'mongoose'
import { connectTestDb, disconnectTestDb, clearCollection } from '../helpers/db.js'
import { createGuestOrderSchema, updateOrderStatusSchema } from '../../schemas/index.js'
import { validate } from '../../middleware/validate.js'

/* The connection must be settled BEFORE any model is loaded, and ESM hoists
   static imports above top-level code. So the database connects first and the
   models are imported dynamically afterwards — the same ordering the other
   integration suites use. A model loaded first compiles against an unconnected
   connection and the suite hangs instead of failing. */
const ready = await connectTestDb()

if (!ready) console.log('[verticalSlice] MongoDB unreachable — skipping')

const { default: Product } = await import('../../models/Product.js')
const { default: Order } = await import('../../models/Order.js')
const { default: Coupon } = await import('../../models/Coupon.js')
const { createOrder, createGuestOrder, updateOrderStatus } = await import(
  '../../controllers/orderController.js'
)
const { calculateOrder, SHIPPING_FEE } = await import('../../utils/pricing.js')

const suite = ready ? test : test.skip

let server
let baseUrl

const ADDRESS = {
  fullName: 'Ayesha Khan',
  address: '1 Test Street',
  city: 'Lahore',
  postalCode: '54000',
  country: 'Pakistan',
}

/** Minimal server, no auth — this slice is about business logic, not RBAC. */
const startServer = () => {
  const app = express()
  app.use(express.json())
  app.post('/api/orders/guest', validate(createGuestOrderSchema), createGuestOrder)
  app.put('/api/orders/:id/status', validate(updateOrderStatusSchema), updateOrderStatus)

  server = createServer(app)
  return new Promise((resolve) => {
    server.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`
      resolve()
    })
  })
}

const post = async (path, body) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}

const put = async (path, body) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}

const makeProduct = (over = {}) =>
  Product.create({
    name: 'Slice Test Product',
    description: 'For the vertical slice test',
    category: 'electronics',
    price: 3000,
    stock: 10,
    image: 'https://example.com/i.jpg',
    ...over,
  })

suite.before(async () => {
  await startServer()
})

after(async () => {
  await new Promise((resolve) => server?.close(resolve))
  await disconnectTestDb()
})

suite.beforeEach(async () => {
  for (const c of ['products', 'orders', 'coupons']) await clearCollection(c)
})

/* ─── Layer 1: request reaches the database ─────────────────────────────── */

suite('a guest order travels from request shape to a stored document', async () => {
  const product = await makeProduct()

  const { status, body } = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 2 }],
    shippingAddress: ADDRESS,
    paymentMethod: 'cod',
    guestEmail: 'guest@example.com',
  })

  assert.equal(status, 201)

  /* Engine output, not client input. */
  assert.equal(body.itemsPrice, 6000)
  assert.equal(body.discount, 0)
  assert.equal(body.totalPrice, 6000, 'free above the threshold')
  assert.equal(body.status, 'ordered')
  assert.equal(body.guestEmail, 'guest@example.com')
  assert.equal(body.user, null)

  /* The snapshot is on the stored document, not recomputed on read. */
  const stored = await Order.findById(body._id)
  assert.equal(stored.items[0].name, 'Slice Test Product')
  assert.equal(stored.items[0].price, 3000)
  assert.equal(stored.statusHistory.length, 1)
  assert.equal(stored.statusHistory[0].status, 'ordered')
})

/* ─── Layer 2: the price is the server's, not the client's ──────────────── */

suite('a client-supplied total is rejected', async () => {
  const product = await makeProduct()

  const { status, body } = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 1 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
    totalPrice: 1,
  })

  assert.equal(status, 400)
  assert.match(body.message, /totalPrice/)

  assert.equal(await Order.countDocuments(), 0, 'nothing may be persisted')
})

suite('the stored total always equals the engine result', async () => {
  const product = await makeProduct({ price: 349.99, stock: 5 })

  const { body } = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 3 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })

  const stored = await Order.findById(body._id)
  const expected = calculateOrder({
    selections: [{ product: product.toObject(), quantity: 3 }],
    coupon: null,
  })

  assert.equal(stored.totalPrice, expected.order.totalPrice)
  /* 3 x 349.99 = 1049.97, which is below the free-shipping threshold, so the
     shipping fee applies. The point of the assertion is the items arithmetic:
     no float drift across three multiplications. */
  assert.equal(stored.itemsPrice, 1049.97)
  assert.equal(stored.totalPrice, 1049.97 + SHIPPING_FEE)
})

/* ─── Layer 3: coupons flow through to the order ───────────────────────── */

suite('a coupon reduces the stored total and is recorded on the order', async () => {
  const product = await makeProduct({ price: 5000, stock: 10 })
  const coupon = await Coupon.create({
    code: 'SAVE10',
    discountType: 'percentage',
    discountAmount: 10,
    minOrderValue: 1000,
  })

  const { status, body } = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 1 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
    couponCode: 'SAVE10',
  })

  assert.equal(status, 201)
  assert.equal(body.itemsPrice, 5000)
  assert.equal(body.discount, 500)
  assert.equal(body.totalPrice, 4500)
  /* Recorded, so "which orders used SAVE10?" is answerable after the fact. */
  assert.equal(body.couponCode, 'SAVE10')

  const stored = await Order.findById(body._id)
  assert.equal(stored.couponCode, coupon.code)
})

suite('an invalid coupon is ignored rather than failing the order', async () => {
  const product = await makeProduct({ price: 5000 })

  const { status, body } = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 1 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
    couponCode: 'NOPE',
  })

  assert.equal(status, 201)
  assert.equal(body.discount, 0)
  assert.equal(body.totalPrice, 5000)
})

/* ─── Layer 4: stock rules ─────────────────────────────────────────────── */

suite('ordering more than the stock allows is refused', async () => {
  const product = await makeProduct({ stock: 2 })

  const { status, body } = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 5 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })

  assert.equal(status, 400)
  assert.match(body.message, /Only 2/)
  assert.equal(await Order.countDocuments(), 0)
})

suite('an unknown product id is refused rather than silently dropped', async () => {
  const { status, body } = await post('/api/orders/guest', {
    items: [{ productId: 'ffffffffffffffffffffffff', quantity: 1 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })

  assert.equal(status, 400)
  assert.match(body.message, /Unknown product/)
})

/* ─── Layer 5: the fulfilment transition and its side effects ──────────── */

suite('confirming an order deducts stock exactly once', async () => {
  const product = await makeProduct({ stock: 10 })

  const created = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 3 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })
  const orderId = created.body._id

  /* Stock is not deducted at order time — only at fulfilment. */
  assert.equal((await Product.findById(product._id)).stock, 10, 'unchanged until confirmed')

  const confirm = await put(`/api/orders/${orderId}/status`, { status: 'confirmed' })
  assert.equal(confirm.status, 200)
  assert.equal((await Product.findById(product._id)).stock, 7)

  /* Confirming twice must not deduct again. */
  const again = await put(`/api/orders/${orderId}/status`, { status: 'confirmed' })
  assert.equal(again.status, 400)
  assert.equal((await Product.findById(product._id)).stock, 7, 'no double deduction')
})

suite('a status transition appends to the audit trail', async () => {
  const product = await makeProduct({ stock: 10 })
  const created = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 1 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })

  await put(`/api/orders/${created.body._id}/status`, { status: 'confirmed' })
  await put(`/api/orders/${created.body._id}/status`, { status: 'dispatched', note: 'Handed to rider' })

  const stored = await Order.findById(created.body._id)
  assert.equal(stored.statusHistory.length, 3)
  assert.deepEqual(
    stored.statusHistory.map((h) => h.status),
    ['ordered', 'confirmed', 'dispatched'],
  )
  assert.equal(stored.statusHistory[2].note, 'Handed to rider')
})

suite('delivering sets the delivery flags', async () => {
  const product = await makeProduct({ stock: 10 })
  const created = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 1 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })

  for (const status of ['confirmed', 'dispatched', 'arrived_at_city', 'assigned_to_rider', 'delivered']) {
    await put(`/api/orders/${created.body._id}/status`, { status })
  }

  const stored = await Order.findById(created.body._id)
  assert.equal(stored.isDelivered, true)
  assert.ok(stored.deliveredAt)
})

suite('a confirmation with insufficient stock changes nothing', async () => {
  const product = await makeProduct({ stock: 10 })
  const created = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 8 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })

  /* Another shopper takes the remaining stock in between. */
  await Product.findByIdAndUpdate(product._id, { stock: 2 })

  const confirm = await put(`/api/orders/${created.body._id}/status`, { status: 'confirmed' })

  assert.equal(confirm.status, 409)
  assert.match(confirm.body.message, /Insufficient stock/)
  assert.equal((await Product.findById(product._id)).stock, 2, 'stock must not go negative')

  const stored = await Order.findById(created.body._id)
  assert.equal(stored.status, 'ordered', 'status must not advance')
})

suite('an invalid status is rejected by the schema', async () => {
  const product = await makeProduct()
  const created = await post('/api/orders/guest', {
    items: [{ productId: String(product._id), quantity: 1 }],
    shippingAddress: ADDRESS,
    guestEmail: 'guest@example.com',
  })

  const bad = await put(`/api/orders/${created.body._id}/status`, { status: 'teleported' })
  assert.equal(bad.status, 400)
})