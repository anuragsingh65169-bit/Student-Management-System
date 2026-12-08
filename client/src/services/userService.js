import { apiRequest, jsonBody } from './apiClient.js'

export const getManagedUsers = () => apiRequest('/api/users')
export const createManagedUser = (values) => apiRequest('/api/users', { method: 'POST', ...jsonBody(values) })
export const updateManagedUser = (userId, values) => apiRequest(`/api/users/${encodeURIComponent(userId)}`, { method: 'PATCH', ...jsonBody(values) })
export const updateManagedUserPermissions = (userId, permissions) => apiRequest(`/api/users/${encodeURIComponent(userId)}/permissions`, { method: 'PATCH', ...jsonBody({ permissions }) })
export const deactivateManagedUser = (userId) => apiRequest(`/api/users/${encodeURIComponent(userId)}`, { method: 'DELETE' })
export const getAuditLogs = () => apiRequest('/api/audit-logs')
