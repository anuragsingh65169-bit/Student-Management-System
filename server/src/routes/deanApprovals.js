import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { deanApprovalRequests } from '../../data/mockData.js'
import { DEPARTMENT_CODES, getDepartmentName } from '../../../shared/departmentCatalog.mjs'
import { requireRoles } from '../middleware/authentication.js'

const router = Router()
const requestType = 'Department policy exception'
const decisions = new Set(['Approved', 'Rejected'])

function sendError(response, status, message, fields) {
  return response.status(status).json({ error: { message, ...(fields ? { fields } : {}) } })
}

router.get('/dean-approvals', requireRoles('dean', 'admin'), (request, response) => {
  const records = request.auth.role === 'dean'
    ? deanApprovalRequests
    : deanApprovalRequests.filter((item) => item.submittedBy.userId === request.auth.userId)
  return response.json({ data: records })
})

router.post('/dean-approvals', requireRoles('admin'), (request, response) => {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = {}
  if (body.type !== requestType) fields.type = `Request type must be ${requestType}.`
  if (!DEPARTMENT_CODES.includes(body.department)) fields.department = 'Choose a valid department code.'
  if (typeof body.subject !== 'string' || !body.subject.trim() || body.subject.trim().length > 120) fields.subject = 'Enter a subject up to 120 characters.'
  if (typeof body.details !== 'string' || !body.details.trim() || body.details.trim().length > 2000) fields.details = 'Enter request details up to 2,000 characters.'
  const allowed = new Set(['type', 'department', 'subject', 'details'])
  if (Object.keys(body).some((key) => !allowed.has(key))) fields.request = 'Only request type, department, subject, and details may be submitted.'
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the request fields.', fields)

  const submittedAt = new Date().toISOString()
  const record = {
    id: `APR-${randomUUID()}`,
    type: requestType,
    department: body.department,
    departmentName: getDepartmentName(body.department),
    subject: body.subject.trim(),
    details: body.details.trim(),
    status: 'Pending',
    submittedBy: { userId: request.auth.userId, displayName: request.auth.displayName, role: request.auth.role },
    submittedAt,
    reviewedBy: null,
    reviewedAt: null,
    reviewRemark: '',
    history: [{ action: 'Submitted', actor: request.auth.displayName, role: 'admin', at: submittedAt, remark: '' }],
  }
  deanApprovalRequests.push(record)
  return response.status(201).json({ data: record })
})

router.patch('/dean-approvals/:id/review', requireRoles('dean'), (request, response) => {
  const record = deanApprovalRequests.find((item) => item.id === request.params.id)
  if (!record) return sendError(response, 404, 'Approval request not found.')
  if (record.status !== 'Pending') return sendError(response, 409, 'This request has already been reviewed.')
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const remark = typeof body.remark === 'string' ? body.remark.trim() : ''
  if (!decisions.has(body.status) || Object.keys(body).some((key) => !['status', 'remark'].includes(key))) {
    return sendError(response, 400, 'Choose Approved or Rejected and provide an optional remark.')
  }
  if (remark.length > 1000) return sendError(response, 400, 'Review remark must be 1,000 characters or fewer.')
  const reviewedAt = new Date().toISOString()
  Object.assign(record, {
    status: body.status,
    reviewedBy: { userId: request.auth.userId, displayName: request.auth.displayName, role: 'dean' },
    reviewedAt,
    reviewRemark: remark,
    history: [...record.history, { action: body.status, actor: request.auth.displayName, role: 'dean', at: reviewedAt, remark }],
  })
  return response.json({ data: record })
})

export default router
