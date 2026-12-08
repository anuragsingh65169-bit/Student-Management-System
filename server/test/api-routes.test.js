import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { attendance, fees, grades, leaveRequests, students } from '../data/mockData.js'
import attendanceRouter from '../src/routes/attendance.js'
import feesRouter from '../src/routes/fees.js'
import gradesRouter from '../src/routes/grades.js'
import leaveRequestsRouter from '../src/routes/leaveRequests.js'
import studentsRouter from '../src/routes/students.js'
import { DEPARTMENT_CODES } from '../../shared/departmentCatalog.mjs'
import { getAdminDashboardMetrics } from '../../client/src/utils/adminDashboardMetrics.js'

const collections = { attendance, fees, grades, leaveRequests, students }
const seed = Object.fromEntries(Object.entries(collections).map(([key, records]) => [key, structuredClone(records)]))

beforeEach(() => {
  for (const [key, records] of Object.entries(collections)) {
    records.splice(0, records.length, ...structuredClone(seed[key]))
  }
})

function invoke(router, path, method, { params = {}, query = {}, body = {} } = {}) {
  const route = router.stack.find((entry) => entry.route?.path === path && entry.route.methods[method])?.route
  const layer = route?.stack.find((entry) => entry.method === method)
  assert.ok(layer, `Route handler not found: ${method.toUpperCase()} ${path}`)
  const response = {
    code: 200,
    status(code) { this.code = code; return this },
    json(payload) { this.payload = payload; return this },
  }
  layer.handle({ params, query, body, auth: { role: 'admin' } }, response)
  return response
}

const studentPayload = (overrides = {}) => ({
  fullName: 'Maya Iqbal', email: 'maya.iqbal@example.edu', phoneNumber: '+91 98765 43001',
  department: 'IT', program: 'B.Tech Information Technology', semester: 3,
  enrollmentDate: '2025-08-11', status: 'Active', ...overrides,
})

describe('student API route behavior', () => {
  it('creates, lists, updates and deletes an unreferenced student', () => {
    const created = invoke(studentsRouter, '/', 'post', { body: studentPayload() })
    assert.equal(created.code, 201)
    assert.ok(created.payload.data.studentId)
    assert.equal(invoke(studentsRouter, '/', 'get').payload.data.length, seed.students.length + 1)

    const updated = invoke(studentsRouter, '/:id', 'put', {
      params: { id: created.payload.data.studentId }, body: studentPayload({ fullName: 'Maya Iqbal Khan' }),
    })
    assert.equal(updated.code, 200)
    assert.equal(updated.payload.data.fullName, 'Maya Iqbal Khan')
    assert.equal(invoke(studentsRouter, '/:id', 'delete', { params: { id: created.payload.data.studentId } }).code, 200)
  })

  it('rejects duplicate email and deletion that would orphan academic records', () => {
    assert.equal(invoke(studentsRouter, '/', 'post', { body: studentPayload({ email: 'PRIYA.NAIR@example.edu' }) }).code, 409)
    assert.equal(invoke(studentsRouter, '/:id', 'delete', { params: { id: 'STU2026001' } }).code, 409)
    assert.equal(invoke(studentsRouter, '/:id', 'get', { params: { id: 'STU-UNKNOWN' } }).code, 404)
    assert.equal(invoke(studentsRouter, '/', 'post', { body: studentPayload({ fullName: { invalid: true } }) }).code, 400)
  })

  it('validates canonical department codes and filters by department', () => {
    assert.equal(invoke(studentsRouter, '/', 'post', { body: studentPayload({ department: 'Information Technology' }) }).code, 400)
    assert.deepEqual(invoke(studentsRouter, '/', 'get', { query: { department: 'CSE' } }).payload.data.map((student) => student.studentId), ['STU2026001', 'STU2026002', 'STU2026008'])
    assert.equal(invoke(studentsRouter, '/', 'get', { query: { department: 'UNKNOWN' } }).code, 400)
    assert.equal(invoke(studentsRouter, '/', 'get', { query: { department: 'EE' } }).payload.data[0].studentId, 'STU2026007')
  })
})

describe('attendance API route behavior', () => {
  it('creates valid attendance and rejects unknown students, invalid statuses and duplicates', () => {
    const payload = { studentId: 'STU2026001', date: '2026-12-10', subject: 'Networks', status: 'Present' }
    const created = invoke(attendanceRouter, '/attendance', 'post', { body: payload })
    assert.equal(created.code, 201)
    assert.equal(invoke(attendanceRouter, '/attendance', 'post', { body: payload }).code, 409)
    assert.equal(invoke(attendanceRouter, '/attendance', 'post', { body: { ...payload, studentId: 'STU-UNKNOWN' } }).code, 400)
    assert.equal(invoke(attendanceRouter, '/attendance', 'post', { body: { ...payload, status: 'Excused' } }).code, 400)
    assert.equal(invoke(attendanceRouter, '/attendance', 'post', { body: { ...payload, subject: { invalid: true } } }).code, 400)
    assert.equal(invoke(attendanceRouter, '/attendance/:id', 'get', { params: { id: 'ATT-UNKNOWN' } }).code, 404)
    const id = created.payload.data.id
    const updated = invoke(attendanceRouter, '/attendance/:id', 'put', { params: { id }, body: { ...payload, status: 'Late' } })
    assert.equal(updated.payload.data.status, 'Late')
    assert.equal(invoke(attendanceRouter, '/attendance/:id', 'delete', { params: { id } }).code, 200)
  })
})

describe('grade API route behavior', () => {
  it('accepts valid marks and rejects invalid references and out-of-range marks', () => {
    const payload = { studentId: 'STU2026001', subject: 'Networks', assessment: 'Quiz 1', marksObtained: 18, maxMarks: 20, assessmentDate: '2026-10-28' }
    const created = invoke(gradesRouter, '/grades', 'post', { body: payload })
    assert.equal(created.code, 201)
    assert.equal(created.payload.data.marksObtained, 18)
    assert.equal(invoke(gradesRouter, '/grades', 'post', { body: { ...payload, marksObtained: 21 } }).code, 400)
    assert.equal(invoke(gradesRouter, '/grades', 'post', { body: { ...payload, studentId: 'STU-UNKNOWN' } }).code, 400)
    assert.equal(invoke(gradesRouter, '/grades/:id', 'get', { params: { id: 'GRD-UNKNOWN' } }).code, 404)
    const id = created.payload.data.id
    const updated = invoke(gradesRouter, '/grades/:id', 'put', { params: { id }, body: { ...payload, marksObtained: 19 } })
    assert.equal(updated.payload.data.marksObtained, 19)
    assert.equal(invoke(gradesRouter, '/grades/:id', 'delete', { params: { id } }).code, 200)
  })
})

describe('fee API route behavior', () => {
  it('calculates balances and derives status consistently', () => {
    const payload = { studentId: 'STU2026001', academicYear: '2026-2027', totalAmount: 1000.5, paidAmount: 200, dueDate: '2026-12-31' }
    const created = invoke(feesRouter, '/fees', 'post', { body: payload })
    assert.equal(created.code, 201)
    assert.equal(created.payload.data.balance, 800.5)
    assert.equal(created.payload.data.status, 'Partial')
    assert.equal(invoke(feesRouter, '/fees', 'post', { body: { ...payload, paidAmount: 1001 } }).code, 400)
    assert.equal(invoke(feesRouter, '/fees', 'post', { body: { ...payload, paidAmount: true } }).code, 400)
    const settled = invoke(feesRouter, '/fees/:id', 'put', { params: { id: created.payload.data.id }, body: { ...payload, paidAmount: 1000.5 } })
    assert.equal(settled.payload.data.balance, 0)
    assert.equal(settled.payload.data.status, 'Paid')
    assert.equal(invoke(feesRouter, '/fees/:id', 'delete', { params: { id: created.payload.data.id } }).code, 200)
  })
})

describe('leave request API route behavior', () => {
  it('creates Pending requests, validates updates and allows only one review transition', () => {
    const payload = { studentId: 'STU2026001', startDate: '2026-12-01', endDate: '2026-12-02', reason: 'Academic conference' }
    const created = invoke(leaveRequestsRouter, '/leave-requests', 'post', { body: payload })
    assert.equal(created.code, 201)
    assert.equal(created.payload.data.status, 'Pending')
    const { id } = created.payload.data
    const submittedAt = created.payload.data.submittedAt

    assert.equal(invoke(leaveRequestsRouter, '/leave-requests', 'post', { body: { ...payload, status: 'Approved' } }).code, 400)
    assert.equal(invoke(leaveRequestsRouter, '/leave-requests', 'post', { body: { ...payload, reviewComment: 'Staff comment' } }).code, 400)
    assert.equal(invoke(leaveRequestsRouter, '/leave-requests', 'post', { body: { ...payload, startDate: '2026-02-30', reason: ' ' } }).code, 400)
    assert.equal(invoke(leaveRequestsRouter, '/leave-requests/:id', 'put', { params: { id }, body: { ...payload, status: 'Rejected' } }).code, 400)

    const reviewed = invoke(leaveRequestsRouter, '/leave-requests/:id/review', 'patch', {
      params: { id }, body: { status: 'Approved', reviewComment: 'Approved by the department office.' },
    })
    assert.equal(reviewed.code, 200)
    assert.equal(reviewed.payload.data.status, 'Approved')
    assert.equal(reviewed.payload.data.submittedAt, submittedAt)
    assert.ok(reviewed.payload.data.reviewedAt)
    assert.equal(invoke(leaveRequestsRouter, '/leave-requests/:id/review', 'patch', { params: { id }, body: { status: 'Rejected' } }).code, 409)
    assert.equal(invoke(leaveRequestsRouter, '/leave-requests/:id', 'get', { params: { id: 'LEV-UNKNOWN' } }).code, 404)
    assert.equal(invoke(leaveRequestsRouter, '/students/:studentId/leave-requests', 'get', { params: { studentId: 'STU2026001' } }).payload.data.find((record) => record.id === id).status, 'Approved')
  })
})

describe('seed data relationships', () => {
  it('preserves all eight students with departments in the shared catalogue', () => {
    assert.equal(students.length, 8)
    assert.deepEqual(students.map((student) => student.studentId), [
      'STU2026001', 'STU2026002', 'STU2026003', 'STU2026004',
      'STU2026005', 'STU2026006', 'STU2026007', 'STU2026008',
    ])
    assert.ok(students.every((student) => DEPARTMENT_CODES.includes(student.department)))
    assert.equal(students.find((student) => student.studentId === 'STU2026007')?.department, 'EE')
  })

  it('keeps all academic records linked to known student IDs', () => {
    const ids = new Set(students.map((student) => student.studentId))
    for (const record of [...attendance, ...grades, ...fees, ...leaveRequests]) assert.ok(ids.has(record.studentId), `Unknown student reference ${record.studentId}`)
    assert.equal(ids.size, students.length, 'Student IDs must be unique')
    assert.equal(new Set(students.map((student) => student.email.toLowerCase())).size, students.length, 'Student emails must be unique')
    const attendanceKeys = attendance.map((record) => `${record.studentId}|${record.subject.toLowerCase()}|${record.date}`)
    assert.equal(new Set(attendanceKeys).size, attendance.length, 'Seed attendance must not contain duplicates')
    for (const fee of fees) assert.ok(fee.paidAmount <= fee.totalAmount && fee.paidAmount >= 0 && fee.totalAmount >= 0)
    for (const request of leaveRequests) assert.ok(['Pending', 'Approved', 'Rejected'].includes(request.status))
  })

  it('returns empty lists when a record collection has no rows', () => {
    for (const records of Object.values(collections)) records.splice(0)
    assert.deepEqual(invoke(studentsRouter, '/', 'get').payload.data, [])
    assert.deepEqual(invoke(attendanceRouter, '/attendance', 'get').payload.data, [])
    assert.deepEqual(invoke(gradesRouter, '/grades', 'get').payload.data, [])
    assert.deepEqual(invoke(feesRouter, '/fees', 'get').payload.data, [])
    assert.deepEqual(invoke(leaveRequestsRouter, '/leave-requests', 'get').payload.data, [])
  })
})

describe('Admin dashboard calculations', () => {
  it('summarizes attendance, weighted grades and fee balances from API records', () => {
    const summary = getAdminDashboardMetrics({
      attendance: [{ status: 'Present' }, { status: 'Late' }, { status: 'Absent' }],
      grades: [{ marksObtained: 8, maxMarks: 10 }, { marksObtained: 45, maxMarks: 50 }, { marksObtained: 60, maxMarks: 50 }],
      fees: [{ paidAmount: 500, balance: 500 }, { paidAmount: 1000, balance: 0 }],
    })
    assert.equal(summary.attendedCount, 2)
    assert.ok(Math.abs(summary.attendanceRate - 200 / 3) < 1e-10)
    assert.equal(summary.validGradeCount, 2)
    assert.ok(Math.abs(summary.academicAverage - (53 / 60) * 100) < 1e-10)
    assert.equal(summary.totalCollected, 1500)
    assert.equal(summary.totalOutstanding, 500)
    assert.equal(summary.outstandingFeeCount, 1)
  })

  it('does not invent summaries for empty data or invalid fee balances', () => {
    const empty = getAdminDashboardMetrics()
    assert.equal(empty.attendanceRate, null)
    assert.equal(empty.academicAverage, null)
    assert.equal(empty.totalCollected, null)
    assert.equal(empty.totalOutstanding, null)
    const invalidFees = getAdminDashboardMetrics({ fees: [{ paidAmount: 10, balance: Number.NaN }] })
    assert.equal(invalidFees.totalCollected, 10)
    assert.equal(invalidFees.totalOutstanding, null)
  })
})
