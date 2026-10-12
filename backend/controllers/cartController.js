import Cart from '../models/Cart.js'
import Product from '../models/Product.js'

/**
 * Cart operations.
 *
 * The price stored on a cart item used to come from the request body and was
 * never refreshed — so a product whose price changed after being added showed
 * a stale figure, and a client could set its own. That was ERD gap 4.
 *
 * The fix is to stop trusting it: the price is read from the product row every
 * time, and the snapshot is derived rather than supplied. The stored copy
 * remains for the order's benefit, since an order *is* an immutable record.
 */
export const getCart = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id }).populate('items.product')
  res.json(cart || { items: [] })
}

export const addToCart = async (req, res) => {
  const { productId, quantity } = req.validated

  const product = await Product.findById(productId)
  if (!product) return res.status(404).json({ message: 'Product not found' })
  if ((product.stock ?? 0) <= 0) {
    return res.status(400).json({ message: `"${product.name}" is out of stock` })
  }

  let cart = await Cart.findOne({ user: req.user.id })
  if (!cart) cart = await Cart.create({ user: req.user.id, items: [] })

  const existing = cart.items.find((i) => i.product.toString() === String(productId))
  const wanted = (existing?.quantity ?? 0) + quantity

  /* Capped at what exists. Adding more than stock is refused rather than
     silently reduced, so the shopper is not told the cart holds something
     they did not ask for. */
  if (wanted > product.stock) {
    return res.status(400).json({
      message: `Only ${product.stock} of "${product.name}" remain`,
    })
  }

  const price = product.price

  if (existing) {
    existing.quantity = wanted
    /* Refreshed, not accumulated: this is what closes ERD gap 4. */
    existing.price = price
  } else {
    cart.items.push({ product: productId, quantity, price })
  }

  await cart.save()
  const populated = await Cart.findOne({ user: req.user.id }).populate('items.product')
  res.json(populated)
}

export const removeFromCart = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id })
  if (!cart) return res.status(404).json({ message: 'Cart not found' })

  cart.items = cart.items.filter((i) => i.product.toString() !== req.params.productId)
  await cart.save()

  const populated = await Cart.findOne({ user: req.user.id }).populate('items.product')
  res.json(populated)
}

export const clearCart = async (req, res) => {
  await Cart.deleteOne({ user: req.user.id })
  res.json({ items: [] })
}