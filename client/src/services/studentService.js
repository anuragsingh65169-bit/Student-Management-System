import { apiRequest, jsonBody } from './apiClient.js'

const STUDENTS_URL = '/api/students'

export function getStudents() {
  return apiRequest(STUDENTS_URL)
}

export function getStudent(studentId) {
  return apiRequest(`${STUDENTS_URL}/${encodeURIComponent(studentId)}`)
}

export function createStudent(student) {
  return apiRequest(STUDENTS_URL, { method: 'POST', ...jsonBody(student) })
}

export function updateStudent(studentId, student) {
  return apiRequest(`${STUDENTS_URL}/${encodeURIComponent(studentId)}`, { method: 'PUT', ...jsonBody(student) })
}

export function deleteStudent(studentId) {
  return apiRequest(`${STUDENTS_URL}/${encodeURIComponent(studentId)}`, { method: 'DELETE' })
}

export function updateMyContactDetails(details) {
  return apiRequest(`${STUDENTS_URL}/me/profile`, { method: 'PATCH', ...jsonBody(details) })
}
