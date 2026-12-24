import { query } from '../config/db.js'
import { newId } from './helpers.js'
import { shapeProduct } from './products.js'

export const findCartByUser = async (userId, { q = null } = {}) => {
  const run = q || query
  const { rows } = await run(
    'SELECT id, user_id, created_at, updated_at FROM carts WHERE user_id = $1',
    [userId],
  )
  const cart = rows[0]
  if (!cart) return null

  const { rows: itemRows } = await run(
    `SELECT ci.quantity, ci.price AS item_price, p.*
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.cart_id = $1
     ORDER BY p.name ASC`,
    [cart.id],
  )

  return {
    _id: cart.id,
    id: cart.id,
    user: cart.user_id,
    items: itemRows.map((row) => ({
      product: shapeProduct(row),
      quantity: row.quantity,
      price: Number(row.item_price),
    })),
    createdAt: cart.created_at,
    updatedAt: cart.updated_at,
  }
}

export const getOrCreateCart = async (userId, { q = null } = {}) => {
  const run = q || query
  const existing = await run('SELECT id FROM carts WHERE user_id = $1', [userId])
  if (existing.rows[0]) return existing.rows[0].id

  await run(
    `INSERT INTO carts (id, user_id) VALUES ($1, $2)
     ON CONFLICT (user_id) DO NOTHING`,
    [newId(), userId],
  )
  const again = await run('SELECT id FROM carts WHERE user_id = $1', [userId])
  return again.rows[0].id
}

export const findCartItem = async (cartId, productId, { q = null } = {}) => {
  const run = q || query
  const { rows } = await run(
    'SELECT product_id, quantity, price FROM cart_items WHERE cart_id = $1 AND product_id = $2',
    [cartId, productId],
  )
  if (!rows[0]) return null
  return {
    productId: rows[0].product_id,
    quantity: rows[0].quantity,
    price: Number(rows[0].price),
  }
}

export const upsertCartItem = async (
  cartId,
  { productId, quantity, price },
  { q = null } = {},
) => {
  const run = q || query
  await run(
    `INSERT INTO cart_items (cart_id, product_id, quantity, price)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (cart_id, product_id)
     DO UPDATE SET quantity = EXCLUDED.quantity, price = EXCLUDED.price`,
    [cartId, productId, quantity, price],
  )
  await run('UPDATE carts SET updated_at = now() WHERE id = $1', [cartId])
}

export const removeCartItem = async (cartId, productId, { q = null } = {}) => {
  const run = q || query
  await run('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [
    cartId,
    productId,
  ])
  await run('UPDATE carts SET updated_at = now() WHERE id = $1', [cartId])
}

export const clearCart = async (userId) => {
  await query('DELETE FROM carts WHERE user_id = $1', [userId])
}
