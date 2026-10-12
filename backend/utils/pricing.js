/**
 * Pricing and order calculation engine.
 *
 * ── Why this module exists ────────────────────────────────────────────────
 * `POST /api/orders/guest` accepted `itemsPrice`, `shippingPrice`, `totalPrice`
 * and `discount` from the request body and wrote them straight to the database.
 * There was no authentication on that route. A Rs 15,000 necklace could be
 * recorded as a Rs 1 order by editing the request — demonstrated, not
 * theorised; see `scripts/prove-price-tampering.mjs`.
 *
 * The cause was not one bad line. It was that pricing had no owner. Shipping
 * lived in the frontend (`totalPrice >= 50 ? 0 : 9.99` — a threshold that reads
 * like dollars, in a store that charges rupees). Coupon arithmetic was inlined in
 * a controller. Order totals were whatever the browser said.
 *
 * So: one module owns every number that a shopper pays. The client sends *what
 * they want* — product ids and quantities. This module decides what it costs.
 *
 * All amounts are numbers in rupees, rounded to 2 decimal places at every
 * boundary so repeated arithmetic cannot accumulate float drift.
 */

/** Rounds to paise. Used at every boundary so totals are exact. */
export const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100

/**
 * Free-shipping threshold, in rupees.
 *
 * Previously `50`, applied in the frontend. A Rs 50 threshold means free
 * shipping on almost everything, so the rule was effectively "always free" —
 * while looking like a configured value.
 */
export const FREE_SHIPPING_THRESHOLD = money(Number(process.env.FREE_SHIPPING_THRESHOLD ?? 2000))

export const SHIPPING_FEE = money(Number(process.env.SHIPPING_FEE ?? 150))

/* ─── Line items ──────────────────────────────────────────────────────────── */

/**
 * Build priced line items from product rows.
 *
 * The name and image are captured here, deliberately, because an order is an
 * immutable financial record — editing a product later must not rewrite what
 * the customer was charged.
 *
 * @param {Array<{product: object, quantity: number}>} selections
 * @returns {{ok: true, items: object[], itemsPrice: number} | {ok: false, error: string, status: number}}
 */
export const buildLineItems = (selections) => {
  /* Aggregate first, validate second. Validating as we went meant a duplicate
     line's stock was checked on the first occurrence only — so splitting
     "10 of X" into two lines of 6 bypassed the check entirely. */
  const wanted = new Map()

  for (const selection of selections) {
    const product = selection.product
    const quantity = Number(selection.quantity)

    /* Rejected, not floored. Flooring 2.5 to 2 would quietly change what the
       shopper ordered. */
    if (!Number.isInteger(quantity) || quantity < 1) {
      return {
        ok: false,
        error: `Quantity for "${product?.name ?? 'item'}" must be a whole number of at least 1`,
        status: 400,
      }
    }

    const key = String(product._id ?? product.id)
    wanted.set(key, { product, quantity: (wanted.get(key)?.quantity ?? 0) + quantity })
  }

  if (!wanted.size) return { ok: false, error: 'An order needs at least one item', status: 400 }

  const items = []

  for (const [key, { product, quantity }] of wanted) {
    const available = product.stock ?? 0

    if (available < quantity) {
      return {
        ok: false,
        error:
          available === 0
            ? `"${product.name}" is out of stock`
            : `Only ${available} of "${product.name}" remain`,
        status: 400,
      }
    }

    items.push({
      product: key,
      name: product.name,
      price: money(product.price),
      quantity,
      image: product.image,
    })
  }

  const itemsPrice = money(items.reduce((sum, i) => sum + i.price * i.quantity, 0))
  return { ok: true, items, itemsPrice }
}

/* ─── Coupons ─────────────────────────────────────────────────────────────── */

/**
 * Apply a coupon to a subtotal.
 *
 * `coupon` is a Coupon document or plain object. Every rule the database
 * declares is checked here, so a caller cannot skip one by not asking.
 *
 * Percentage discounts are clamped to the subtotal — a 100% coupon on a
 * Rs 500 order yields Rs 0, never a negative order.
 *
 * @returns {{valid: boolean, discount: number, coupon: object|null, message: string}}
 */
export const applyCoupon = (coupon, subtotal) => {
  const subtotalMoney = money(subtotal)

  if (!coupon) return { valid: false, discount: 0, coupon: null, message: 'Invalid or expired coupon code' }
  if (coupon.isActive === false) return { valid: false, discount: 0, coupon: null, message: 'This coupon is no longer active' }

  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discount: 0, coupon: null, message: 'This coupon has expired' }
  }

  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, discount: 0, coupon: null, message: 'This coupon has reached its usage limit' }
  }

  if (subtotalMoney < money(coupon.minOrderValue ?? 0)) {
    return {
      valid: false,
      discount: 0,
      coupon: null,
      message: `Minimum order value of Rs ${money(coupon.minOrderValue ?? 0)} required for this coupon`,
    }
  }

  let discount
  if (coupon.discountType === 'percentage') {
    discount = money((subtotalMoney * coupon.discountAmount) / 100)
    if (discount > subtotalMoney) discount = subtotalMoney
  } else {
    discount = money(Math.min(coupon.discountAmount, subtotalMoney))
  }

  return {
    valid: true,
    discount,
    coupon: {
      code: coupon.code,
      discountType: coupon.discountType,
      discountAmount: coupon.discountAmount,
    },
    message: `Coupon applied! You saved Rs ${discount}`,
  }
}

/* ─── Shipping ────────────────────────────────────────────────────────────── */

/** Free above the threshold; never negative. */
export const shippingFor = (subtotal) =>
  money(subtotal <= 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE)

/* ─── The order total ─────────────────────────────────────────────────────── */

/**
 * Compute the complete, authoritative order total.
 *
 * This is the only place an order's money is decided. Given what the shopper
 * asked for and the products that exist, it returns the amount payable.
 *
 * @param {object} input
 * @param {Array<{product: object, quantity: number}>} input.selections product rows + quantities
 * @param {object|null} [input.coupon] Coupon document, if a code was supplied
 * @returns {{ok: true, order: object} | {ok: false, error: string, status: number}}
 */
export const calculateOrder = ({ selections, coupon = null }) => {
  if (!Array.isArray(selections) || !selections.length) {
    return { ok: false, error: 'An order needs at least one item', status: 400 }
  }

  const built = buildLineItems(selections)
  if (!built.ok) return built

  const itemsPrice = built.itemsPrice
  const couponResult = applyCoupon(coupon, itemsPrice)
  const discount = couponResult.valid ? couponResult.discount : 0

  /* Discount applies before shipping is assessed, so a coupon that drops the
     subtotal below the free-shipping threshold does not also grant free
     shipping on the pre-discount value. */
  const discountedSubtotal = money(Math.max(0, itemsPrice - discount))
  const shippingPrice = shippingFor(discountedSubtotal)
  const totalPrice = money(discountedSubtotal + shippingPrice)

  return {
    ok: true,
    order: {
      items: built.items,
      itemsPrice,
      shippingPrice,
      discount,
      totalPrice,
      coupon: couponResult.valid ? couponResult.coupon : null,
      couponMessage: couponResult.valid ? null : coupon ? couponResult.message : null,
    },
  }
}

/** Thresholds as they stand, for the cart and for the UI. */
export const policy = () => ({
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  shippingFee: SHIPPING_FEE,
  currency: 'Rs',
})