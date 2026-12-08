import { Router } from 'express'
import { attendance } from '../../data/mockData.js'
import { filterByQuery, generateId, isValidDate, normalizeText, sendError, validateStudentReference } from '../utils/api.js'
import { requireRoles } from '../middleware/authentication.js'
import { filterRecordsForRole, requireScopedQuery, requireStudentScope } from '../middleware/recordAccess.js'

const router = Router()
const statuses = ['Present', 'Absent', 'Late']
const idCounter = { value: 10 }

router.use((request, response, next) => {
  const isAttendanceRoute = /^\/attendance(?:\/|$)/.test(request.path) || /^\/students\/[^/]+\/attendance$/.test(request.path)
  if (!isAttendanceRoute || request.method === 'GET') return next()
  return requireRoles('admin', 'hod', 'dean')(request, response, next)
})

function validateRecord(body = {}) {
  const fields = {}
  for (const field of ['studentId', 'date', 'subject', 'status']) {
    if (typeof body[field] !== 'string') fields[field] = body[field] === undefined ? 'This field is required.' : 'Enter text for this field.'
    else if (!body[field].trim()) fields[field] = 'This field is required.'
  }
  if (typeof body.studentId === 'string' && body.studentId.trim() && validateStudentReference(body.studentId)) fields.studentId = validateStudentReference(body.studentId)
  if (typeof body.date === 'string' && body.date.trim() && !isValidDate(body.date)) fields.date = 'Enter a valid date in YYYY-MM-DD format.'
  if (typeof body.status === 'string' && body.status && !statuses.includes(body.status)) fields.status = 'Status must be Present, Absent, or Late.'
  return fields
}

function recordFields(body) {
  return {
    studentId: normalizeText(body.studentId),
    date: normalizeText(body.date),
    subject: normalizeText(body.subject),
    status: normalizeText(body.status),
  }
}

function findDuplicate(values, exceptId) {
  return attendance.find((record) => record.id !== exceptId
    && record.studentId === values.studentId
    && record.date === values.date
    && record.subject.toLowerCase() === values.subject.toLowerCase())
}

function listForStudent(studentId, request, response) {
  const referenceError = validateStudentReference(studentId)
  if (referenceError) return sendError(response, 404, 'Student not found.')
  if (!requireStudentScope(request, response, studentId)) return
  return response.json({ data: attendance.filter((record) => record.studentId === studentId) })
}

router.get('/students/:studentId/attendance', (request, response) => listForStudent(request.params.studentId, request, response))

router.get('/attendance', (request, response) => {
  const { studentId, subject, date, status } = request.query
  if (!requireScopedQuery(request, response)) return
  if (studentId && validateStudentReference(String(studentId))) return sendError(response, 404, 'Student not found.')
  if (status && !statuses.includes(status)) return sendError(response, 400, 'Status filter must be Present, Absent, or Late.')
  const records = filterByQuery(attendance, request.query, [['studentId', 'studentId', true], ['subject', 'subject'], ['date', 'date', true], ['status', 'status', true]])
  return response.json({ data: filterRecordsForRole(records, request.auth) })
})

router.get('/attendance/:id', (request, response) => {
  const record = attendance.find((entry) => entry.id === request.params.id)
  if (!record) return sendError(response, 404, 'Attendance record not found.')
  if (!requireStudentScope(request, response, record.studentId)) return
  return response.json({ data: record })
})

router.post('/attendance', (request, response) => {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateRecord(body)
  const values = recordFields(body)
  if (!requireStudentScope(request, response, values.studentId)) return
  if (!fields.studentId && validateStudentReference(values.studentId)) fields.studentId = 'Student ID does not reference an existing student.'
  if (!Object.keys(fields).length && findDuplicate(values)) return sendError(response, 409, 'An attendance record already exists for this student, subject, and date.')
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the attendance fields.', fields)
  const record = { id: generateId('ATT2026', attendance, idCounter), ...values }
  attendance.push(record)
  return response.status(201).json({ data: record })
})

router.put('/attendance/:id', (request, response) => {
  const index = attendance.findIndex((entry) => entry.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Attendance record not found.')
  if (!requireStudentScope(request, response, attendance[index].studentId)) return
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateRecord(body)
  const values = recordFields(body)
  if (!requireStudentScope(request, response, values.studentId)) return
  if (!Object.keys(fields).length && findDuplicate(values, request.params.id)) return sendError(response, 409, 'An attendance record already exists for this student, subject, and date.')
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the attendance fields.', fields)
  attendance[index] = { ...attendance[index], ...values }
  return response.json({ data: attendance[index] })
})

router.delete('/attendance/:id', (request, response) => {
  const index = attendance.findIndex((entry) => entry.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Attendance record not found.')
  if (!requireStudentScope(request, response, attendance[index].studentId)) return
  const [record] = attendance.splice(index, 1)
  return response.json({ data: { id: record.id } })
})

export default router
