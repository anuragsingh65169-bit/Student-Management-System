import { Router } from 'express'
import { auditLogs } from '../../data/mockData.js'
import { requireRoles } from '../middleware/authentication.js'
import { requirePermission } from '../auth/permissions.js'

const router = Router()
router.get('/audit-logs', requireRoles('dean', 'hod', 'admin'), requirePermission('VIEW'), (req, res) => {
  let visible = auditLogs
  if (req.auth.role === 'hod' || (req.auth.role === 'admin' && req.auth.department)) {
    visible = visible.filter((entry) => entry.department === req.auth.department || entry.updatedValue?.department === req.auth.department)
  }
  const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 100))
  return res.json({ data: visible.slice(0, limit) })
})
export default router
