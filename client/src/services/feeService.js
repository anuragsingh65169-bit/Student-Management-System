import { apiRequest, jsonBody, queryString } from './apiClient.js'

const URL = '/api/fees'

export function getFees(filters) {
  return apiRequest(`${URL}${queryString(filters)}`)
}

export function getStudentFees(studentId) {
  return apiRequest(`/api/students/${encodeURIComponent(studentId)}/fees`)
}

export function createFee(record) {
  return apiRequest(URL, { method: 'POST', ...jsonBody(record) })
}

export function updateFee(id, record) {
  return apiRequest(`${URL}/${encodeURIComponent(id)}`, { method: 'PUT', ...jsonBody(record) })
}

export function deleteFee(id) {
  return apiRequest(`${URL}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
