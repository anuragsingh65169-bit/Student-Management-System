import { Router } from 'express'
import { grades } from '../../data/mockData.js'
import { filterByQuery, generateId, isValidDate, normalizeText, sendError, validateStudentReference } from '../utils/api.js'
import { requireRoles } from '../middleware/authentication.js'
import { filterRecordsForRole, requireScopedQuery, requireStudentScope } from '../middleware/recordAccess.js'

const router = Router()
const idCounter = { value: 7 }

router.use((request, response, next) => {
  const isGradeRoute = /^\/grades(?:\/|$)/.test(request.path) || /^\/students\/[^/]+\/grades$/.test(request.path)
  if (!isGradeRoute || request.method === 'GET') return next()
  return requireRoles('admin', 'hod', 'dean')(request, response, next)
})

function validateRecord(body = {}) {
  const fields = {}
  for (const field of ['studentId', 'subject', 'assessment', 'assessmentDate']) {
    if (typeof body[field] !== 'string') fields[field] = body[field] === undefined || body[field] === null ? 'This field is required.' : 'Enter text for this field.'
    else if (!body[field].trim()) fields[field] = 'This field is required.'
  }
  if (typeof body.studentId === 'string' && body.studentId.trim() && validateStudentReference(body.studentId)) fields.studentId = 'Student ID does not reference an existing student.'

  const marks = numberValue(body.marksObtained)
  const maximum = numberValue(body.maxMarks)
  if (body.maxMarks === undefined || body.maxMarks === null || body.maxMarks === '') fields.maxMarks = 'This field is required.'
  else if (!Number.isFinite(maximum) || maximum <= 0) {
    fields.maxMarks = 'Maximum marks must be greater than zero.'
  }
  if (body.marksObtained === undefined || body.marksObtained === null || body.marksObtained === '') fields.marksObtained = 'This field is required.'
  else if (!Number.isFinite(marks)) {
    fields.marksObtained = 'Marks obtained must be a valid number.'
  } else if (Number.isFinite(marks) && Number.isFinite(maximum) && (marks < 0 || marks > maximum)) {
    fields.marksObtained = 'Marks obtained must be between zero and maximum marks.'
  }
  if (typeof body.assessmentDate === 'string' && body.assessmentDate.trim() && !isValidDate(body.assessmentDate)) fields.assessmentDate = 'Enter a valid date in YYYY-MM-DD format.'
  return fields
}

function numberValue(value) {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim()) return Number(value)
  return Number.NaN
}

function recordFields(body) {
  return {
    studentId: normalizeText(body.studentId),
    subject: normalizeText(body.subject),
    assessment: normalizeText(body.assessment),
    marksObtained: Number(body.marksObtained),
    maxMarks: Number(body.maxMarks),
    assessmentDate: normalizeText(body.assessmentDate),
  }
}

function listForStudent(studentId, request, response) {
  if (validateStudentReference(studentId)) return sendError(response, 404, 'Student not found.')
  if (!requireStudentScope(request, response, studentId)) return
  return response.json({ data: grades.filter((record) => record.studentId === studentId) })
}

router.get('/students/:studentId/grades', (request, response) => listForStudent(request.params.studentId, request, response))

router.get('/grades', (request, response) => {
  const { studentId } = request.query
  if (!requireScopedQuery(request, response)) return
  if (studentId && validateStudentReference(String(studentId))) return sendError(response, 404, 'Student not found.')
  const records = filterByQuery(grades, request.query, [['studentId', 'studentId', true], ['subject', 'subject'], ['assessment', 'assessment']])
  return response.json({ data: filterRecordsForRole(records, request.auth) })
})

router.get('/grades/:id', (request, response) => {
  const record = grades.find((entry) => entry.id === request.params.id)
  if (!record) return sendError(response, 404, 'Grade record not found.')
  if (!requireStudentScope(request, response, record.studentId)) return
  return response.json({ data: record })
})

router.post('/grades', (request, response) => {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateRecord(body)
  if (!fields.studentId && !requireStudentScope(request, response, body.studentId)) return
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the grade fields.', fields)
  const record = { id: generateId('GRD2026', grades, idCounter), ...recordFields(body) }
  grades.push(record)
  return response.status(201).json({ data: record })
})

router.put('/grades/:id', (request, response) => {
  const index = grades.findIndex((entry) => entry.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Grade record not found.')
  if (!requireStudentScope(request, response, grades[index].studentId)) return
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateRecord(body)
  if (!fields.studentId && !requireStudentScope(request, response, body.studentId)) return
  if (Object.keys(fields).length) return sendError(response, 400, 'Please correct the grade fields.', fields)
  grades[index] = { ...grades[index], ...recordFields(body) }
  return response.json({ data: grades[index] })
})

router.delete('/grades/:id', (request, response) => {
  const index = grades.findIndex((entry) => entry.id === request.params.id)
  if (index === -1) return sendError(response, 404, 'Grade record not found.')
  if (!requireStudentScope(request, response, grades[index].studentId)) return
  const [record] = grades.splice(index, 1)
  return response.json({ data: { id: record.id } })
})

export default router
