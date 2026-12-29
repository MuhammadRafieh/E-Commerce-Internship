import { Router } from 'express'
import { getCategories, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController.js'
import { protect, adminOnly } from '../middleware/auth.js'
import {
  cacheCategories,
  invalidateCategoryCache,
  invalidateAfterWrite,
} from '../middleware/cacheMiddleware.js'

const router = Router()

const clearCats = invalidateAfterWrite(() => invalidateCategoryCache())

router.get('/', cacheCategories(), getCategories)
router.post('/', protect, adminOnly, clearCats, createCategory)
router.put('/:id', protect, adminOnly, clearCats, updateCategory)
router.delete('/:id', protect, adminOnly, clearCats, deleteCategory)

export default router
