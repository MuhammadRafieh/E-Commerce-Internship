import { Router } from 'express'
import {
  validateCoupon,
  applyCoupon,
  getAllCoupons,
  getCouponById,
  createCoupon,
  updateCoupon,
  toggleCoupon,
  deleteCoupon,
} from '../controllers/couponController.js'
import { protect, adminOnly } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  validateCouponSchema,
  createCouponSchema,
  updateCouponSchema,
} from '../schemas/index.js'

const router = Router()

/* User-facing */
router.post('/validate', protect, validate(validateCouponSchema), validateCoupon)
router.post('/apply', protect, validate(validateCouponSchema), applyCoupon)

/* Admin CRUD */
router.get('/', protect, adminOnly, getAllCoupons)
router.get('/:id', protect, adminOnly, getCouponById)
router.post('/', protect, adminOnly, validate(createCouponSchema), createCoupon)
router.put('/:id', protect, adminOnly, validate(updateCouponSchema), updateCoupon)
router.patch('/:id/toggle', protect, adminOnly, toggleCoupon)
router.delete('/:id', protect, adminOnly, deleteCoupon)

export default router