import { apiRequest, jsonBody, queryString } from './apiClient.js'

const URL = '/api/grades'

export function getGrades(filters) {
  return apiRequest(`${URL}${queryString(filters)}`)
}

export function getStudentGrades(studentId) {
  return apiRequest(`/api/students/${encodeURIComponent(studentId)}/grades`)
}

export function createGrade(record) {
  return apiRequest(URL, { method: 'POST', ...jsonBody(record) })
}

export function updateGrade(id, record) {
  return apiRequest(`${URL}/${encodeURIComponent(id)}`, { method: 'PUT', ...jsonBody(record) })
}

export function deleteGrade(id) {
  return apiRequest(`${URL}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
