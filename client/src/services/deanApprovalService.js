import { apiRequest, jsonBody } from './apiClient.js'

const URL = '/api/dean-approvals'

export function getDeanApprovals() {
  return apiRequest(URL)
}

export function createDeanApprovalRequest(record) {
  return apiRequest(URL, { method: 'POST', ...jsonBody(record) })
}

export function reviewDeanApproval(id, status, remark = '') {
  return apiRequest(`${URL}/${encodeURIComponent(id)}/review`, { method: 'PATCH', ...jsonBody({ status, remark }) })
}
