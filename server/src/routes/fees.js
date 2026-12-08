import { Router } from 'express'
import { fees } from '../../data/mockData.js'
import { filterByQuery, generateId, isValidDate, normalizeText, sendError, validateStudentReference } from '../utils/api.js'
import { requireRoles } from '../middleware/authentication.js'
import { filterRecordsForRole, requireScopedQuery, requireStudentScope } from '../middleware/recordAccess.js'

const router = Router()
const idCounter = { value: 6 }
const statuses = ['Paid', 'Partial', 'Pending']

router.use((request, response, next) => {
  const isFeeRoute = /^\/fees(?:\/|$)/.test(request.path) || /^\/students\/[^/]+\/fees$/.test(request.path)
  if (!isFeeRoute) return next()
  if (request.method !== 'GET') return requireRoles('admin', 'dean')(request, response, next)
  if (request.auth.role === 'hod') return response.status(403).json({ error: { message: 'HOD accounts do not have fee record access.' } })
  return next()
})

function moneyValue(value) {
  const amount = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : Number.NaN
  return Number.isFinite(amount) ? Math.round((amount + Number.EPSILON) * 100) / 100 : amount
}

function hasAtMostTwoDecimals(value) {
  const amount = Number(value)
  return Number.isFinite(amount) && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-7
}

function feeStatus(totalAmount, paidAmount) {
  if (paidAmount >= totalAmount) return 'Paid'
  if (paidAmount > 0) return 'Partial'
  return 'Pending'
}

function withComputedFeeFields(fee) {
  const totalAmount = moneyValue(fee.totalAmount)
  const paidAmount = moneyValue(fee.paidAmount)
  return {
    ...fee,
    totalAmount,
    paidAmount,
    balance: moneyValue(totalAmount - paidAmount),
    status: feeStatus(totalAmount, paidAmount),
  }
}

function validateRecord(body = {}) {
  const fields = {}
  for (const field of ['studentId', 'academicYear', 'dueDate']) {
    if (typeof body[field] !== 'string') fields[field] = body[field] === undefined || body[field] === null ? 'This field is required.' : 'Enter text for this field.'
    else if (!body[field].trim()) fields[field] = 'This field is required.'
  }
  if (typeof body.studentId === 'string' && body.studentId.trim() && validateStudentReference(body.studentId)) fields.studentId = 'Student ID does not reference an existing student.'

  const totalAmount = moneyValue(body.totalAmount)
  const paidAmount = moneyValue(body.paidAmount)
  if (body.totalAmount === undefined || body.totalAmount === null || body.totalAmount === '') fields.totalAmount = 'This field is required.'
  else if (!Number.isFinite(totalAmount) || totalAmount < 0) fields.totalAmount = 'Total amount must be a non-negative number.'
  if (body.paidAmount === undefined || body.paidAmount === null || body.paidAmount === '') fields.paidAmount = 'This field is required.'
  else if (!Number.isFinite(paidAmount) || paidAmount < 0) fields.paidAmount = 'Paid amount must be a non-negative number.'
  if (Number.isFinite(totalAmount) && !hasAtMostTwoDecimals(totalAmount)) fields.totalAmount = 'Total amount may have at most two decimal places.'
  if (Number.isFinite(paidAmount) && !hasAtMostTwoDecimals(paidAmount)) fields.paidAmount = 'Paid amount may have at most two decimal places.'
  const unroundedTotal = totalAmount
  const unroundedPaid = paidAmount
  if (Number.isFinite(unroundedTotal) && Number.isFinite(unroundedPaid) && unroundedPaid > unroundedTotal) fields.paidAmount = 'Paid amount cannot exceed the total amount.'
  if (typeof body.dueDate === 'string' && body.dueDate.trim() && !isValidDate(body.dueDate)) fields.dueDate = 'Enter a valid date in YYYY-MM-DD format.'
  return fields
}

function feeFields(body) {
  const totalAmount = moneyValue(body.totalAmount)
  const paidAmount = moneyValue(body.paidAmount)
  return {
    studentId: normalizeText(body.studentId),
    academicYear: normalizeText(body.academicYear),
    totalAmount,
    paidAmount,
    dueDate: normalizeText(body.dueDate),
    status: feeStatus(totalAmount, paidAmount),
    balance: moneyValue(totalAmount - paidAmount),
  }
}

function listForStudent(studentId, request, response) {
  if (validateStudentReference(studentId)) return sendError(response, 404, 'Student not found.')
  if (!requireStudentScope(request, response, studentId)) return
  return response.json({ data: fees.filter((fee) => fee.studentId === studentId).map(withComputedFeeFields) })
}

router.get('/students/:studentId/fees', (request, response) => listForStudent(request.params.studentId, request, response))

router.get('/fees', (request, response) => {
  const { studentId, status } = request.query
  if (!requireScopedQuery(request, response)) return
  if (studentId && validateStudentReference(String(studentId))) return sendError(response, 404, 'Student not found.')
  if (status && !statuses.includes(status)) return sendError(response, 400, 'Status filter must be Paid, Partial, or Pending.')
  const records = fees.map(withComputedFeeFields)
  return response.json({ data: filterRecordsForRole(filterByQuery(records, request.query, [['studentId', 'studentId', true], ['academicYear', 'academicYear', true], ['status', 'status', true]]), request.auth) })
})

router.get('/fees/:id', (request, response) => {
  const fee = fees.find((record) => record.id === request.params.id)
  if (!fee) return sendError(response, 404, 'Fee record not found.')
  if (!requireStudentScope(request, response, fee.studentId)) return
  return response.json({ data: withComputedFeeFields(fee) })
})

router.post('/fees', (request, response) => {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateRecord(body)
  if (!fields.studentId && !requireStudentScope(request, response, body.studentId)) return
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the fee fields.', fields)
  const record = { id: generateId('FEE2026', fees, idCounter), ...feeFields(body) }
  fees.push(record)
  return response.status(201).json({ data: withComputedFeeFields(record) })
})

router.put('/fees/:id', (request, response) => {
  const index = fees.findIndex((record) => record.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Fee record not found.')
  if (!requireStudentScope(request, response, fees[index].studentId)) return
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateRecord(body)
  if (!fields.studentId && !requireStudentScope(request, response, body.studentId)) return
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the fee fields.', fields)
  fees[index] = { ...fees[index], ...feeFields(body) }
  return response.json({ data: withComputedFeeFields(fees[index]) })
})

router.delete('/fees/:id', (request, response) => {
  const index = fees.findIndex((record) => record.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Fee record not found.')
  if (!requireStudentScope(request, response, fees[index].studentId)) return
  const [record] = fees.splice(index, 1)
  return response.json({ data: { id: record.id } })
})

export default router
