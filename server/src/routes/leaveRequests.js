import { Router } from 'express'
import { leaveRequests } from '../../data/mockData.js'
import { filterByQuery, generateId, isValidDate, normalizeText, sendError, validateStudentReference } from '../utils/api.js'
import { requireRoles } from '../middleware/authentication.js'
import { filterRecordsForRole, requireScopedQuery, requireStudentScope } from '../middleware/recordAccess.js'

const router = Router()
const idCounter = { value: 5 }
const requestStatuses = ['Pending', 'Approved', 'Rejected']
const reviewStatuses = ['Approved', 'Rejected']
const allowedFields = {
  create: ['studentId', 'startDate', 'endDate', 'reason'],
  update: ['studentId', 'startDate', 'endDate', 'reason'],
  review: ['status', 'reviewComment'],
}

router.use((request, response, next) => {
  const isLeaveRoute = /^\/leave-requests(?:\/|$)/.test(request.path) || /^\/students\/[^/]+\/leave-requests$/.test(request.path)
  if (!isLeaveRoute) return next()
  if (request.method === 'GET') return next()
  if (['admin', 'dean'].includes(request.auth.role)) return next()
  if (request.auth.role === 'student' && request.method === 'POST' && request.path === '/leave-requests') return next()
  return requireRoles('admin', 'dean')(request, response, next)
})
router.use((request, response, next) => {
  const isLeaveRoute = /^\/leave-requests(?:\/|$)/.test(request.path) || /^\/students\/[^/]+\/leave-requests$/.test(request.path)
  if (isLeaveRoute && request.method === 'GET' && request.auth.role === 'hod') {
    return response.status(403).json({ error: { message: 'HOD accounts do not have leave request access.' } })
  }
  return next()
})

function rejectUnknownFields(body, allowed, fields) {
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key))
  if (unknown.length) fields.request = `Unsupported field${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.`
}

function validateDatesAndReason(body = {}) {
  const fields = {}
  for (const field of ['startDate', 'endDate', 'reason']) {
    if (typeof body[field] !== 'string') fields[field] = body[field] === undefined ? 'This field is required.' : 'Enter text for this field.'
    else if (!body[field].trim()) fields[field] = 'This field is required.'
  }
  if (typeof body.startDate === 'string' && body.startDate.trim() && !isValidDate(body.startDate)) fields.startDate = 'Enter a valid date in YYYY-MM-DD format.'
  if (typeof body.endDate === 'string' && body.endDate.trim() && !isValidDate(body.endDate)) fields.endDate = 'Enter a valid date in YYYY-MM-DD format.'
  if (isValidDate(body.startDate) && isValidDate(body.endDate) && body.endDate < body.startDate) {
    fields.endDate = 'End date must be on or after the start date.'
  }
  if (typeof body.reason === 'string' && body.reason.trim().length > 1000) fields.reason = 'Reason must be 1,000 characters or fewer.'
  return fields
}

function listForStudent(studentId, request, response) {
  if (validateStudentReference(studentId)) return sendError(response, 404, 'Student not found.')
  if (!requireStudentScope(request, response, studentId)) return
  return response.json({ data: leaveRequests.filter((record) => record.studentId === studentId) })
}

router.get('/students/:studentId/leave-requests', (request, response) => listForStudent(request.params.studentId, request, response))

router.get('/leave-requests', (request, response) => {
  const { studentId, status } = request.query
  if (!requireScopedQuery(request, response)) return
  if (studentId && validateStudentReference(String(studentId))) return sendError(response, 404, 'Student not found.')
  if (status && !requestStatuses.includes(status)) return sendError(response, 400, 'Status filter must be Pending, Approved, or Rejected.')
  return response.json({ data: filterRecordsForRole(filterByQuery(leaveRequests, request.query, [['studentId', 'studentId', true], ['status', 'status', true]]), request.auth) })
})

router.get('/leave-requests/:id', (request, response) => {
  const record = leaveRequests.find((entry) => entry.id === request.params.id)
  if (!record) return sendError(response, 404, 'Leave request not found.')
  if (!requireStudentScope(request, response, record.studentId)) return
  return response.json({ data: record })
})

router.post('/leave-requests', (request, response) => {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  if (request.auth.role === 'student' && body.studentId && body.studentId !== request.auth.studentId) {
    return response.status(403).json({ error: { message: 'Students may submit leave requests only for their own account.' } })
  }
  if (request.auth.role === 'student') body.studentId = request.auth.studentId
  if (['admin', 'dean'].includes(request.auth.role) && !requireStudentScope(request, response, body.studentId)) return
  const fields = validateDatesAndReason(body)
  rejectUnknownFields(body, allowedFields.create, fields)
  if (typeof body.studentId !== 'string' || !body.studentId.trim()) fields.studentId = 'This field is required.'
  else if (validateStudentReference(body.studentId)) fields.studentId = 'Student ID does not reference an existing student.'
  if (body.status !== undefined) fields.status = 'Status is assigned by the server; new requests start as Pending.'
  if (body.reviewComment !== undefined) fields.reviewComment = 'Review comments can only be added during staff review.'
  if (body.reviewedAt !== undefined || body.submittedAt !== undefined || body.id !== undefined) fields.metadata = 'Request IDs and timestamps are assigned by the server.'
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the leave request fields.', fields)

  const record = {
    id: generateId('LEV2026', leaveRequests, idCounter),
    studentId: body.studentId.trim(),
    startDate: normalizeText(body.startDate),
    endDate: normalizeText(body.endDate),
    reason: normalizeText(body.reason),
    status: 'Pending',
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
    reviewComment: '',
  }
  leaveRequests.push(record)
  return response.status(201).json({ data: record })
})

router.put('/leave-requests/:id', (request, response) => {
  const index = leaveRequests.findIndex((entry) => entry.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Leave request not found.')
  if (!requireStudentScope(request, response, leaveRequests[index].studentId)) return
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = {}
  rejectUnknownFields(body, allowedFields.update, fields)
  if (body.status !== undefined) return sendError(response, 400, 'Use the review endpoint to change leave request status.', { status: 'Status cannot be changed through this endpoint.' })
  if (body.studentId !== undefined && body.studentId !== leaveRequests[index].studentId) {
    return sendError(response, 400, 'A leave request cannot be reassigned to another student.', { studentId: 'Student ID cannot be changed.' })
  }
  Object.assign(fields, validateDatesAndReason(body))
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the leave request fields.', fields)

  leaveRequests[index] = {
    ...leaveRequests[index],
    startDate: normalizeText(body.startDate),
    endDate: normalizeText(body.endDate),
    reason: normalizeText(body.reason),
  }
  return response.json({ data: leaveRequests[index] })
})

router.patch('/leave-requests/:id/review', (request, response) => {
  const index = leaveRequests.findIndex((entry) => entry.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Leave request not found.')
  if (!requireStudentScope(request, response, leaveRequests[index].studentId)) return
  if (leaveRequests[index].status !== 'Pending') return sendError(response, 409, 'This leave request has already been reviewed.')
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = {}
  rejectUnknownFields(body, allowedFields.review, fields)
  if (!reviewStatuses.includes(body.status)) fields.status = 'Review status must be Approved or Rejected.'
  if (body.reviewComment !== undefined && typeof body.reviewComment !== 'string') fields.reviewComment = 'Review comment must be text.'
  else if (typeof body.reviewComment === 'string' && body.reviewComment.trim().length > 500) fields.reviewComment = 'Review comment must be 500 characters or fewer.'
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the review fields.', fields)

  leaveRequests[index] = {
    ...leaveRequests[index],
    status: body.status,
    reviewedAt: new Date().toISOString(),
    reviewComment: normalizeText(body.reviewComment),
  }
  return response.json({ data: leaveRequests[index] })
})

router.delete('/leave-requests/:id', (request, response) => {
  const index = leaveRequests.findIndex((entry) => entry.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Leave request not found.')
  if (!requireStudentScope(request, response, leaveRequests[index].studentId)) return
  const [record] = leaveRequests.splice(index, 1)
  return response.json({ data: { id: record.id } })
})

export default router
