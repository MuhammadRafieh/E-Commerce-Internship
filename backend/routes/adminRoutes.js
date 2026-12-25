import { Router } from 'express'
import {
  getSalesAnalytics,
  listUsers,
  createAdmin,
  updateUserRole,
  listAdminApprovals,
  approveAdminRequest,
  rejectAdminRequest,
} from '../controllers/adminController.js'
import { protect, adminOnly } from '../middleware/auth.js'

const router = Router()

router.use(protect, adminOnly)
router.get('/sales-analytics', getSalesAnalytics)
router.get('/users', listUsers)
router.post('/admins', createAdmin)
router.patch('/users/:id/role', updateUserRole)
router.get('/approvals', listAdminApprovals)
router.post('/approvals/:id/approve', approveAdminRequest)
router.post('/approvals/:id/reject', rejectAdminRequest)

export default router
