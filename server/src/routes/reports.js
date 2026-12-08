import { Router } from 'express'
import { listHodAccounts } from '../auth/accounts.js'
import { requireRoles } from '../middleware/authentication.js'
import { attendance, fees, grades, leaveRequests, students } from '../../data/mockData.js'
import { DEPARTMENT_CODES, getDepartmentName } from '../../../shared/departmentCatalog.mjs'
import { getGradeScore } from '../../../client/src/utils/recordMetrics.js'
import { isAttendedAttendance } from '../../../client/src/utils/attendanceAnalytics.js'
import { isValidDate } from '../utils/api.js'

const router = Router()
const reportTypes = new Set(['students', 'attendance', 'academic', 'fees', 'leave', 'personal'])
const attendanceStatuses = new Set(['Present', 'Absent', 'Late'])
const feeStatuses = new Set(['Paid', 'Partial', 'Pending'])
const leaveStatuses = new Set(['Pending', 'Approved', 'Rejected'])
const scoreBands = [
  { label: 'Below 50%', minimum: 0, maximum: 50 },
  { label: '50–59%', minimum: 50, maximum: 60 },
  { label: '60–69%', minimum: 60, maximum: 70 },
  { label: '70–79%', minimum: 70, maximum: 80 },
  { label: '80% and above', minimum: 80, maximum: 101 },
]

function sendError(response, status, message) {
  return response.status(status).json({ error: { message } })
}

function weightedGrade(records) {
  const valid = records.map(getGradeScore).filter(Boolean)
  const marks = valid.reduce((sum, score) => sum + score.marks, 0)
  const maximum = valid.reduce((sum, score) => sum + score.maximum, 0)
  return { count: valid.length, marks, maximum, percentage: maximum ? (marks / maximum) * 100 : null }
}

function formatPercent(value) {
  return value === null || !Number.isFinite(value) ? 'No data' : `${value.toFixed(1)}%`
}

function dateMatches(value, fromDate, toDate) {
  const date = String(value ?? '').slice(0, 10)
  return (!fromDate || date >= fromDate) && (!toDate || date <= toDate)
}

function groupCount(records, getLabel) {
  const counts = new Map()
  for (const record of records) {
    const label = getLabel(record)
    counts.set(label, (counts.get(label) || 0) + 1)
  }
  return [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
}

function groupGradePerformance(records, getGroup) {
  const groups = new Map()
  for (const record of records) {
    const score = getGradeScore(record)
    if (!score) continue
    const label = getGroup(record)
    const current = groups.get(label) || { marks: 0, maximum: 0, count: 0 }
    current.marks += score.marks
    current.maximum += score.maximum
    current.count += 1
    groups.set(label, current)
  }
  return [...groups].map(([label, value]) => ({ label, value: value.maximum ? (value.marks / value.maximum) * 100 : null, count: value.count }))
    .filter((item) => item.value !== null).sort((a, b) => a.label.localeCompare(b.label))
}

function filterScope(request, response) {
  const { role, department: assignedDepartment, studentId: ownStudentId } = request.auth || {}
  const query = request.query || {}

  if (!role) return { error: sendError(response, 401, 'Authentication required.') }
  if (role === 'student') {
    if (!['personal'].includes(query.type || request.params.type)) return { error: sendError(response, 403, 'Student accounts may access personal reports only.') }
    if (query.department || query.studentId || query.status || query.semester || query.subject) return { error: sendError(response, 403, 'Personal report scope is fixed to the signed-in student.') }
    return { role, department: null, studentId: ownStudentId }
  }

  if (role === 'hod') {
    const type = request.params.type
    if (!['students', 'attendance', 'academic'].includes(type)) return { error: sendError(response, 403, 'HOD accounts may access department student, attendance and academic reports only.') }
    if (query.department && query.department !== assignedDepartment) return { error: sendError(response, 403, 'You are not authorized to access another department.') }
    return { role, department: assignedDepartment, studentId: null }
  }

  if (!['admin', 'dean'].includes(role)) return { error: sendError(response, 403, 'You are not authorized to access reports.') }
  if (query.department && !DEPARTMENT_CODES.includes(String(query.department))) return { error: sendError(response, 400, `Department must be one of: ${DEPARTMENT_CODES.join(', ')}.`) }
  if (role === 'admin' && assignedDepartment) {
    if (query.department && query.department !== assignedDepartment) return { error: sendError(response, 403, 'This Admin account is assigned to a different department.') }
    return { role, department: assignedDepartment, studentId: null }
  }
  return { role, department: query.department || null, studentId: null }
}

function validateFilters(type, query, response) {
  for (const key of ['fromDate', 'toDate']) {
    if (query[key] && !isValidDate(String(query[key]))) return sendError(response, 400, `${key} must be a valid YYYY-MM-DD date.`)
  }
  if (query.fromDate && query.toDate && query.fromDate > query.toDate) return sendError(response, 400, 'fromDate must be on or before toDate.')
  if (query.semester && (!/^\d+$/.test(String(query.semester)) || Number(query.semester) < 1 || Number(query.semester) > 12)) return sendError(response, 400, 'Semester must be a whole number from 1 to 12.')
  if (type === 'students' && query.status && !['Active', 'Inactive'].includes(query.status)) return sendError(response, 400, 'Student status must be Active or Inactive.')
  if (type === 'attendance' && query.status && !attendanceStatuses.has(query.status)) return sendError(response, 400, 'Attendance status must be Present, Absent or Late.')
  if (type === 'fees' && query.status && !feeStatuses.has(query.status)) return sendError(response, 400, 'Fee status must be Paid, Partial or Pending.')
  if (type === 'leave' && query.status && !leaveStatuses.has(query.status)) return sendError(response, 400, 'Leave status must be Pending, Approved or Rejected.')
  if (type === 'attendance' && query.threshold !== undefined && (!Number.isFinite(Number(query.threshold)) || Number(query.threshold) < 0 || Number(query.threshold) > 100)) return sendError(response, 400, 'Attendance threshold must be between 0 and 100.')
  return null
}

function getScopedStudents(scope, query) {
  let result = students.filter((student) => {
    if (scope.studentId) return student.studentId === scope.studentId
    if (scope.department && student.department !== scope.department) return false
    return true
  })
  if (query.department && scope.role !== 'hod' && scope.role !== 'student') result = result.filter((student) => student.department === query.department)
  if (query.semester) result = result.filter((student) => String(student.semester) === String(query.semester))
  if (query.status && ['Active', 'Inactive'].includes(query.status)) result = result.filter((student) => student.status === query.status)
  if (query.search) {
    const search = String(query.search).trim().toLowerCase()
    result = result.filter((student) => [student.studentId, student.fullName, student.email].some((value) => String(value || '').toLowerCase().includes(search)))
  }
  return result
}

function reportStudents(records) {
  const active = records.filter((student) => student.status === 'Active').length
  const inactive = records.filter((student) => student.status === 'Inactive').length
  const departments = groupCount(records, (student) => getDepartmentName(student.department))
  const semesters = groupCount(records, (student) => `Semester ${student.semester}`)
  return {
    type: 'students',
    summary: [
      { label: 'Students in report', value: records.length },
      { label: 'Active', value: active },
      { label: 'Inactive', value: inactive },
      { label: 'Departments represented', value: new Set(records.map((student) => student.department)).size },
    ],
    charts: [
      { title: 'Student strength by department', format: 'count', items: departments },
      { title: 'Students by semester', format: 'count', items: semesters },
    ],
    columns: [
      { key: 'studentId', label: 'Student ID' }, { key: 'fullName', label: 'Student name' },
      { key: 'departmentName', label: 'Department' }, { key: 'program', label: 'Program' },
      { key: 'semester', label: 'Semester' }, { key: 'status', label: 'Status' }, { key: 'enrollmentDate', label: 'Enrollment date' },
    ],
    rows: records.map((student) => ({
      studentId: student.studentId, fullName: student.fullName, email: student.email,
      department: student.department, departmentName: getDepartmentName(student.department),
      program: student.program, semester: student.semester, status: student.status, enrollmentDate: student.enrollmentDate,
    })),
  }
}

function reportAttendance(records, selectedStudents, query) {
  const studentById = new Map(selectedStudents.map((student) => [student.studentId, student]))
  const matchingRecords = records.filter((record) => studentById.has(record.studentId)
    && (!query.subject || record.subject.toLowerCase().includes(String(query.subject).trim().toLowerCase()))
    && dateMatches(record.date, query.fromDate, query.toDate))
  const studentRecords = matchingRecords.filter((record) => !query.status || record.status === query.status)
  const validRecords = matchingRecords.filter((record) => attendanceStatuses.has(record.status))
  const attended = validRecords.filter(isAttendedAttendance).length
  const byStudent = new Map()
  for (const record of validRecords) {
    const summary = byStudent.get(record.studentId) || { total: 0, attended: 0 }
    summary.total += 1
    if (isAttendedAttendance(record)) summary.attended += 1
    byStudent.set(record.studentId, summary)
  }
  const threshold = query.threshold === undefined ? 75 : Number(query.threshold)
  const lowAttendance = [...byStudent].flatMap(([studentId, summary]) => {
    const percentage = (summary.attended / summary.total) * 100
    const student = studentById.get(studentId)
    return percentage < threshold ? [{ studentId, fullName: student.fullName, department: getDepartmentName(student.department), semester: student.semester, attended: summary.attended, total: summary.total, percentage }] : []
  }).sort((a, b) => a.percentage - b.percentage)
  const departments = new Map()
  for (const record of validRecords) {
    const label = getDepartmentName(studentById.get(record.studentId).department)
    const current = departments.get(label) || { total: 0, attended: 0 }
    current.total += 1
    if (isAttendedAttendance(record)) current.attended += 1
    departments.set(label, current)
  }
  const departmentItems = [...departments].map(([label, summary]) => ({ label, value: (summary.attended / summary.total) * 100, tone: 'bar-teal' }))
  const subjectGroups = new Map()
  for (const record of validRecords) {
    const subject = record.subject || 'Subject not specified'
    const current = subjectGroups.get(subject) || { total: 0, attended: 0 }
    current.total += 1
    if (isAttendedAttendance(record)) current.attended += 1
    subjectGroups.set(subject, current)
  }
  const trends = groupCount(validRecords, (record) => record.date).map((item) => ({ ...item, tone: 'bar-teal' }))
  return {
    type: 'attendance',
    summary: [
      { label: 'Overall attendance', value: validRecords.length ? formatPercent((attended / validRecords.length) * 100) : 'No data', detail: `${attended} attended of ${validRecords.length} valid entries` },
      { label: 'Recorded entries', value: validRecords.length },
      { label: `Below ${threshold}%`, value: lowAttendance.length },
      { label: 'Subjects represented', value: subjectGroups.size },
    ],
    charts: [
      { title: 'Attendance by department', format: 'percent', items: departmentItems },
      { title: 'Attendance by subject', format: 'percent', items: [...subjectGroups].map(([label, value]) => ({ label, value: value.total ? (value.attended / value.total) * 100 : 0, tone: 'bar-teal' })) },
      { title: 'Attendance trend by date', format: 'count', items: trends },
    ],
    columns: [
      { key: 'studentId', label: 'Student ID' }, { key: 'fullName', label: 'Student name' },
      { key: 'departmentName', label: 'Department' }, { key: 'semester', label: 'Semester' },
      { key: 'subject', label: 'Subject' }, { key: 'date', label: 'Date' }, { key: 'status', label: 'Status' },
    ],
    rows: studentRecords.map((record) => ({ ...record, fullName: studentById.get(record.studentId).fullName, departmentName: getDepartmentName(studentById.get(record.studentId).department), semester: studentById.get(record.studentId).semester })),
    lowAttendance,
    threshold,
    notices: query.status ? ['The status filter narrows report rows only. Attendance rates, trends and low-attendance checks use all valid attendance statuses.'] : [],
  }
}

function reportAcademic(records, selectedStudents, query) {
  const studentById = new Map(selectedStudents.map((student) => [student.studentId, student]))
  const selected = records.filter((record) => studentById.has(record.studentId)
    && (!query.subject || record.subject.toLowerCase().includes(String(query.subject).trim().toLowerCase()))
    && dateMatches(record.assessmentDate, query.fromDate, query.toDate))
  const valid = selected.flatMap((record) => {
    const score = getGradeScore(record)
    return score ? [{ ...record, resultPercentage: score.percentage, fullName: studentById.get(record.studentId).fullName, departmentName: getDepartmentName(studentById.get(record.studentId).department), semester: studentById.get(record.studentId).semester }] : []
  })
  const overall = weightedGrade(valid)
  const departmentPerformance = groupGradePerformance(valid, (record) => record.departmentName).map((item) => ({ ...item, tone: 'bar-indigo' }))
  const subjectPerformance = groupGradePerformance(valid, (record) => record.subject || 'Subject not specified').map((item) => ({ ...item, tone: 'bar-teal' }))
  const semesterPerformance = groupGradePerformance(valid, (record) => `Semester ${record.semester}`).map((item) => ({ ...item, tone: 'bar-indigo' }))
  const distribution = scoreBands.map((band) => ({ label: band.label, value: valid.filter((record) => record.resultPercentage >= band.minimum && record.resultPercentage < band.maximum).length, tone: 'bar-indigo' }))
  const studentGroups = new Map()
  for (const record of valid) {
    const current = studentGroups.get(record.studentId) || { studentId: record.studentId, fullName: record.fullName, department: record.departmentName, semester: record.semester, marks: 0, maximum: 0, assessments: 0 }
    current.marks += Number(record.marksObtained)
    current.maximum += Number(record.maxMarks)
    current.assessments += 1
    studentGroups.set(record.studentId, current)
  }
  const studentPerformance = [...studentGroups.values()].map((student) => ({ ...student, percentage: (student.marks / student.maximum) * 100 }))
    .sort((a, b) => a.percentage - b.percentage || a.fullName.localeCompare(b.fullName))
  return {
    type: 'academic',
    summary: [
      { label: 'Weighted academic performance', value: formatPercent(overall.percentage), detail: `${overall.count} valid assessments` },
      { label: 'Assessments in report', value: selected.length },
      { label: 'Valid marks', value: overall.count },
      { label: 'Subjects represented', value: new Set(valid.map((record) => record.subject)).size },
    ],
    charts: [
      { title: 'Subject-wise marks', format: 'percent', items: subjectPerformance },
      { title: 'Semester-wise results', format: 'percent', items: semesterPerformance },
      { title: 'Department academic comparison', format: 'percent', items: departmentPerformance },
      { title: 'Assessment percentage distribution', format: 'count', items: distribution },
    ],
    notices: [
      'Grade records contain numeric marks only. Assessment percentage bands are shown; letter-grade labels are not stored.',
      'Assessment records do not store a semester. Semester summaries use each student’s current profile semester.',
    ],
    studentPerformance,
    columns: [
      { key: 'studentId', label: 'Student ID' }, { key: 'fullName', label: 'Student name' },
      { key: 'departmentName', label: 'Department' }, { key: 'semester', label: 'Semester' },
      { key: 'subject', label: 'Subject' }, { key: 'assessment', label: 'Assessment' },
      { key: 'marksObtained', label: 'Marks obtained' }, { key: 'maxMarks', label: 'Maximum marks' },
      { key: 'resultPercentage', label: 'Result (%)' }, { key: 'assessmentDate', label: 'Assessment date' },
    ],
    rows: valid,
  }
}

function computedFee(fee) {
  const totalAmount = Number(fee.totalAmount)
  const paidAmount = Number(fee.paidAmount)
  const balance = Math.max(0, totalAmount - paidAmount)
  const status = paidAmount >= totalAmount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending'
  return { ...fee, totalAmount, paidAmount, balance, status }
}

function reportFees(records, selectedStudents, query) {
  const studentById = new Map(selectedStudents.map((student) => [student.studentId, student]))
  const selected = records.map(computedFee).filter((record) => studentById.has(record.studentId)
    && (!query.status || record.status === query.status)
    && dateMatches(record.dueDate, query.fromDate, query.toDate))
  const total = selected.reduce((sum, fee) => sum + fee.totalAmount, 0)
  const paid = selected.reduce((sum, fee) => sum + fee.paidAmount, 0)
  const pending = selected.reduce((sum, fee) => sum + fee.balance, 0)
  const byDepartment = new Map()
  for (const fee of selected) {
    const label = getDepartmentName(studentById.get(fee.studentId).department)
    const current = byDepartment.get(label) || { total: 0, paid: 0, pending: 0 }
    current.total += fee.totalAmount
    current.paid += fee.paidAmount
    current.pending += fee.balance
    byDepartment.set(label, current)
  }
  const departments = [...byDepartment].map(([label, amounts]) => ({ label, value: amounts.pending, detail: `Paid ${amounts.paid} of ${amounts.total}` }))
  return {
    type: 'fees',
    summary: [
      { label: 'Total fee amount', value: total }, { label: 'Paid amount', value: paid },
      { label: 'Pending amount', value: pending }, { label: 'Fee records', value: selected.length },
    ],
    charts: [
      { title: 'Pending fees by department', format: 'amount', items: departments.map((item) => ({ ...item, tone: 'bar-amber' })) },
      { title: 'Fee status', format: 'count', items: ['Paid', 'Partial', 'Pending'].map((label) => ({ label, value: selected.filter((fee) => fee.status === label).length, tone: `bar-${label.toLowerCase()}` })) },
    ],
    departmentSummaries: [...byDepartment].map(([department, amounts]) => ({ department, ...amounts, records: selected.filter((fee) => getDepartmentName(studentById.get(fee.studentId).department) === department).length })),
    columns: [
      { key: 'studentId', label: 'Student ID' }, { key: 'fullName', label: 'Student name' },
      { key: 'departmentName', label: 'Department' }, { key: 'semester', label: 'Semester' },
      { key: 'academicYear', label: 'Academic year' }, { key: 'totalAmount', label: 'Total fee' },
      { key: 'paidAmount', label: 'Paid amount' }, { key: 'balance', label: 'Pending amount' },
      { key: 'status', label: 'Status' }, { key: 'dueDate', label: 'Due date' },
    ],
    rows: selected.map((record) => ({ ...record, fullName: studentById.get(record.studentId).fullName, departmentName: getDepartmentName(studentById.get(record.studentId).department), semester: studentById.get(record.studentId).semester })),
  }
}

function reportLeave(records, selectedStudents, query) {
  const studentById = new Map(selectedStudents.map((student) => [student.studentId, student]))
  const selected = records.filter((record) => studentById.has(record.studentId)
    && (!query.status || record.status === query.status)
    && dateMatches(record.startDate, query.fromDate, query.toDate))
  const byDepartment = new Map()
  for (const record of selected) {
    const label = getDepartmentName(studentById.get(record.studentId).department)
    const current = byDepartment.get(label) || { total: 0, pending: 0, approved: 0, rejected: 0 }
    current.total += 1
    current[record.status.toLowerCase()] += 1
    byDepartment.set(label, current)
  }
  const counts = Object.fromEntries([...leaveStatuses].map((status) => [status, selected.filter((record) => record.status === status).length]))
  return {
    type: 'leave',
    summary: [
      { label: 'Total requests', value: selected.length }, { label: 'Pending', value: counts.Pending },
      { label: 'Approved', value: counts.Approved }, { label: 'Rejected', value: counts.Rejected },
    ],
    charts: [
      { title: 'Leave request status', format: 'count', items: [...leaveStatuses].map((label) => ({ label, value: counts[label], tone: `bar-${label.toLowerCase()}` })) },
      { title: 'Requests by department', format: 'count', items: [...byDepartment].map(([label, value]) => ({ label, value: value.total })) },
    ],
    departmentSummaries: [...byDepartment].map(([department, summary]) => ({ department, ...summary })),
    columns: [
      { key: 'studentId', label: 'Student ID' }, { key: 'fullName', label: 'Student name' },
      { key: 'departmentName', label: 'Department' }, { key: 'semester', label: 'Semester' },
      { key: 'startDate', label: 'Start date' }, { key: 'endDate', label: 'End date' },
      { key: 'reason', label: 'Reason' }, { key: 'submittedAt', label: 'Submitted' },
      { key: 'status', label: 'Status' }, { key: 'reviewComment', label: 'Review comment' },
    ],
    rows: selected.map((record) => ({ ...record, fullName: studentById.get(record.studentId).fullName, departmentName: getDepartmentName(studentById.get(record.studentId).department), semester: studentById.get(record.studentId).semester })),
  }
}

function reportPersonal(scope, query) {
  const student = students.find((record) => record.studentId === scope.studentId)
  if (!student) return { type: 'personal', summary: [], charts: [], columns: [], rows: [] }
  const ownAttendance = attendance.filter((record) => record.studentId === student.studentId && dateMatches(record.date, query.fromDate, query.toDate))
  const validAttendance = ownAttendance.filter((record) => attendanceStatuses.has(record.status))
  const ownGrades = grades.filter((record) => record.studentId === student.studentId && dateMatches(record.assessmentDate, query.fromDate, query.toDate))
  const academic = weightedGrade(ownGrades)
  const ownFees = fees.filter((record) => record.studentId === student.studentId && dateMatches(record.dueDate, query.fromDate, query.toDate)).map(computedFee)
  const ownLeave = leaveRequests.filter((record) => record.studentId === student.studentId && dateMatches(record.startDate, query.fromDate, query.toDate))
  const attended = validAttendance.filter(isAttendedAttendance).length
  const rows = [
    ...ownAttendance.map((record) => ({ date: record.date, type: 'Attendance', subject: record.subject, details: record.status, status: record.status })),
    ...ownGrades.map((record) => { const score = getGradeScore(record); return { date: record.assessmentDate, type: 'Assessment', subject: `${record.subject} · ${record.assessment}`, details: score ? `${score.marks} / ${score.maximum}` : 'Marks unavailable', status: score ? formatPercent(score.percentage) : 'Unavailable' } }),
    ...ownFees.map((record) => ({ date: record.dueDate, type: 'Fee record', subject: record.academicYear, details: `Total ${record.totalAmount}; paid ${record.paidAmount}; pending ${record.balance}`, status: record.status })),
    ...ownLeave.map((record) => ({ date: record.submittedAt, type: 'Leave request', subject: `${record.startDate} to ${record.endDate}`, details: record.reason, status: record.status })),
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)))
  return {
    type: 'personal',
    student: { studentId: student.studentId, fullName: student.fullName, department: getDepartmentName(student.department), semester: student.semester },
    summary: [
      { label: 'Attendance', value: validAttendance.length ? formatPercent((attended / validAttendance.length) * 100) : 'No data' },
      { label: 'Academic performance', value: formatPercent(academic.percentage) },
      { label: 'Pending fees', value: ownFees.reduce((sum, fee) => sum + fee.balance, 0) },
      { label: 'Pending leave requests', value: ownLeave.filter((record) => record.status === 'Pending').length },
    ],
    charts: [],
    notices: ['The date range uses each record’s available date: attendance date, assessment date, fee due date or leave start date.'],
    columns: [{ key: 'date', label: 'Date' }, { key: 'type', label: 'Record type' }, { key: 'subject', label: 'Subject or period' }, { key: 'details', label: 'Details' }, { key: 'status', label: 'Status or result' }],
    rows,
  }
}

router.get('/reports/hods', requireRoles('dean'), (_request, response) => response.json({ data: listHodAccounts() }))

router.get('/reports/:type', (request, response) => {
  const { type } = request.params
  if (!reportTypes.has(type)) return sendError(response, 404, 'Report type not found.')
  const scope = filterScope(request, response)
  if (scope.error) return scope.error
  const filterError = validateFilters(type, request.query || {}, response)
  if (filterError) return filterError

  const query = request.query || {}
  const selectedStudents = getScopedStudents(scope, query)
  const ids = new Set(selectedStudents.map((student) => student.studentId))
  let report
  if (type === 'students') {
    const enrolled = selectedStudents.filter((student) => dateMatches(student.enrollmentDate, query.fromDate, query.toDate))
    report = reportStudents(enrolled)
  } else if (type === 'attendance') {
    report = reportAttendance(attendance, selectedStudents, query)
  } else if (type === 'academic') {
    report = reportAcademic(grades, selectedStudents, query)
  } else if (type === 'fees') {
    if (!['admin', 'dean'].includes(scope.role)) return sendError(response, 403, 'This role cannot access fee reports.')
    report = reportFees(fees, selectedStudents, query)
  } else if (type === 'leave') {
    if (!['admin', 'dean'].includes(scope.role)) return sendError(response, 403, 'This role cannot access leave reports.')
    report = reportLeave(leaveRequests, selectedStudents, query)
  } else {
    if (scope.role !== 'student') return sendError(response, 403, 'Personal reports are reserved for student accounts.')
    report = reportPersonal(scope, query)
  }

  return response.json({ data: {
    ...report,
    generatedAt: new Date().toISOString(),
    scope: { role: scope.role, department: scope.department, studentId: scope.studentId },
    filters: { department: scope.department || query.department || '', semester: query.semester || '', subject: query.subject || '', fromDate: query.fromDate || '', toDate: query.toDate || '', status: query.status || '' },
    scopedStudentCount: ids.size,
  } })
})

export default router
