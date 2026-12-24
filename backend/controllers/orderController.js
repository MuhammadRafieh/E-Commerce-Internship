import Order, { ORDER_STATUSES } from '../models/Order.js'
import Product from '../models/Product.js'
import Coupon from '../models/Coupon.js'
import { calculateOrder } from '../utils/pricing.js'

/**
 * Order creation.
 *
 * Prices are computed here from product rows, never read from the request. The
 * previous implementation accepted `itemsPrice`, `shippingPrice`, `totalPrice`
 * and `discount` from the body and wrote them to the database — and the guest
 * route had no authentication, so a Rs 15,000 order could be recorded as Rs 1.
 */

/**
 * Resolve `{productId, quantity}` selections against the database.
 *
 * Silently dropping an unknown id would let a shopper "order" nothing and still
 * receive an order number, so an unknown id is an error.
 */
const resolveSelections = async (items) => {
  const ids = [...new Set(items.map((i) => String(i.productId)))]

  const found = await Product.find({ _id: { $in: ids } })
  const byId = new Map(found.map((p) => [String(p._id), p]))

  const missing = ids.filter((id) => !byId.has(id))
  if (missing.length) {
    return { ok: false, error: `Unknown product: ${missing.join(', ')}`, status: 400 }
  }

  return {
    ok: true,
    selections: items.map((i) => ({ product: byId.get(String(i.productId)), quantity: i.quantity })),
  }
}

const findCoupon = async (code) => {
  if (!code) return null
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase(), isActive: true })
  return coupon
}

/** Shared body for both the authenticated and guest routes. */
const buildOrder = async ({ body, userId, guestEmail = null }) => {
  const resolved = await resolveSelections(body.items)
  if (!resolved.ok) return resolved

  const coupon = await findCoupon(body.couponCode)

  const calculated = calculateOrder({ selections: resolved.selections, coupon })
  if (!calculated.ok) return calculated

  const { items, itemsPrice, shippingPrice, discount, totalPrice, coupon: usedCoupon } =
    calculated.order

  /* The coupon code is recorded on the order. Without it, "which orders used
     SAVE20?" is unanswerable and a disputed discount has no evidence. This
     was ERD gap 2. */
  const order = await Order.create({
    user: userId || null,
    guestEmail,
    items,
    shippingAddress: body.shippingAddress,
    paymentMethod: body.paymentMethod || 'stripe',
    itemsPrice,
    shippingPrice,
    discount,
    totalPrice,
    couponCode: usedCoupon?.code || null,
    status: 'ordered',
    statusHistory: [{ status: 'ordered', timestamp: new Date() }],
  })

  return { ok: true, order }
}

export const createOrder = async (req, res) => {
  const result = await buildOrder({ body: req.validated, userId: req.user?.id || null })
  if (!result.ok) return res.status(result.status).json({ message: result.error })
  res.status(201).json(result.order)
}

export const createGuestOrder = async (req, res) => {
  const result = await buildOrder({
    body: req.validated,
    userId: null,
    guestEmail: req.validated.guestEmail,
  })
  if (!result.ok) return res.status(result.status).json({ message: result.error })
  res.status(201).json(result.order)
}

export const getMyOrders = async (req, res) => {
  const orders = await Order.find({ user: req.user.id }).sort('-createdAt')
  res.json(orders)
}

export const getOrderById = async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email')
  if (!order) return res.status(404).json({ message: 'Order not found' })

  const isAdmin = req.user && req.user.role === 'admin'

  /* A guest order has `user: null`, so reading order.user._id threw a
     TypeError and returned 500 instead of a 403. */
  const ownerId = order.user?._id?.toString() ?? null
  if (!isAdmin && (!ownerId || ownerId !== req.user.id)) {
    return res.status(403).json({ message: 'Not authorized' })
  }

  res.json(order)
}

export const getAllOrders = async (req, res) => {
  const filter = {}
  if (req.query.status) filter.status = req.query.status

  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))

  const [orders, total] = await Promise.all([
    /* `user` is populated because the admin list renders the customer's name
       and email and filters on both. Without it `order.user` is a bare ObjectId,
       so every row read "Unknown" and a name/email search silently matched
       nothing. Projecting name+email keeps the password hash out; a guest
       order has `user: null` and stays null, which is correct. */
    Order.find(filter).populate('user', 'name email').sort('-createdAt').skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ])

  res.json({ orders, page, pages: Math.ceil(total / limit), total })
}

export const markOrderAsPaid = async (req, res) => {
  const order = await Order.findById(req.params.id)
  if (!order) return res.status(404).json({ message: 'Order not found' })
  if (order.isPaid) return res.status(409).json({ message: 'Order is already marked paid' })

  order.isPaid = true
  order.paidAt = new Date()
  order.statusHistory.push({ status: order.status, note: 'Marked paid', timestamp: new Date() })
  await order.save()

  res.json(order)
}

/**
 * Advance an order's status, deducting stock on `confirmed`.
 *
 * Stock is deducted at fulfilment rather than at payment, so a paid-but-
 * unconfirmed order does not reduce availability. Deducting is all-or-nothing:
 * if any line is short, nothing is written.
 */
export const updateOrderStatus = async (req, res) => {
  const { status, note } = req.validated
  const order = await Order.findById(req.params.id)
  if (!order) return res.status(404).json({ message: 'Order not found' })

  if (order.status === status) {
    return res.status(400).json({ message: `Order is already "${status}"` })
  }

  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Invalid status "${status}"` })
  }

  if (status === 'confirmed') {
    const products = await Product.find({ _id: { $in: order.items.map((i) => i.product) } })
    const byId = new Map(products.map((p) => [String(p._id), p]))

    const short = []
    for (const item of order.items) {
      const product = byId.get(String(item.product))
      if (!product) short.push(`${item.name} (no longer exists)`)
      else if ((product.stock ?? 0) < item.quantity) {
        short.push(`${item.name} (only ${product.stock} left)`)
      }
    }

    /* Nothing is written unless every line can be satisfied — a partial
       deduction would leave stock inconsistent with no record of what changed. */
    if (short.length) {
      return res.status(409).json({
        message: `Insufficient stock: ${short.join(', ')}`,
      })
    }

    for (const item of order.items) {
      const product = byId.get(String(item.product))
      product.stock -= item.quantity
      await product.save()
    }
  }

  order.status = status
  order.statusHistory.push({ status, note: note || '', timestamp: new Date() })

  if (status === 'delivered') {
    order.isDelivered = true
    order.deliveredAt = new Date()
  }

  await order.save()
  res.json(order)
}