import { Router } from 'express'
import {
  register,
  login,
  logout,
  getProfile,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js'
import { protect } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimiter.js'
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  updatePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../schemas/index.js'

const router = Router()

/* Every body is declared in schemas/index.js. `updateProfileSchema` is
   `.strict()`, so a payload carrying `role` is rejected rather than ignored —
   the client cannot attempt self-promotion, even to a handler that would
   currently ignore it. */
router.post('/register', authLimiter, validate(registerSchema), register)
router.post('/login', authLimiter, validate(loginSchema), login)
router.post('/logout', logout)
router.get('/profile', protect, getProfile)
router.put('/profile', protect, validate(updateProfileSchema), updateProfile)
router.put('/password', protect, validate(updatePasswordSchema), changePassword)

/* Password reset — separate rate-limit budget from login, because exhausting
   the login limiter must not lock a user out of recovering their account. */
router.post('/forgot-password', passwordResetLimiter, validate(forgotPasswordSchema), forgotPassword)
router.post('/reset-password/:token', passwordResetLimiter, validate(resetPasswordSchema), resetPassword)

export default router