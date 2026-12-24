/**
 * One-off data migration: local/legacy MongoDB -> PostgreSQL (Neon).
 *
 * Usage:
 *   DATABASE_URL=postgres://... MONGO_URI=mongodb://localhost:27017/ecommerce \
 *     node scripts/import-mongo.mjs [--replace]
 *
 * Without --replace, rows are inserted with ON CONFLICT DO NOTHING, so the
 * script is re-runnable and never overwrites an existing row. With --replace,
 * every application table is truncated first and the snapshot is inserted
 * exactly as it exists in MongoDB.
 *
 * Mongo `_id` values are kept as PostgreSQL `id` values (24-char hex), so
 * product/user/order references in the frontend stay valid without remapping.
 * Password hashes are copied verbatim, so existing logins keep working.
 */
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import { connectDB, closeDB, withTransaction } from '../config/db.js'

dotenv.config()

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce'
const REPLACE = process.argv.includes('--replace')

const ORDER_STATUSES = new Set([
  'ordered',
  'confirmed',
  'dispatched',
  'arrived_at_city',
  'assigned_to_rider',
  'delivered',
])

const toDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const insertRow = async (q, table, data, jsonbColumns = []) => {
  const entries = Object.entries(data).filter(([, value]) => value !== undefined)
  const columns = entries.map(([key]) => key)
  const params = entries.map(([key, value]) =>
    jsonbColumns.includes(key) ? JSON.stringify(value) : value,
  )
  const placeholders = entries.map(([key], i) =>
    jsonbColumns.includes(key) ? `$${i + 1}::jsonb` : `$${i + 1}`,
  )
  const result = await q(
    `INSERT INTO ${table} (${columns.join(', ')})
     VALUES (${placeholders.join(', ')})
     ON CONFLICT DO NOTHING`,
    params,
  )
  return result.rowCount ?? 0
}

async function run() {
  await connectDB()
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 })
  const mongo = mongoose.connection.db
  console.log(`Reading MongoDB: ${mongoose.connection.host}/${mongo.databaseName}`)

  const [rawUsers, rawCategories, rawProducts, rawCoupons, rawCarts, rawOrders] =
    await Promise.all([
      mongo.collection('users').find({}).toArray(),
      mongo.collection('categories').find({}).toArray(),
      mongo.collection('products').find({}).toArray(),
      mongo.collection('coupons').find({}).toArray(),
      mongo.collection('carts').find({}).toArray(),
      mongo.collection('orders').find({}).toArray(),
    ])

  console.log(
    `Found: ${rawUsers.length} users, ${rawCategories.length} categories, ` +
      `${rawProducts.length} products, ${rawCoupons.length} coupons, ` +
      `${rawCarts.length} carts, ${rawOrders.length} orders`,
  )

  const userIds = new Set(rawUsers.map((u) => String(u._id)))
  const productIds = new Set(rawProducts.map((p) => String(p._id)))

  const users = rawUsers.map((u) => ({
    id: String(u._id),
    name: u.name || 'User',
    email: String(u.email || '').toLowerCase(),
    password: u.password,
    role: ['user', 'admin'].includes(u.role) ? u.role : 'user',
    token_version: Number(u.tokenVersion ?? 0),
    reset_password_token: u.resetPasswordToken ?? null,
    reset_password_expires: toDate(u.resetPasswordExpires),
    tenant_id: u.tenantId ?? null,
    created_at: toDate(u.createdAt) || new Date(),
    updated_at: toDate(u.updatedAt) || new Date(),
  }))

  const categories = rawCategories.map((c) => ({
    id: String(c._id),
    name: c.name,
    slug: c.slug,
    image: c.image,
    created_at: toDate(c.createdAt) || new Date(),
    updated_at: toDate(c.updatedAt) || new Date(),
  }))

  const products = rawProducts.map((p) => ({
    id: String(p._id),
    name: p.name,
    price: Number(p.price ?? 0),
    description: p.description || '',
    category: String(p.category || '').toLowerCase(),
    stock: Number(p.stock ?? 0),
    original_price: p.originalPrice == null ? null : Number(p.originalPrice),
    image: p.image || '',
    images: Array.isArray(p.images) ? p.images : [],
    rating: Number(p.rating ?? 0),
    num_reviews: Number(p.numReviews ?? 0),
    tags: Array.isArray(p.tags) ? p.tags : [],
    created_at: toDate(p.createdAt) || new Date(),
    updated_at: toDate(p.updatedAt) || new Date(),
  }))
  const productById = new Map(products.map((p) => [p.id, p]))

  const coupons = rawCoupons.map((c) => ({
    id: String(c._id),
    code: String(c.code || '').toUpperCase(),
    discount_type: c.discountType === 'flat' ? 'flat' : 'percentage',
    discount_amount: Number(c.discountAmount ?? 0),
    min_order_value: Number(c.minOrderValue ?? 0),
    max_uses: c.maxUses ? Number(c.maxUses) : null,
    used_count: Number(c.usedCount ?? 0),
    expires_at: toDate(c.expiresAt),
    is_active: c.isActive !== false,
    created_at: toDate(c.createdAt) || new Date(),
    updated_at: toDate(c.updatedAt) || new Date(),
  }))

  const carts = []
  const cartItems = []
  for (const c of rawCarts) {
    const userId = c.user == null ? null : String(c.user)
    if (!userId || !userIds.has(userId)) continue
    const cartId = String(c._id)
    carts.push({
      id: cartId,
      user_id: userId,
      created_at: toDate(c.createdAt) || new Date(),
      updated_at: toDate(c.updatedAt) || new Date(),
    })
    const seen = new Set()
    for (const item of c.items || []) {
      const productId = item.product == null ? null : String(item.product)
      if (!productId || !productIds.has(productId) || seen.has(productId)) continue
      seen.add(productId)
      const quantity = Math.max(1, Math.round(Number(item.quantity ?? 1)))
      const price =
        item.price != null ? Number(item.price) : Number(productById.get(productId).price)
      cartItems.push({
        cart_id: cartId,
        product_id: productId,
        quantity,
        price,
      })
    }
  }

  const orders = rawOrders.map((o) => {
    const rawUserId = o.user == null ? null : String(o.user)
    const userId = rawUserId && userIds.has(rawUserId) ? rawUserId : null
    const status = ORDER_STATUSES.has(o.status) ? o.status : 'ordered'
    return {
      id: String(o._id),
      user_id: userId,
      guest_email: o.guestEmail ?? null,
      items: Array.isArray(o.items)
        ? o.items.map((item) => ({
            product: item.product == null ? null : String(item.product),
            name: item.name,
            price: Number(item.price ?? 0),
            quantity: Number(item.quantity ?? 1),
            image: item.image,
          }))
        : [],
      shipping_address: o.shippingAddress || {},
      payment_method: o.paymentMethod || 'stripe',
      items_price: Number(o.itemsPrice ?? 0),
      shipping_price: Number(o.shippingPrice ?? 0),
      discount: Number(o.discount ?? 0),
      coupon_code: o.couponCode ?? null,
      total_price: Number(o.totalPrice ?? 0),
      is_paid: Boolean(o.isPaid),
      paid_at: toDate(o.paidAt),
      is_delivered: Boolean(o.isDelivered),
      delivered_at: toDate(o.deliveredAt),
      status,
      status_history: Array.isArray(o.statusHistory)
        ? o.statusHistory.map((entry) => ({
            status: entry.status || 'ordered',
            note: entry.note ?? '',
            timestamp: toDate(entry.timestamp) || new Date(),
          }))
        : [],
      created_at: toDate(o.createdAt) || new Date(),
      updated_at: toDate(o.updatedAt) || new Date(),
    }
  })

  const counts = {
    users: 0,
    categories: 0,
    products: 0,
    coupons: 0,
    carts: 0,
    cart_items: 0,
    orders: 0,
  }

  await withTransaction(async ({ query: q }) => {
    if (REPLACE) {
      await q(
        'TRUNCATE orders, cart_items, carts, coupons, products, categories, users CASCADE',
      )
    }

    for (const row of users) counts.users += await insertRow(q, 'users', row)
    for (const row of categories) counts.categories += await insertRow(q, 'categories', row)
    for (const row of products) {
      counts.products += await insertRow(q, 'products', row, ['images', 'tags'])
    }
    for (const row of coupons) counts.coupons += await insertRow(q, 'coupons', row)
    for (const row of carts) counts.carts += await insertRow(q, 'carts', row)
    for (const row of cartItems) counts.cart_items += await insertRow(q, 'cart_items', row)
    for (const row of orders) {
      counts.orders += await insertRow(q, 'orders', row, [
        'items',
        'shipping_address',
        'status_history',
      ])
    }
  })

  console.log('Imported rows:', counts)
  if (!REPLACE) {
    console.log('Existing rows were left untouched. Use --replace for an exact snapshot.')
  }

  await mongoose.disconnect()
  await closeDB()
  console.log('MongoDB -> PostgreSQL import complete.')
}

run().catch(async (err) => {
  console.error('Import failed:', err.message)
  await mongoose.disconnect().catch(() => {})
  await closeDB().catch(() => {})
  process.exit(1)
})
