import { apiRequest, jsonBody, queryString } from './apiClient.js'

const URL = '/api/attendance'

export function getAttendance(filters) {
  return apiRequest(`${URL}${queryString(filters)}`)
}

export function getStudentAttendance(studentId) {
  return apiRequest(`/api/students/${encodeURIComponent(studentId)}/attendance`)
}

export function createAttendance(record) {
  return apiRequest(URL, { method: 'POST', ...jsonBody(record) })
}

export function updateAttendance(id, record) {
  return apiRequest(`${URL}/${encodeURIComponent(id)}`, { method: 'PUT', ...jsonBody(record) })
}

export function deleteAttendance(id) {
  return apiRequest(`${URL}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
