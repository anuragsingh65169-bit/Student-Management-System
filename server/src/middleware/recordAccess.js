import { findStudent } from '../utils/api.js'

export function canReadStudent(auth, studentId) {
  if (auth?.role === 'dean' || (auth?.role === 'admin' && !auth.department)) return true
  const student = findStudent(studentId)
  if (!student) return false
  if ((auth?.role === 'hod' || auth?.role === 'admin') && auth.department) return student.department === auth.department
  if (auth?.role === 'student') return student.studentId === auth.studentId
  return false
}

export function requireStudentScope(request, response, studentId) {
  if (canReadStudent(request.auth, studentId)) return true
  response.status(403).json({ error: { message: 'You are not authorized to access records for this student.' } })
  return false
}

export function requireScopedQuery(request, response) {
  const { studentId, department } = request.query
  if (studentId && !requireStudentScope(request, response, String(studentId))) return false
  if (department) {
    if (['hod', 'admin'].includes(request.auth.role) && request.auth.department && department !== request.auth.department) {
      response.status(403).json({ error: { message: 'You are not authorized to access another department.' } })
      return false
    }
    if (request.auth.role === 'student') {
      response.status(403).json({ error: { message: 'Department filters are not available to student accounts.' } })
      return false
    }
  }
  return true
}

export function filterRecordsForRole(records, auth) {
  if (auth?.role === 'dean' || (auth?.role === 'admin' && !auth.department)) return records
  return records.filter((record) => canReadStudent(auth, record.studentId))
}
