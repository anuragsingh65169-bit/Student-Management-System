import { DEPARTMENTS, INITIAL_DEPARTMENTS, getDepartmentName } from '../../../shared/departmentCatalog.mjs'
import { isAttendedAttendance, ATTENDANCE_THRESHOLD_PERCENT } from './attendanceAnalytics.js'
import { getGradeScore } from './recordMetrics.js'

function weightedGrade(records) {
  const valid = records.map(getGradeScore).filter(Boolean)
  const marks = valid.reduce((sum, grade) => sum + grade.marks, 0)
  const maximum = valid.reduce((sum, grade) => sum + grade.maximum, 0)
  return { count: valid.length, marks, maximum, percentage: maximum ? (marks / maximum) * 100 : null }
}

function attendanceRate(records) {
  return records.length ? (records.filter(isAttendedAttendance).length / records.length) * 100 : null
}

export function calculateDepartmentAnalytics(students, attendance, grades) {
  const departments = DEPARTMENTS.filter((department) => department.legacy
    ? students.some((student) => student.department === department.code)
    : true)

  return departments.map((department) => {
    const departmentStudents = students.filter((student) => student.department === department.code)
    const studentIds = new Set(departmentStudents.map((student) => student.studentId))
    const departmentAttendance = attendance.filter((record) => studentIds.has(record.studentId))
    const departmentGrades = grades.filter((record) => studentIds.has(record.studentId))
    return {
      ...department,
      label: `${getDepartmentName(department.code)}${department.legacy ? ' (legacy)' : ''}`,
      students: departmentStudents.length,
      attendanceCount: departmentAttendance.length,
      attendancePercentage: attendanceRate(departmentAttendance),
      grades: weightedGrade(departmentGrades),
    }
  })
}

export function calculateStudentAcademicSummaries(students, attendance, grades) {
  return students.map((student) => {
    const studentAttendance = attendance.filter((record) => record.studentId === student.studentId)
    const studentGrades = grades.filter((record) => record.studentId === student.studentId)
    return {
      ...student,
      attendanceCount: studentAttendance.length,
      attendancePercentage: attendanceRate(studentAttendance),
      gradeSummary: weightedGrade(studentGrades),
      attendanceRecords: studentAttendance,
      gradeRecords: studentGrades,
    }
  })
}

export function calculateAttendanceSubjects(records) {
  const subjects = new Map()
  for (const record of records) {
    const name = String(record.subject || '').trim() || 'Subject not specified'
    const summary = subjects.get(name) || { subject: name, total: 0, attended: 0 }
    summary.total += 1
    if (isAttendedAttendance(record)) summary.attended += 1
    subjects.set(name, summary)
  }
  return [...subjects.values()].map((subject) => ({
    ...subject,
    percentage: subject.total ? (subject.attended / subject.total) * 100 : null,
  })).sort((first, second) => first.subject.localeCompare(second.subject))
}

export function calculateGradeSubjects(records) {
  const subjects = new Map()
  for (const record of records) {
    const grade = getGradeScore(record)
    if (!grade) continue
    const name = String(record.subject || '').trim() || 'Subject not specified'
    const summary = subjects.get(name) || { subject: name, assessments: 0, marks: 0, maximum: 0 }
    summary.assessments += 1
    summary.marks += grade.marks
    summary.maximum += grade.maximum
    subjects.set(name, summary)
  }
  return [...subjects.values()].map((subject) => ({
    ...subject,
    percentage: subject.maximum ? (subject.marks / subject.maximum) * 100 : null,
  })).sort((first, second) => first.subject.localeCompare(second.subject))
}

export function calculateDashboardOverview(students, attendance, grades) {
  const validAttendance = attendance.filter((record) => ['Present', 'Late', 'Absent'].includes(record.status))
  const attended = validAttendance.filter(isAttendedAttendance).length
  const academic = weightedGrade(grades)
  return {
    totalStudents: students.length,
    totalDepartments: INITIAL_DEPARTMENTS.length,
    attendanceCount: validAttendance.length,
    attendancePercentage: validAttendance.length ? (attended / validAttendance.length) * 100 : null,
    academic,
    lowAttendanceCount: calculateStudentAcademicSummaries(students, attendance, grades)
      .filter((student) => student.attendancePercentage !== null && student.attendancePercentage < ATTENDANCE_THRESHOLD_PERCENT).length,
  }
}
