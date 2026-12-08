import { apiRequest, queryString } from './apiClient.js'

export function getHodAccounts() {
  return apiRequest('/api/reports/hods')
}

export function getReport(type, filters = {}) {
  return apiRequest(`/api/reports/${encodeURIComponent(type)}${queryString(filters)}`)
}
