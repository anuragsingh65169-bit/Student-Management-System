import { apiRequest, jsonBody, queryString } from './apiClient.js'

const URL = '/api/leave-requests'

export function getLeaveRequests(filters) {
  return apiRequest(`${URL}${queryString(filters)}`)
}

export function getStudentLeaveRequests(studentId) {
  return apiRequest(`/api/students/${encodeURIComponent(studentId)}/leave-requests`)
}

export function createStudentLeaveRequest(studentId, request) {
  return apiRequest(URL, {
    method: 'POST',
    ...jsonBody({ ...request, studentId }),
  })
}

export function reviewLeaveRequest(id, status, reviewComment = '') {
  return apiRequest(`${URL}/${encodeURIComponent(id)}/review`, {
    method: 'PATCH',
    ...jsonBody({ status, reviewComment }),
  })
}

export function deleteLeaveRequest(id) {
  return apiRequest(`${URL}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
