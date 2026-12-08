import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createAccount, findAccount, publicAccount, updateAccount } from '../src/auth/accounts.js'
import { hasPermission, PERMISSIONS, ROLE_PERMISSIONS } from '../src/auth/permissions.js'
import { authorizeApiPermission } from '../src/middleware/apiPermissions.js'
import { auditManagement } from '../src/middleware/auditManagement.js'
import { readSessionToken } from '../src/auth/sessions.js'
import { authenticate, requireRoles } from '../src/middleware/authentication.js'
import { canReadStudent, filterRecordsForRole } from '../src/middleware/recordAccess.js'
import authRouter from '../src/routes/auth.js'
import attendanceRouter from '../src/routes/attendance.js'
import feesRouter from '../src/routes/fees.js'
import gradesRouter from '../src/routes/grades.js'
import leaveRequestsRouter from '../src/routes/leaveRequests.js'
import studentsRouter from '../src/routes/students.js'
import reportsRouter from '../src/routes/reports.js'
import deanApprovalsRouter from '../src/routes/deanApprovals.js'
import usersRouter from '../src/routes/users.js'
import { attendance, auditLogs, deanApprovalRequests, fees, grades, leaveRequests, students } from '../data/mockData.js'
import { protectedRouteRedirect } from '../../client/src/utils/roles.js'
import { calculateDashboardOverview, calculateDepartmentAnalytics } from '../../client/src/utils/roleDashboardAnalytics.js'
import { buildReportCsv } from '../../client/src/utils/reportExports.js'

function responseMock() {
  return {
    code: 200,
    sent: false,
    status(code) { this.code = code; return this },
    json(payload) { this.payload = payload; this.sent = true; return this },
  }
}

function invokeRoute(router, path, method, request = {}) {
  const route = router.stack.find((entry) => entry.route?.path === path && entry.route.methods[method])?.route
  const layer = route?.stack.filter((entry) => entry.method === method).at(-1)
  assert.ok(layer, `Route handler not found: ${method.toUpperCase()} ${path}`)
  const response = responseMock()
  layer.handle({ params: {}, query: {}, body: {}, ...request }, response)
  return response
}

function invokeGuardedRoute(router, path, method, request = {}) {
  const route = router.stack.find((entry) => entry.route?.path === path && entry.route.methods[method])?.route
  assert.ok(route, `Route not found: ${method.toUpperCase()} ${path}`)
  const response = responseMock()
  const layers = route.stack.filter((entry) => entry.method === method)
  const req = { params: {}, query: {}, body: {}, ...request }
  for (const layer of layers) {
    if (response.sent) break
    layer.handle(req, response, () => {})
  }
  return response
}

function invokeUseMiddleware(router, request) {
  const response = responseMock()
  for (const layer of router.stack.filter((entry) => !entry.route)) {
    let advanced = false
    layer.handle(request, response, (error) => {
      if (error) throw error
      advanced = true
    })
    if (response.sent || !advanced) break
  }
  return response
}

function login(userId, password, extra = {}) {
  return invokeRoute(authRouter, '/auth/login', 'post', { body: { userId, password, ...extra } })
}

function authenticateRequest(token, request = {}) {
  const response = responseMock()
  let advanced = false
  authenticate({ get: (header) => header.toLowerCase() === 'authorization' ? `Bearer ${token}` : '', ...request }, response, () => { advanced = true })
  return { response, advanced, user: request.auth }
}

describe('server authentication and role authorization', () => {
  it('authenticates all four demo accounts without returning password material', () => {
    const accounts = [
      ['admin', 'Admin@123', 'admin'],
      ['student101', 'Student@123', 'student'],
      ['DEAN001', 'Dean@123', 'dean'],
      ['HOD001', 'Hod@123', 'hod'],
    ]
    for (const [userId, password, role] of accounts) {
      const result = login(userId, password)
      assert.equal(result.code, 200)
      assert.equal(result.payload.data.user.role, role)
      assert.ok(result.payload.data.token)
      assert.equal('password' in result.payload.data.user, false)
      assert.equal('passwordHash' in result.payload.data.user, false)
    }
    const spoofedRole = login('HOD001', 'Hod@123', { role: 'admin', department: 'CE' })
    assert.equal(spoofedRole.payload.data.user.role, 'hod')
    assert.equal(spoofedRole.payload.data.user.department, 'CSE')
    assert.equal(login('admin', 'wrong').code, 401)
    assert.equal(findAccount('HOD001').department, 'CSE')
  })

  it('rejects missing, invalid and revoked bearer sessions', () => {
    const missing = responseMock()
    let missingAdvanced = false
    authenticate({ get: () => '' }, missing, () => { missingAdvanced = true })
    assert.equal(missing.code, 401)
    assert.equal(missingAdvanced, false)

    const result = login('student101', 'Student@123')
    const token = result.payload.data.token
    assert.equal(authenticateRequest(`${token}x`).response.code, 401)
    const authenticatedRequest = { get: () => `Bearer ${token}` }
    const authResponse = responseMock()
    authenticate(authenticatedRequest, authResponse, () => {})
    assert.equal(authenticatedRequest.auth.role, 'student')

    const logoutRequest = { auth: authenticatedRequest.auth, sessionId: readSessionToken(token).sessionId }
    const logout = invokeRoute(authRouter, '/auth/logout', 'post', logoutRequest)
    assert.equal(logout.code, 200)
    assert.equal(readSessionToken(token), null)
  })

  it('rejects an otherwise valid session after its eight-hour expiry', () => {
    const result = login('student101', 'Student@123')
    const token = result.payload.data.token
    const originalNow = Date.now
    try {
      Date.now = () => Date.parse(result.payload.data.expiresAt) + 1
      assert.equal(readSessionToken(token), null)
      assert.equal(authenticateRequest(token).response.code, 401)
    } finally {
      Date.now = originalNow
    }
  })

  it('applies Admin, Dean, HOD and Student data scopes', () => {
    const admin = { role: 'admin' }
    const dean = { role: 'dean' }
    const hod = { role: 'hod', department: 'CSE' }
    const student = { role: 'student', studentId: 'STU2026001' }
    assert.equal(studentsRouter.stack.length > 0, true)
    assert.equal(canReadStudent(admin, 'STU2026006'), true)
    assert.equal(canReadStudent(dean, 'STU2026006'), true)
    assert.equal(canReadStudent(hod, 'STU2026001'), true)
    assert.equal(canReadStudent(hod, 'STU2026006'), false)
    assert.equal(canReadStudent(student, 'STU2026001'), true)
    assert.equal(canReadStudent(student, 'STU2026002'), false)

    const hodStudents = invokeRoute(studentsRouter, '/', 'get', { auth: hod })
    assert.equal(hodStudents.payload.data.length, 3)
    assert.ok(hodStudents.payload.data.every((record) => record.department === 'CSE'))
    const hodOtherDepartment = invokeRoute(studentsRouter, '/', 'get', { auth: hod, query: { department: 'CE' } })
    assert.equal(hodOtherDepartment.code, 403)
    assert.equal(invokeRoute(studentsRouter, '/:id', 'get', { auth: hod, params: { id: 'STU2026006' } }).code, 403)

    const hodGrades = invokeRoute(gradesRouter, '/grades', 'get', { auth: hod, query: {} })
    assert.equal(hodGrades.payload.data.length, 2)
    assert.ok(hodGrades.payload.data.every((grade) => students.find((entry) => entry.studentId === grade.studentId)?.department === 'CSE'))
    const hodAttendance = invokeRoute(attendanceRouter, '/attendance', 'get', { auth: hod, query: {} })
    assert.equal(hodAttendance.payload.data.length, 4)
    assert.ok(hodAttendance.payload.data.every((record) => students.find((entry) => entry.studentId === record.studentId)?.department === 'CSE'))
    const deanStudents = invokeRoute(studentsRouter, '/', 'get', { auth: dean })
    assert.equal(deanStudents.payload.data.length, students.length)
    assert.ok(deanStudents.payload.data.some((record) => record.department === 'EE'))
    assert.equal(invokeRoute(attendanceRouter, '/attendance', 'get', { auth: dean, query: {} }).payload.data.length, attendance.length)
    assert.equal(invokeRoute(gradesRouter, '/grades', 'get', { auth: dean, query: {} }).payload.data.length, grades.length)
    assert.equal(invokeRoute(studentsRouter, '/', 'get', { auth: admin }).payload.data.length, students.length)
    const studentGrades = invokeRoute(gradesRouter, '/grades', 'get', { auth: student, query: {} })
    assert.ok(studentGrades.payload.data.every((grade) => grade.studentId === student.studentId))
    assert.ok(filterRecordsForRole(attendance, dean).length === attendance.length)
  })

  it('keeps every student profile and record route scoped to the authenticated student', () => {
    const user = { role: 'student', studentId: 'STU2026001' }
    const ownRead = (router, path, params) => invokeRoute(router, path, 'get', { auth: user, params })
    const otherRead = (router, path, params) => invokeRoute(router, path, 'get', { auth: user, params: { ...params, studentId: 'STU2026002', id: params.id } })

    assert.equal(ownRead(studentsRouter, '/:id', { id: user.studentId }).code, 200)
    assert.equal(ownRead(attendanceRouter, '/students/:studentId/attendance', { studentId: user.studentId }).code, 200)
    assert.equal(ownRead(gradesRouter, '/students/:studentId/grades', { studentId: user.studentId }).code, 200)
    assert.equal(ownRead(feesRouter, '/students/:studentId/fees', { studentId: user.studentId }).code, 200)
    assert.equal(ownRead(leaveRequestsRouter, '/students/:studentId/leave-requests', { studentId: user.studentId }).code, 200)

    assert.equal(otherRead(studentsRouter, '/:id', { id: 'STU2026002' }).code, 403)
    assert.equal(otherRead(attendanceRouter, '/students/:studentId/attendance', { studentId: 'STU2026002' }).code, 403)
    assert.equal(otherRead(gradesRouter, '/students/:studentId/grades', { studentId: 'STU2026002' }).code, 403)
    assert.equal(otherRead(feesRouter, '/students/:studentId/fees', { studentId: 'STU2026002' }).code, 403)
    assert.equal(otherRead(leaveRequestsRouter, '/students/:studentId/leave-requests', { studentId: 'STU2026002' }).code, 403)

    const otherAttendance = attendance.find((record) => record.studentId === 'STU2026002')
    const otherGrade = grades.find((record) => record.studentId === 'STU2026002')
    const otherFee = fees.find((record) => record.studentId === 'STU2026002')
    const otherLeave = leaveRequests.find((record) => record.studentId === 'STU2026002')
    assert.equal(invokeRoute(attendanceRouter, '/attendance/:id', 'get', { auth: user, params: { id: otherAttendance.id } }).code, 403)
    assert.equal(invokeRoute(gradesRouter, '/grades/:id', 'get', { auth: user, params: { id: otherGrade.id } }).code, 403)
    assert.equal(invokeRoute(feesRouter, '/fees/:id', 'get', { auth: user, params: { id: otherFee.id } }).code, 403)
    assert.equal(invokeRoute(leaveRequestsRouter, '/leave-requests/:id', 'get', { auth: user, params: { id: otherLeave.id } }).code, 403)
  })

  it('returns configured HOD assignments to Dean without exposing credential material', () => {
    const deanResult = invokeRoute(reportsRouter, '/reports/hods', 'get', { auth: { role: 'dean' } })
    assert.equal(deanResult.code, 200)
    assert.ok(deanResult.payload.data.some((hod) => hod.userId === 'HOD001' && hod.department === 'CSE'))
    assert.ok(deanResult.payload.data.every((hod) => !('password' in hod) && !('passwordHash' in hod) && !('salt' in hod)))
    const route = reportsRouter.stack.find((entry) => entry.route?.path === '/reports/hods')?.route
    const guard = route.stack[0]
    const response = responseMock()
    let advanced = false
    guard.handle({ auth: { role: 'hod', department: 'CSE' } }, response, () => { advanced = true })
    assert.equal(response.code, 403)
    assert.equal(advanced, false)
  })

  it('calculates college and department dashboard analytics from API records', () => {
    const departments = calculateDepartmentAnalytics(students, attendance, grades)
    const overview = calculateDashboardOverview(students, attendance, grades)
    assert.equal(overview.totalStudents, students.length)
    assert.equal(overview.totalDepartments, 5)
    assert.equal(overview.lowAttendanceCount, 2)
    assert.ok(Math.abs(overview.attendancePercentage - (7 / 9) * 100) < 1e-9)
    assert.ok(Math.abs(overview.academic.percentage - (274 / 355) * 100) < 1e-9)
    assert.equal(departments.reduce((sum, department) => sum + department.students, 0), students.length)
    assert.ok(departments.some((department) => department.code === 'EE' && department.legacy && department.students === 1))

    const departmentStudents = students.filter((student) => student.department === 'CSE')
    const studentIds = new Set(departmentStudents.map((student) => student.studentId))
    const departmentAttendance = attendance.filter((record) => studentIds.has(record.studentId))
    const departmentGrades = grades.filter((record) => studentIds.has(record.studentId))
    const hodOverview = calculateDashboardOverview(departmentStudents, departmentAttendance, departmentGrades)
    assert.equal(hodOverview.totalStudents, 3)
    assert.equal(hodOverview.attendancePercentage, 100)
    assert.equal(hodOverview.lowAttendanceCount, 0)
    assert.ok(Math.abs(hodOverview.academic.percentage - 84) < 1e-9)
    assert.ok(departmentAttendance.every((record) => students.find((student) => student.studentId === record.studentId)?.department === 'CSE'))
    const empty = calculateDashboardOverview([], [], [])
    assert.equal(empty.attendancePercentage, null)
    assert.equal(empty.academic.percentage, null)
    assert.equal(empty.lowAttendanceCount, 0)
  })

  it('builds accurate filtered student, attendance, academic, fee and leave reports', () => {
    const admin = { role: 'admin' }
    const studentReport = invokeRoute(reportsRouter, '/reports/:type', 'get', {
      auth: admin, params: { type: 'students' }, query: { department: 'CSE', semester: '4', status: 'Active' },
    })
    assert.equal(studentReport.code, 200)
    assert.deepEqual(studentReport.payload.data.rows.map((row) => row.studentId), ['STU2026001'])
    assert.equal(studentReport.payload.data.summary.find((item) => item.label === 'Active').value, 1)

    const attendanceReport = invokeRoute(reportsRouter, '/reports/:type', 'get', {
      auth: admin, params: { type: 'attendance' }, query: { department: 'CSE', subject: 'Data Structures', fromDate: '2026-10-20', toDate: '2026-10-20', threshold: '80' },
    })
    assert.equal(attendanceReport.code, 200)
    assert.equal(attendanceReport.payload.data.rows.length, 1)
    assert.equal(attendanceReport.payload.data.summary[0].value, '100.0%')
    assert.equal(attendanceReport.payload.data.charts.find((chart) => chart.title === 'Attendance trend by date').items[0].label, '2026-10-20')

    const academicReport = invokeRoute(reportsRouter, '/reports/:type', 'get', {
      auth: admin, params: { type: 'academic' }, query: { department: 'IT', subject: 'Operating Systems' },
    })
    assert.equal(academicReport.code, 200)
    assert.equal(academicReport.payload.data.rows.length, 1)
    assert.equal(academicReport.payload.data.rows[0].resultPercentage, 67)
    assert.ok(academicReport.payload.data.charts.some((chart) => chart.title === 'Assessment percentage distribution'))

    const feeReport = invokeRoute(reportsRouter, '/reports/:type', 'get', {
      auth: admin, params: { type: 'fees' }, query: { department: 'CSE' },
    })
    assert.equal(feeReport.code, 200)
    assert.equal(feeReport.payload.data.summary[0].value, 170000)
    assert.equal(feeReport.payload.data.summary[1].value, 130000)
    assert.equal(feeReport.payload.data.summary[2].value, 40000)
    assert.equal(feeReport.payload.data.departmentSummaries[0].department, 'Computer Science & Engineering')

    const leaveReport = invokeRoute(reportsRouter, '/reports/:type', 'get', {
      auth: admin, params: { type: 'leave' }, query: { department: 'CSE' },
    })
    assert.equal(leaveReport.code, 200)
    assert.equal(leaveReport.payload.data.summary[0].value, 2)
    assert.equal(leaveReport.payload.data.summary[1].value, 1)
    assert.equal(leaveReport.payload.data.summary[2].value, 1)
  })

  it('enforces report access and keeps report/export rows within each role scope', () => {
    const hod = { role: 'hod', department: 'CSE' }
    const hodStudents = invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: hod, params: { type: 'students' }, query: {} })
    assert.equal(hodStudents.code, 200)
    assert.ok(hodStudents.payload.data.rows.every((record) => record.department === 'CSE'))
    const hodAttendance = invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: hod, params: { type: 'attendance' }, query: { department: 'CSE' } })
    assert.equal(hodAttendance.code, 200)
    assert.ok(hodAttendance.payload.data.rows.every((record) => record.departmentName === 'Computer Science & Engineering'))
    const hodCsv = buildReportCsv(hodAttendance.payload.data)
    assert.ok(hodCsv.includes('STU2026001'))
    assert.ok(!hodCsv.includes('STU2026006'))
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: hod, params: { type: 'academic' }, query: { department: 'CE' } }).code, 403)
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: hod, params: { type: 'fees' }, query: {} }).code, 403)
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: hod, params: { type: 'leave' }, query: {} }).code, 403)

    const deanFees = invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'dean' }, params: { type: 'fees' }, query: {} })
    assert.equal(deanFees.code, 200)
    assert.equal(deanFees.payload.data.rows.length, fees.length)
    const deanStudents = invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'dean' }, params: { type: 'students' }, query: {} })
    assert.equal(deanStudents.payload.data.rows.length, students.length)
    const ownPersonal = invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'student', studentId: 'STU2026001' }, params: { type: 'personal' }, query: {} })
    assert.equal(ownPersonal.code, 200)
    assert.equal(ownPersonal.payload.data.scope.studentId, 'STU2026001')
    assert.ok(ownPersonal.payload.data.rows.every((record) => !record.studentId || record.studentId === 'STU2026001'))
    const studentCsv = buildReportCsv(ownPersonal.payload.data)
    assert.ok(studentCsv.includes('Data Structures'))
    assert.ok(!studentCsv.includes('Database Systems'))
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'student', studentId: 'STU2026001' }, params: { type: 'personal' }, query: { studentId: 'STU2026002' } }).code, 403)
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'student', studentId: 'STU2026001' }, params: { type: 'fees' }, query: {} }).code, 403)
  })

  it('validates report filters and blocks unauthenticated report handlers', () => {
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'admin' }, params: { type: 'students' }, query: { department: 'UNKNOWN' } }).code, 400)
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'admin' }, params: { type: 'attendance' }, query: { threshold: '120' } }).code, 400)
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { auth: { role: 'admin' }, params: { type: 'academic' }, query: { fromDate: '2026-10-30', toDate: '2026-10-01' } }).code, 400)
    assert.equal(invokeRoute(reportsRouter, '/reports/:type', 'get', { params: { type: 'students' }, query: {} }).code, 401)
    const safeCsv = buildReportCsv({ columns: [{ key: 'value', label: 'Value' }], rows: [{ value: '=HYPERLINK("https://example.invalid")' }] })
    assert.ok(safeCsv.includes(`'=HYPERLINK(""https://example.invalid"")`))
  })

  it('routes direct protected-page visits to the matching portal or back to sign-in', () => {
    assert.equal(protectedRouteRedirect(null, 'admin'), '/login')
    const home = { dean: '/dean/dashboard', hod: '/hod/dashboard', admin: '/admin/dashboard', student: '/student/dashboard' }
    const roles = Object.keys(home)
    for (const role of roles) {
      assert.equal(protectedRouteRedirect({ role }, role), null)
      for (const otherRole of roles.filter((candidate) => candidate !== role)) {
        assert.equal(protectedRouteRedirect({ role }, otherRole), home[role])
      }
    }
  })

  it('keeps fees and leave staff-only while allowing Dean, HOD and Admin academic writes', () => {
    const hod = { role: 'hod', department: 'CSE' }
    const dean = { role: 'dean' }
    const admin = { role: 'admin' }
    const req = (path, method, auth) => ({ path, method, auth, query: {}, params: {}, body: {} })

    assert.equal(invokeUseMiddleware(feesRouter, req('/fees', 'GET', hod)).code, 403)
    assert.equal(invokeUseMiddleware(leaveRequestsRouter, req('/leave-requests', 'GET', hod)).code, 403)
    assert.equal(invokeUseMiddleware(attendanceRouter, req('/attendance', 'POST', dean)).sent, false)
    assert.equal(invokeUseMiddleware(attendanceRouter, req('/attendance', 'POST', hod)).sent, false)
    assert.equal(invokeUseMiddleware(studentsRouter, req('/', 'POST', hod)).sent, false)
    assert.equal(invokeUseMiddleware(studentsRouter, req('/', 'POST', admin)).sent, false)
    const authorized = responseMock()
    let passed = false
    requireRoles('admin')({ auth: admin }, authorized, () => { passed = true })
    assert.equal(passed, true)
  })

  it('enforces hierarchical account management and department scope', () => {
    const dean = publicAccount(findAccount('DEAN001'))
    const hod = { ...publicAccount(findAccount('HOD001')), department: 'CSE' }
    const deniedAdmin = { ...publicAccount(findAccount('admin')) }
    const make = (auth, body) => invokeGuardedRoute(usersRouter, '/users', 'post', { auth, body })
    const createdByDean = make(dean, { userId: 'qa-hod-it', displayName: 'QA HOD', role: 'hod', department: 'IT', password: 'TestPass@123' })
    assert.equal(createdByDean.code, 201)
    assert.equal(createdByDean.payload.data.department, 'IT')
    assert.equal(make(hod, { userId: 'qa-hod-bad', displayName: 'No Access', role: 'hod', password: 'TestPass@123' }).code, 400)
    assert.equal(invokeGuardedRoute(usersRouter, '/users', 'get', { auth: deniedAdmin }).code, 403)

    const assignedHod = { ...createdByDean.payload.data }
    const adminCreate = invokeGuardedRoute(usersRouter, '/users', 'post', { auth: assignedHod, body: { userId: 'qa-admin-it', displayName: 'IT Admin', role: 'admin', department: 'CE', password: 'TestPass@123' } })
    assert.equal(adminCreate.code, 400)
    const scopedAdmin = invokeGuardedRoute(usersRouter, '/users', 'post', { auth: assignedHod, body: { userId: 'qa-admin-it', displayName: 'IT Admin', role: 'admin', password: 'TestPass@123' } })
    assert.equal(scopedAdmin.code, 201)
    assert.equal(scopedAdmin.payload.data.department, 'IT')
    const scopedList = invokeGuardedRoute(usersRouter, '/users', 'get', { auth: assignedHod })
    assert.ok(scopedList.payload.data.some((account) => account.userId === 'qa-admin-it'))
    assert.ok(!scopedList.payload.data.some((account) => account.userId === 'admin' || account.role === 'dean'))
    const studentLogin = invokeGuardedRoute(usersRouter, '/users', 'post', { auth: assignedHod, body: { userId: 'qa-student-it', displayName: 'IT Student', role: 'student', studentId: 'STU2026003', password: 'TestPass@123' } })
    assert.equal(studentLogin.code, 201)
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId', 'patch', { auth: assignedHod, params: { userId: 'qa-admin-it' }, body: { department: 'CE' } }).code, 403)
    const adminPermissions = invokeGuardedRoute(usersRouter, '/users/:userId/permissions', 'patch', { auth: assignedHod, params: { userId: 'qa-admin-it' }, body: { permissions: ['VIEW'] } })
    assert.equal(adminPermissions.code, 200)
    assert.deepEqual(adminPermissions.payload.data.permissions, ['VIEW'])
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId/permissions', 'patch', { auth: assignedHod, params: { userId: 'qa-student-it' }, body: { permissions: ['VIEW'] } }).code, 403)
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId', 'patch', { auth: assignedHod, params: { userId: 'qa-student-it' }, body: { role: 'dean' } }).code, 403)
    const promoted = invokeGuardedRoute(usersRouter, '/users/:userId', 'patch', { auth: assignedHod, params: { userId: 'qa-student-it' }, body: { role: 'admin' } })
    assert.equal(promoted.code, 200)
    assert.equal(promoted.payload.data.role, 'admin')
    assert.equal(promoted.payload.data.department, 'IT')
    assert.equal('studentId' in promoted.payload.data, false)
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId', 'patch', { auth: hod, params: { userId: 'DEAN001' }, body: { displayName: 'Changed' } }).code, 404)
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId', 'delete', { auth: deniedAdmin, params: { userId: 'HOD001' } }).code, 403)
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId', 'delete', { auth: dean, params: { userId: 'DEAN001' } }).code, 404)

    const candidate = createAccount({ userId: 'qa-user-perm', displayName: 'Permission Test', role: 'admin', password: 'TestPass@123' })
    const changed = invokeGuardedRoute(usersRouter, '/users/:userId/permissions', 'patch', { auth: dean, params: { userId: candidate.userId }, body: { permissions: ['VIEW', 'EDIT'] } })
    assert.equal(changed.code, 200)
    assert.deepEqual(changed.payload.data.permissions, ['VIEW', 'EDIT'])
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId/permissions', 'patch', { auth: dean, params: { userId: candidate.userId }, body: { permissions: [...PERMISSIONS] } }).code, 400)
    assert.equal(findAccount('qa-user-perm').passwordHash.length, 128)
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId/permissions', 'patch', { auth: dean, params: { userId: 'DEAN001' }, body: { permissions: [] } }).code, 404)
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId', 'patch', { auth: dean, params: { userId: 'DEAN001' }, body: { role: 'hod' } }).code, 404)
    const candidateLogin = login('qa-user-perm', 'TestPass@123')
    assert.equal(candidateLogin.code, 200)
    const candidateToken = candidateLogin.payload.data.token
    assert.ok(readSessionToken(candidateToken))
    assert.equal(invokeGuardedRoute(usersRouter, '/users/:userId', 'delete', { auth: dean, params: { userId: candidate.userId } }).code, 200)
    assert.equal(readSessionToken(candidateToken), null)
    assert.equal(login('qa-user-perm', 'TestPass@123').code, 401)
  })

  it('records management success and failure without logging secret fields', () => {
    const actor = publicAccount(findAccount('DEAN001'))
    const before = auditLogs.length
    const request = { method: 'PATCH', path: '/users/qa-audit-user', params: {}, auth: actor, body: { password: 'do-not-log', token: 'never-log' } }
    const response = responseMock()
    auditManagement(request, response, () => {})
    response.status(403).json({ error: { message: 'Denied' }, data: { passwordHash: 'private', sessionToken: 'private' } })
    const entry = auditLogs[0]
    assert.equal(auditLogs.length, before + 1)
    assert.equal(entry.outcome, 'Failure')
    assert.equal(entry.httpStatus, 403)
    assert.equal(JSON.stringify(entry).includes('do-not-log'), false)
    assert.equal(JSON.stringify(entry).includes('passwordHash'), false)
    assert.equal(JSON.stringify(entry).includes('sessionToken'), false)
    assert.equal(entry.actor.userId, 'DEAN001')
  })

  it('uses backend permissions, preserves self-service limits, and supports scoped Admin accounts', () => {
    assert.deepEqual(ROLE_PERMISSIONS.hod, ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'MANAGE_USERS', 'MANAGE_PERMISSIONS'])
    assert.equal(hasPermission({ role: 'student', permissions: ['VIEW'] }, 'DELETE'), false)
    const response = responseMock(); let advanced = false
    authorizeApiPermission({ path: '/grades', method: 'POST', auth: { role: 'student', permissions: ['VIEW'] } }, response, () => { advanced = true })
    assert.equal(response.code, 403); assert.equal(advanced, false)
    const assignedAdmin = { role: 'admin', department: 'CSE' }
    assert.equal(canReadStudent(assignedAdmin, 'STU2026001'), true)
    assert.equal(canReadStudent(assignedAdmin, 'STU2026006'), false)
    assert.equal(invokeRoute(studentsRouter, '/', 'get', { auth: assignedAdmin }).payload.data.length, 3)
    assert.equal(invokeRoute(studentsRouter, '/', 'get', { auth: assignedAdmin, query: { department: 'CE' } }).code, 403)
    const originalGradeCount = grades.length
    const hodGrade = invokeRoute(gradesRouter, '/grades', 'post', { auth: { role: 'hod', department: 'CSE' }, body: { studentId: 'STU2026001', subject: 'Test subject', assessment: 'Role check', marksObtained: 8, maxMarks: 10, assessmentDate: '2026-11-04' } })
    assert.equal(hodGrade.code, 201)
    assert.equal(invokeRoute(gradesRouter, '/grades', 'post', { auth: { role: 'hod', department: 'CSE' }, body: { studentId: 'STU2026003', subject: 'Test subject', assessment: 'Cross-department', marksObtained: 8, maxMarks: 10, assessmentDate: '2026-11-04' } }).code, 403)
    grades.length = originalGradeCount
    const before = students[0].email
    const selfUpdate = invokeRoute(studentsRouter, '/me/profile', 'patch', { auth: { role: 'student', studentId: 'STU2026001' }, body: { email: 'aarav.updated@example.edu' } })
    assert.equal(selfUpdate.code, 200)
    assert.equal(invokeRoute(studentsRouter, '/me/profile', 'patch', { auth: { role: 'student', studentId: 'STU2026001' }, body: { department: 'IT' } }).code, 400)
    students[0].email = before
    updateAccount(findAccount('student101'), { email: before })
  })

  it('allows student leave requests only for the authenticated student', () => {
    const user = { role: 'student', studentId: 'STU2026001' }
    const created = invokeRoute(leaveRequestsRouter, '/leave-requests', 'post', {
      auth: user,
      body: { studentId: 'STU2026001', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'Demo appointment' },
    })
    assert.equal(created.code, 201)
    assert.equal(created.payload.data.studentId, 'STU2026001')
    const spoofed = invokeRoute(leaveRequestsRouter, '/leave-requests', 'post', {
      auth: user,
      body: { studentId: 'STU2026002', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'Demo appointment' },
    })
    assert.equal(spoofed.code, 403)
  })

  it('creates an empty-by-default Dean approval queue with Admin submission and Dean-only decisions', () => {
    assert.equal(deanApprovalRequests.length, 0)
    const admin = { role: 'admin', userId: 'admin', displayName: 'Demo Administrator' }
    const dean = { role: 'dean', userId: 'DEAN001', displayName: 'Dr. Kavita Rao' }
    const hod = { role: 'hod', userId: 'HOD001', displayName: 'CSE Department HOD', department: 'CSE' }
    const student = { role: 'student', userId: 'student101', displayName: 'Aarav Sharma', studentId: 'STU2026001' }
    const createRequest = { type: 'Department policy exception', department: 'CSE', subject: 'Review a department policy exception', details: 'A request submitted by Admin for Dean review.' }
    const create = (auth, body = createRequest) => invokeGuardedRoute(deanApprovalsRouter, '/dean-approvals', 'post', { auth, body })
    assert.equal(create(hod).code, 403)
    assert.equal(create(student).code, 403)
    assert.equal(create(dean).code, 403)
    const created = create(admin)
    assert.equal(created.code, 201)
    assert.equal(created.payload.data.status, 'Pending')
    assert.deepEqual(created.payload.data.submittedBy, { userId: 'admin', displayName: 'Demo Administrator', role: 'admin' })
    assert.equal(created.payload.data.history.length, 1)
    assert.equal(create(admin, { ...createRequest, status: 'Approved' }).code, 400)
    assert.equal(create(admin, { ...createRequest, department: 'OTHER' }).code, 400)

    const list = (auth) => invokeGuardedRoute(deanApprovalsRouter, '/dean-approvals', 'get', { auth })
    assert.equal(list(dean).payload.data.length, 1)
    assert.equal(list(admin).payload.data.length, 1)
    assert.equal(list(hod).code, 403)
    assert.equal(list(student).code, 403)

    const review = (auth, body) => invokeGuardedRoute(deanApprovalsRouter, '/dean-approvals/:id/review', 'patch', { auth, params: { id: created.payload.data.id }, body })
    assert.equal(review(admin, { status: 'Approved' }).code, 403)
    assert.equal(review(hod, { status: 'Approved' }).code, 403)
    assert.equal(review(student, { status: 'Approved' }).code, 403)
    const decided = review(dean, { status: 'Rejected', remark: 'Please include the policy reference.' })
    assert.equal(decided.code, 200)
    assert.equal(decided.payload.data.status, 'Rejected')
    assert.equal(decided.payload.data.reviewedBy.userId, 'DEAN001')
    assert.equal(decided.payload.data.reviewRemark, 'Please include the policy reference.')
    assert.equal(decided.payload.data.history.length, 2)
    assert.equal(review(dean, { status: 'Approved' }).code, 409)
    deanApprovalRequests.splice(0)
  })
})
