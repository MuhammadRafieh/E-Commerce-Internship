import { Router } from 'express'
import {
  getProducts,
  getProductById,
  getRecommendations,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js'
import { getProductReviews, upsertProductReview } from '../controllers/reviewController.js'
import { protect, adminOnly } from '../middleware/auth.js'
import {
  cacheProducts,
  cacheProductById,
  invalidateProductCache,
  invalidateAfterWrite,
} from '../middleware/cacheMiddleware.js'

const router = Router()

router.get('/', cacheProducts(), getProducts)
router.get('/:id', cacheProductById(), getProductById)
router.get('/:id/recommendations', getRecommendations)
router.get('/:id/reviews', getProductReviews)
router.post('/:id/reviews', protect, invalidateAfterWrite((req) => invalidateProductCache(req.params.id)), upsertProductReview)
router.post('/', protect, adminOnly, invalidateAfterWrite(() => invalidateProductCache()), createProduct)
router.put('/:id', protect, adminOnly, invalidateAfterWrite((req) => invalidateProductCache(req.params.id)), updateProduct)
router.delete('/:id', protect, adminOnly, invalidateAfterWrite((req) => invalidateProductCache(req.params.id)), deleteProduct)

export default router
