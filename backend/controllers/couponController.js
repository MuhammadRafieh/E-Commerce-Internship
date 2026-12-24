import {
  listCoupons,
  findCouponById,
  findCouponByCode,
  createCoupon as insertCoupon,
  updateCoupon as updateCouponRow,
  deleteCoupon as deleteCouponRow,
  incrementCouponUsageByCode,
} from '../repositories/coupons.js'
import { applyCoupon as evaluateCoupon, money } from '../utils/pricing.js'

/**
 * Coupon rules live in `utils/pricing.js`. This function only fetches the row
 * and delegates — the arithmetic must have a single owner.
 */
async function validateCouponCode(code, orderTotal) {
  if (!code || orderTotal == null) {
    return { valid: false, discount: 0, finalTotal: orderTotal, coupon: null, message: 'Coupon code and order total are required' }
  }

  const coupon = await findCouponByCode(code, { activeOnly: true })
  const result = evaluateCoupon(coupon, orderTotal)

  return {
    ...result,
    finalTotal: money(orderTotal - result.discount),
  }
}

/**
 * POST /api/coupons/validate
 * Body: { code, orderTotal }
 */
export const validateCoupon = async (req, res) => {
  const { code } = req.validated
  const orderTotal = Number(req.body.orderTotal)
  const result = await validateCouponCode(code, orderTotal)

  if (!result.valid) {
    return res.status(400).json({ valid: false, message: result.message })
  }

  res.json({
    valid: true,
    discountType: result.coupon.discountType,
    discountAmount: result.discount,
    finalTotal: result.finalTotal,
    coupon: result.coupon,
  })
}

/**
 * POST /api/coupons/apply
 * Body: { code, orderTotal }
 * Validates + increments usedCount
 */
export const applyCoupon = async (req, res) => {
  const { code } = req.validated
  const orderTotal = Number(req.body.orderTotal)
  const result = await validateCouponCode(code, orderTotal)

  if (!result.valid) {
    return res.status(400).json({ valid: false, message: result.message })
  }

  await incrementCouponUsageByCode(code)

  res.json({
    valid: true,
    discountType: result.coupon.discountType,
    discountAmount: result.discount,
    finalTotal: result.finalTotal,
    coupon: result.coupon,
    message: result.message,
  })
}

/* ================================================================
 *  ADMIN CRUD
 * ================================================================ */

/** GET /api/coupons — list all coupons */
export const getAllCoupons = async (req, res) => {
  const coupons = await listCoupons()
  res.json(coupons)
}

/** GET /api/coupons/:id — get single coupon */
export const getCouponById = async (req, res) => {
  const coupon = await findCouponById(req.params.id)
  if (!coupon) return res.status(404).json({ message: 'Coupon not found' })
  res.json(coupon)
}

/** POST /api/coupons — create a new coupon */
export const createCoupon = async (req, res) => {
  const { code, discountType, discountAmount, minOrderValue, maxUses, expiresAt, isActive } = req.validated

  if (!code || !discountType || discountAmount == null) {
    return res.status(400).json({ message: 'Code, discount type, and discount amount are required' })
  }

  if (!['percentage', 'flat'].includes(discountType)) {
    return res.status(400).json({ message: 'discountType must be "percentage" or "flat"' })
  }

  if (discountAmount < 0) {
    return res.status(400).json({ message: 'Discount amount must be positive' })
  }

  const existing = await findCouponByCode(code)
  if (existing) {
    return res.status(409).json({ message: 'A coupon with this code already exists' })
  }

  const coupon = await insertCoupon({
    code,
    discountType,
    discountAmount,
    minOrderValue: minOrderValue || 0,
    maxUses: maxUses || null,
    expiresAt: expiresAt || null,
    isActive: isActive !== undefined ? isActive : true,
  })

  res.status(201).json(coupon)
}

/** PUT /api/coupons/:id — update a coupon */
export const updateCoupon = async (req, res) => {
  const { code, discountType, discountAmount, minOrderValue, maxUses, expiresAt, isActive } = req.validated

  const coupon = await findCouponById(req.params.id)
  if (!coupon) return res.status(404).json({ message: 'Coupon not found' })

  if (code && code.toUpperCase() !== coupon.code) {
    const existing = await findCouponByCode(code)
    if (existing) return res.status(409).json({ message: 'A coupon with this code already exists' })
  }

  if (discountType && !['percentage', 'flat'].includes(discountType)) {
    return res.status(400).json({ message: 'discountType must be "percentage" or "flat"' })
  }

  const patch = {}
  if (code !== undefined) patch.code = code
  if (discountType !== undefined) patch.discountType = discountType
  if (discountAmount !== undefined) patch.discountAmount = discountAmount
  if (minOrderValue !== undefined) patch.minOrderValue = minOrderValue
  if (maxUses !== undefined) patch.maxUses = maxUses
  if (expiresAt !== undefined) patch.expiresAt = expiresAt
  if (isActive !== undefined) patch.isActive = isActive

  const updated = await updateCouponRow(coupon._id, patch)
  res.json(updated)
}

/** PATCH /api/coupons/:id/toggle — toggle isActive */
export const toggleCoupon = async (req, res) => {
  const coupon = await findCouponById(req.params.id)
  if (!coupon) return res.status(404).json({ message: 'Coupon not found' })

  const updated = await updateCouponRow(coupon._id, { isActive: !coupon.isActive })
  res.json(updated)
}

/** DELETE /api/coupons/:id — delete a coupon */
export const deleteCoupon = async (req, res) => {
  const coupon = await findCouponById(req.params.id)
  if (!coupon) return res.status(404).json({ message: 'Coupon not found' })

  await deleteCouponRow(coupon._id)
  res.json({ message: 'Coupon deleted' })
}
