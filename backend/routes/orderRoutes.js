import { Router } from 'express'
import {
  createOrder,
  createGuestOrder,
  getMyOrders,
  getOrderById,
  getOrderIntegrity,
  getOrderWarranty,
  verifyWarrantyCode,
  getAllOrders,
  markOrderAsPaid,
  updateOrderStatus,
} from '../controllers/orderController.js'
import { protect, adminOnly } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { checkoutLimiter } from '../middleware/rateLimiter.js'
import { createOrderSchema, createGuestOrderSchema, updateOrderStatusSchema } from '../schemas/index.js'

const router = Router()

/* Guest checkout — public, so it carries its own rate limit. Previously this
   route had neither authentication nor a limiter, and it accepted the order
   total from the request body. */
router.post('/guest', checkoutLimiter, validate(createGuestOrderSchema), createGuestOrder)
router.get('/verify-warranty/:code', verifyWarrantyCode)

router.use(protect)
router.post('/', checkoutLimiter, validate(createOrderSchema), createOrder)
router.get('/mine', getMyOrders)
router.get('/', adminOnly, getAllOrders)
router.get('/:id/integrity', getOrderIntegrity)
router.get('/:id/warranty', getOrderWarranty)
router.get('/:id', getOrderById)
router.put('/:id/pay', adminOnly, markOrderAsPaid)
router.put('/:id', adminOnly, validate(updateOrderStatusSchema), updateOrderStatus)

export default router