import { Router } from 'express'
import { chat, health } from '../controllers/aiController.js'
import { buildSmartBundle } from '../controllers/bundleController.js'
import { generalLimiter } from '../middleware/rateLimiter.js'

const router = Router()

router.post('/chat', generalLimiter, chat)
router.post('/bundle', generalLimiter, buildSmartBundle)
router.get('/health', health)

export default router
