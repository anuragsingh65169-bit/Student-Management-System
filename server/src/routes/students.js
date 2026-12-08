import { Router } from 'express'
import { attendance, fees, grades, leaveRequests, students } from '../../data/mockData.js'
import { isValidDate } from '../utils/api.js'
import { DEPARTMENT_CODES } from '../../../shared/departmentCatalog.mjs'
import { requireRoles } from '../middleware/authentication.js'
import { filterRecordsForRole, requireScopedQuery, requireStudentScope } from '../middleware/recordAccess.js'
import { findAccount, findStudentAccount, updateAccount } from '../auth/accounts.js'

const router = Router()
const requiredFields = ['fullName', 'email', 'phoneNumber', 'department', 'program', 'semester', 'enrollmentDate', 'status']
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
let nextStudentNumber = 9

router.use((request, response, next) => request.method === 'GET' || (request.method === 'PATCH' && request.path === '/me/profile') ? next() : requireRoles('admin', 'hod', 'dean')(request, response, next))

function validateStudent(body = {}) {
  const fields = {}

  for (const field of requiredFields) {
    if (field !== 'semester' && typeof body[field] !== 'string') {
      fields[field] = body[field] === undefined || body[field] === null ? 'This field is required.' : 'Enter text for this field.'
    } else if (body[field] === undefined || body[field] === null || String(body[field]).trim() === '') {
      fields[field] = 'This field is required.'
    }
  }

  if (typeof body.email === 'string' && body.email.trim() && !emailPattern.test(body.email.trim())) {
    fields.email = 'Enter a valid email address.'
  }

  if (typeof body.phoneNumber === 'string' && body.phoneNumber.trim()) {
    const phoneNumber = body.phoneNumber.trim()
    const digitCount = (phoneNumber.match(/\d/g) || []).length
    if (!/^[\d+().\s-]{7,20}$/.test(phoneNumber) || digitCount < 7 || digitCount > 15) {
      fields.phoneNumber = 'Enter a valid phone number.'
    }
  }

  if (body.semester !== undefined && body.semester !== '' && (!['number', 'string'].includes(typeof body.semester) || !Number.isInteger(Number(body.semester)) || Number(body.semester) < 1 || Number(body.semester) > 12)) {
    fields.semester = 'Semester must be a whole number from 1 to 12.'
  }

  if (body.enrollmentDate !== undefined && body.enrollmentDate !== null && body.enrollmentDate !== '') {
    const dateText = typeof body.enrollmentDate === 'string' ? body.enrollmentDate : ''
    if (!isValidDate(dateText)) {
      fields.enrollmentDate = 'Enter a valid enrollment date.'
    }
  }

  if (body.status && !['Active', 'Inactive'].includes(body.status)) {
    fields.status = 'Status must be Active or Inactive.'
  }

  if (body.department !== undefined && body.department !== null && String(body.department).trim() && !DEPARTMENT_CODES.includes(String(body.department).trim())) {
    fields.department = `Department must be one of: ${DEPARTMENT_CODES.join(', ')}.`
  }

  return fields
}

function studentFields(body) {
  return {
    fullName: String(body.fullName ?? '').trim(),
    email: String(body.email ?? '').trim(),
    phoneNumber: String(body.phoneNumber ?? '').trim(),
    department: String(body.department ?? '').trim(),
    program: String(body.program ?? '').trim(),
    semester: Number(body.semester),
    enrollmentDate: String(body.enrollmentDate ?? '').trim(),
    status: String(body.status ?? '').trim(),
  }
}

function findEmailConflict(email, excludedStudentId) {
  const normalizedEmail = email.trim().toLowerCase()
  return students.find((student) => student.studentId !== excludedStudentId && student.email.toLowerCase() === normalizedEmail)
}

function createStudentId() {
  let studentId
  do {
    studentId = `STU2026${String(nextStudentNumber++).padStart(3, '0')}`
  } while (students.some((student) => student.studentId === studentId))
  return studentId
}

function sendValidationError(response, fields) {
  return response.status(400).json({ error: { message: 'Please correct the highlighted fields.', fields } })
}

router.get('/', (request, response) => {
  if (!requireScopedQuery(request, response)) return
  const department = typeof request.query.department === 'string' ? request.query.department.trim() : ''
  if (department && !DEPARTMENT_CODES.includes(department)) {
    return response.status(400).json({ error: { message: 'Department filter must be a valid department code.' } })
  }
  const records = department ? students.filter((student) => student.department === department) : students
  return response.json({ data: filterRecordsForRole(records, request.auth) })
})

router.patch('/me/profile', (request, response) => {
  if (request.auth.role !== 'student' || !request.auth.studentId) return response.status(403).json({ error: { message: 'This profile action is available only to student accounts.' } })
  const student = students.find((record) => record.studentId === request.auth.studentId)
  if (!student) return response.status(404).json({ error: { message: 'Student not found.' } })
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const unsupported = Object.keys(body).filter((key) => !['email', 'phoneNumber'].includes(key))
  const fields = {}
  if (unsupported.length) fields.profile = 'Only email and phone number may be updated.'
  if (body.email !== undefined && (typeof body.email !== 'string' || !emailPattern.test(body.email.trim()))) fields.email = 'Enter a valid email address.'
  if (body.email !== undefined && findEmailConflict(body.email, student.studentId)) fields.email = 'This email address is already in use.'
  const studentAccount = findStudentAccount(student.studentId)
  const emailOwner = body.email === undefined ? null : findAccount(body.email)
  if (emailOwner && emailOwner !== studentAccount) fields.email = 'This email address is already linked to another login.'
  if (body.phoneNumber !== undefined) {
    const phone = String(body.phoneNumber).trim()
    const digits = (phone.match(/\d/g) || []).length
    if (!/^[\d+().\s-]{7,20}$/.test(phone) || digits < 7 || digits > 15) fields.phoneNumber = 'Enter a valid phone number.'
  }
  if (Object.keys(fields).length) return sendValidationError(response, fields)
  if (body.email !== undefined) {
    student.email = body.email.trim()
    if (studentAccount) updateAccount(studentAccount, { email: student.email })
  }
  if (body.phoneNumber !== undefined) student.phoneNumber = body.phoneNumber.trim()
  return response.json({ data: student })
})

router.get('/:id', (request, response) => {
  const student = students.find((record) => record.studentId === request.params.id)
  if (!student) return response.status(404).json({ error: { message: 'Student not found.' } })
  if (!requireStudentScope(request, response, student.studentId)) return
  return response.json({ data: student })
})

router.post('/', (request, response) => {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateStudent(body)
  const values = studentFields(body)
  if (request.auth.role === 'hod' && values.department !== request.auth.department) return response.status(403).json({ error: { message: 'HOD accounts can create student records only in their assigned department.' } })
  if (request.auth.role === 'admin' && request.auth.department && values.department !== request.auth.department) return response.status(403).json({ error: { message: 'This Admin account is assigned to a different department.' } })

  if (!fields.email && findEmailConflict(values.email)) {
    return response.status(409).json({ error: { message: 'A student with this email address already exists.', fields: { email: 'This email address is already in use.' } } })
  }
  if (Object.keys(fields).length) return sendValidationError(response, fields)

  const student = { studentId: createStudentId(), ...values }
  students.push(student)
  return response.status(201).json({ data: student })
})

router.put('/:id', (request, response) => {
  const index = students.findIndex((record) => record.studentId === request.params.id)
  if (index === -1) return response.status(404).json({ error: { message: 'Student not found.' } })
  if (!requireStudentScope(request, response, request.params.id)) return

  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const fields = validateStudent(body)
  const values = studentFields(body)
  if ((request.auth.role === 'hod' || (request.auth.role === 'admin' && request.auth.department)) && values.department !== request.auth.department) return response.status(403).json({ error: { message: 'The student must remain in your assigned department.' } })
  if (!fields.email && findEmailConflict(values.email, request.params.id)) {
    return response.status(409).json({ error: { message: 'A student with this email address already exists.', fields: { email: 'This email address is already in use.' } } })
  }
  if (Object.keys(fields).length) return sendValidationError(response, fields)

  students[index] = { ...students[index], ...values }
  return response.json({ data: students[index] })
})

router.delete('/:id', (request, response) => {
  const index = students.findIndex((record) => record.studentId === request.params.id)
  if (index === -1) return response.status(404).json({ error: { message: 'Student not found.' } })
  if (!requireStudentScope(request, response, request.params.id)) return
  const studentId = students[index].studentId
  const hasLinkedRecords = [attendance, grades, fees, leaveRequests].some((records) => records.some((record) => record.studentId === studentId))
  if (hasLinkedRecords) {
    return response.status(409).json({ error: { message: 'This student has linked academic records. Remove those records before deleting the student.' } })
  }
  const [student] = students.splice(index, 1)
  return response.json({ data: { studentId: student.studentId } })
})

export default router
