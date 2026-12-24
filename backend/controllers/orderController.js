import { withTransaction } from '../config/db.js'
import {
  ORDER_STATUSES,
  createOrder as insertOrder,
  findOrderById,
  listOrdersByUser,
  listAllOrders,
  updateOrder,
} from '../repositories/orders.js'
import {
  findProductsByIds,
  setProductStock,
} from '../repositories/products.js'
import { findCouponByCode } from '../repositories/coupons.js'
import { calculateOrder } from '../utils/pricing.js'

/**
 * Order creation.
 *
 * Prices are computed here from product rows, never read from the request.
 * The request carries what the shopper wants (ids + quantities); the pricing
 * engine decides what it costs.
 */

const resolveSelections = async (items) => {
  const ids = [...new Set(items.map((i) => String(i.productId)))]

  const found = await findProductsByIds(ids)
  const byId = new Map(found.map((p) => [String(p.id), p]))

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
  return findCouponByCode(code, { activeOnly: true })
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

  const order = await insertOrder({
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
    statusHistory: [{ status: 'ordered', note: '', timestamp: new Date() }],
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
  const orders = await listOrdersByUser(req.user.id)
  res.json(orders)
}

export const getOrderById = async (req, res) => {
  const order = await findOrderById(req.params.id, { populateUser: true })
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
  const status = req.query.status
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))

  const result = await listAllOrders({ status, page, limit })

  res.json({
    orders: result.orders,
    page: result.page,
    pages: Math.ceil(result.total / result.limit),
    total: result.total,
  })
}

export const markOrderAsPaid = async (req, res) => {
  const result = await withTransaction(async ({ query: q }) => {
    const order = await findOrderById(req.params.id, { q, forUpdate: true })
    if (!order) return { status: 404, message: 'Order not found' }
    if (order.isPaid) return { status: 409, message: 'Order is already marked paid' }

    const statusHistory = [
      ...order.statusHistory,
      { status: order.status, note: 'Marked paid', timestamp: new Date() },
    ]
    const updated = await updateOrder(
      order._id,
      { isPaid: true, paidAt: new Date(), statusHistory },
      { q },
    )
    return { order: updated }
  })

  if (result.message) return res.status(result.status).json({ message: result.message })
  res.json(result.order)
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

  const result = await withTransaction(async ({ query: q }) => {
    const order = await findOrderById(req.params.id, { q, forUpdate: true })
    if (!order) return { status: 404, message: 'Order not found' }

    if (order.status === status) {
      return { status: 400, message: `Order is already "${status}"` }
    }

    if (!ORDER_STATUSES.includes(status)) {
      return { status: 400, message: `Invalid status "${status}"` }
    }

    if (status === 'confirmed') {
      const productIds = [...new Set(order.items.map((i) => String(i.product)))]
      const products = await findProductsByIds(productIds, { q, forUpdate: true })
      const byId = new Map(products.map((p) => [String(p.id), p]))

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
        return {
          status: 409,
          message: `Insufficient stock: ${short.join(', ')}`,
        }
      }

      for (const item of order.items) {
        const product = byId.get(String(item.product))
        await setProductStock(product.id, product.stock - item.quantity, { q })
      }
    }

    const statusHistory = [
      ...order.statusHistory,
      { status, note: note || '', timestamp: new Date() },
    ]
    const patch = { status, statusHistory }
    if (status === 'delivered') {
      patch.isDelivered = true
      patch.deliveredAt = new Date()
    }

    const updated = await updateOrder(order._id, patch, { q })
    return { order: updated }
  })

  if (result.message) return res.status(result.status).json({ message: result.message })
  res.json(result.order)
}
