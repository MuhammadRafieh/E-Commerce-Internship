import { withTransaction } from '../config/db.js'
import {
  findCartByUser,
  getOrCreateCart,
  findCartItem,
  upsertCartItem,
  removeCartItem,
  clearCart as clearCartForUser,
} from '../repositories/carts.js'
import { findProductById } from '../repositories/products.js'

/**
 * Cart operations.
 *
 * The price stored on a cart item must never come from the request body: it is
 * read from the product row every time and the snapshot is derived rather than
 * supplied. The stored copy remains for the order's benefit, since an order
 * *is* an immutable record.
 */
export const getCart = async (req, res) => {
  const cart = await findCartByUser(req.user.id)
  res.json(cart || { items: [] })
}

export const addToCart = async (req, res) => {
  const { productId, quantity } = req.validated

  const result = await withTransaction(async ({ query: q }) => {
    const product = await findProductById(productId, { q, forUpdate: true })
    if (!product) return { error: 'Product not found', status: 404 }
    if ((product.stock ?? 0) <= 0) {
      return { error: `"${product.name}" is out of stock`, status: 400 }
    }

    const cartId = await getOrCreateCart(req.user.id, { q })
    const existing = await findCartItem(cartId, productId, { q })
    const wanted = (existing?.quantity ?? 0) + quantity

    /* Capped at what exists. Adding more than stock is refused rather than
       silently reduced. */
    if (wanted > product.stock) {
      return {
        error: `Only ${product.stock} of "${product.name}" remain`,
        status: 400,
      }
    }

    await upsertCartItem(
      cartId,
      { productId, quantity: wanted, price: product.price },
      { q },
    )

    return { cart: await findCartByUser(req.user.id, { q }) }
  })

  if (result.error) return res.status(result.status).json({ message: result.error })
  res.json(result.cart)
}

export const removeFromCart = async (req, res) => {
  const cart = await findCartByUser(req.user.id)
  if (!cart) return res.status(404).json({ message: 'Cart not found' })

  await removeCartItem(cart._id, req.params.productId)
  const populated = await findCartByUser(req.user.id)
  res.json(populated)
}

export const clearCart = async (req, res) => {
  await clearCartForUser(req.user.id)
  res.json({ items: [] })
}
