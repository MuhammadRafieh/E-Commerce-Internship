import { query } from '../config/db.js'
import { newId, buildSet, parseJson } from './helpers.js'

const COLUMNS =
  'id, user_id, guest_email, items, shipping_address, payment_method, items_price, shipping_price, discount, coupon_code, total_price, is_paid, paid_at, is_delivered, delivered_at, status, status_history, created_at, updated_at'

export const ORDER_STATUSES = [
  'ordered',
  'confirmed',
  'dispatched',
  'arrived_at_city',
  'assigned_to_rider',
  'delivered',
]

export const shapeOrder = (row, { populatedUser = false } = {}) => {
  if (!row) return null

  let user = row.user_id ?? null
  if (populatedUser) {
    user =
      row.user_id && (row.user_name != null || row.user_email != null)
        ? { _id: row.user_id, id: row.user_id, name: row.user_name, email: row.user_email }
        : null
  }

  return {
    _id: row.id,
    id: row.id,
    user,
    guestEmail: row.guest_email ?? null,
    items: parseJson(row.items, []),
    shippingAddress: parseJson(row.shipping_address, {}),
    paymentMethod: row.payment_method,
    itemsPrice: Number(row.items_price),
    shippingPrice: Number(row.shipping_price),
    discount: Number(row.discount),
    couponCode: row.coupon_code ?? null,
    totalPrice: Number(row.total_price),
    isPaid: row.is_paid,
    paidAt: row.paid_at ?? null,
    isDelivered: row.is_delivered,
    deliveredAt: row.delivered_at ?? null,
    status: row.status,
    statusHistory: parseJson(row.status_history, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

const INSERT_COLUMNS = `id, user_id, guest_email, items, shipping_address, payment_method,
  items_price, shipping_price, discount, coupon_code, total_price,
  is_paid, paid_at, is_delivered, delivered_at, status, status_history`

export const createOrder = async (data, { q = null } = {}) => {
  const run = q || query
  const {
    id = newId(),
    user = null,
    guestEmail = null,
    items = [],
    shippingAddress = {},
    paymentMethod = 'stripe',
    itemsPrice,
    shippingPrice,
    discount = 0,
    couponCode = null,
    totalPrice,
    isPaid = false,
    paidAt = null,
    isDelivered = false,
    deliveredAt = null,
    status = 'ordered',
    statusHistory = [],
  } = data

  const params = [
    id,
    user || null,
    guestEmail ?? null,
    JSON.stringify(items),
    JSON.stringify(shippingAddress),
    paymentMethod,
    Number(itemsPrice),
    Number(shippingPrice),
    Number(discount || 0),
    couponCode ?? null,
    Number(totalPrice),
    Boolean(isPaid),
    paidAt,
    Boolean(isDelivered),
    deliveredAt,
    status,
    JSON.stringify(statusHistory),
  ]

  const placeholders = params
    .map((_, i) => {
      const n = i + 1
      if (n === 4 || n === 5 || n === 17) return `$${n}::jsonb`
      return `$${n}`
    })
    .join(', ')

  const { rows } = await run(
    `INSERT INTO orders (${INSERT_COLUMNS}) VALUES (${placeholders}) RETURNING ${COLUMNS}`,
    params,
  )
  return shapeOrder(rows[0])
}

export const findOrderById = async (
  id,
  { q = null, populateUser = false, forUpdate = false } = {},
) => {
  const run = q || query
  const select = populateUser
    ? `${prefixed('o')}, u.name AS user_name, u.email AS user_email`
    : prefixed('o')
  const { rows } = await run(
    `SELECT ${select} FROM orders o
     ${populateUser ? 'LEFT JOIN users u ON u.id = o.user_id' : ''}
     WHERE o.id = $1${forUpdate ? ' FOR UPDATE OF o' : ''}`,
    [id],
  )
  return shapeOrder(rows[0], { populatedUser: populateUser })
}

function prefixed(alias) {
  return COLUMNS.split(', ')
    .map((c) => `${alias}.${c}`)
    .join(', ')
}

export const listOrdersByUser = async (userId) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId],
  )
  return rows.map((row) => shapeOrder(row))
}

export const listAllOrders = async ({ status, page = 1, limit = 20 } = {}) => {
  const params = []
  let where = ''
  if (status) {
    params.push(status)
    where = `WHERE o.status = $${params.length}`
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1)
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20))
  const offset = (pageNum - 1) * limitNum

  const countResult = await query(
    `SELECT COUNT(*)::int AS total FROM orders o ${where}`,
    params,
  )

  const listParams = [...params, limitNum, offset]
  const listResult = await query(
    `SELECT ${prefixed('o')}, u.name AS user_name, u.email AS user_email
     FROM orders o LEFT JOIN users u ON u.id = o.user_id
     ${where}
     ORDER BY o.created_at DESC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams,
  )

  return {
    orders: listResult.rows.map((row) => shapeOrder(row, { populatedUser: true })),
    total: countResult.rows[0].total,
    page: pageNum,
    limit: limitNum,
  }
}

export const recentOrders = async (limit = 50) => {
  const { rows } = await query(
    `SELECT ${prefixed('o')}, u.name AS user_name, u.email AS user_email
     FROM orders o LEFT JOIN users u ON u.id = o.user_id
     ORDER BY o.created_at DESC LIMIT $1`,
    [limit],
  )
  return rows.map((row) => shapeOrder(row, { populatedUser: true }))
}

export const updateOrder = async (id, patch, { q = null } = {}) => {
  const run = q || query
  const map = {
    isPaid: 'is_paid',
    paidAt: 'paid_at',
    isDelivered: 'is_delivered',
    deliveredAt: 'delivered_at',
    status: 'status',
    statusHistory: 'status_history',
    couponCode: 'coupon_code',
    totalPrice: 'total_price',
    discount: 'discount',
    itemsPrice: 'items_price',
    shippingPrice: 'shipping_price',
  }
  const params = []
  const clauses = []
  for (const [key, column] of Object.entries(map)) {
    if (patch[key] === undefined) continue
    params.push(key === 'statusHistory' ? JSON.stringify(patch[key]) : patch[key])
    clauses.push(
      key === 'statusHistory'
        ? `${column} = $${params.length}::jsonb`
        : `${column} = $${params.length}`,
    )
  }
  if (!clauses.length) return findOrderById(id, { q: run })
  params.push(id)
  const { rows } = await run(
    `UPDATE orders SET ${clauses.join(', ')}, updated_at = now()
     WHERE id = $${params.length} RETURNING ${COLUMNS}`,
    params,
  )
  return shapeOrder(rows[0])
}

export const countOrders = async () => {
  const { rows } = await query('SELECT COUNT(*)::int AS count FROM orders')
  return rows[0].count
}
