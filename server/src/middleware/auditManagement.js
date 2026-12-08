import { auditLogs } from '../../data/mockData.js'
import { attendance, fees, grades, leaveRequests, students } from '../../data/mockData.js'
import { findAccount } from '../auth/accounts.js'

const SECRET_KEYS = /password|hash|salt|token|secret/i
function apiPath(request) {
  return String(request.originalUrl || request.path || '').split('?')[0].replace(/^\/api(?=\/|$)/, '')
}
function safeValue(value) {
  if (Array.isArray(value)) return value.map(safeValue)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).filter(([key]) => !SECRET_KEYS.test(key)).map(([key, item]) => [key, safeValue(item)]))
}
function priorValue(request) {
  const parts = apiPath(request).split('/').filter(Boolean)
  const id = request.params?.userId || request.params?.id || request.params?.studentId || parts[1]
  const resource = parts[0] === 'students' && parts[2] ? parts[2] : parts[0]
  if (parts[0] === 'students' && parts[1] === 'me') return safeValue(students.find((row) => row.studentId === request.auth?.studentId) || null)
  if (resource === 'users') return safeValue(findAccount(id) ? { userId: findAccount(id).userId, role: findAccount(id).role, department: findAccount(id).department, active: findAccount(id).active, displayName: findAccount(id).displayName } : null)
  const lists = { students, attendance, grades, fees, 'leave-requests': leaveRequests }
  const row = lists[resource]?.find((record) => record.studentId === id || record.id === id)
  return safeValue(row || null)
}

export function auditManagement(request, response, next) {
  if (request.method === 'GET' || apiPath(request).startsWith('/auth/')) return next()
  const originalJson = response.json.bind(response)
  const previous = priorValue(request)
  let logged = false
  response.json = (payload) => {
    if (!logged) {
      logged = true
      const status = response.statusCode || response.code || 200
      const parts = apiPath(request).split('/').filter(Boolean)
      const target = request.params?.userId || request.params?.id || request.params?.studentId || (parts[1] === 'me' ? request.auth?.studentId : parts[1]) || payload?.data?.id || payload?.data?.studentId || payload?.data?.userId || null
      const resource = parts[0] === 'students' && parts[2] ? `students/${parts[2]}` : (parts[0] || 'api')
      auditLogs.unshift({
        id: `AUD${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
        at: new Date().toISOString(),
        actor: { userId: request.auth?.userId, displayName: request.auth?.displayName, role: request.auth?.role, department: request.auth?.department || null },
        operation: request.method,
        resource,
        recordId: target,
        department: request.auth?.department || payload?.data?.department || students.find((student) => student.studentId === (payload?.data?.studentId || request.body?.studentId))?.department || previous?.department || null,
        outcome: status < 400 ? 'Success' : 'Failure',
        httpStatus: status,
        previousValue: previous,
        updatedValue: safeValue(status < 400 ? payload?.data ?? null : { error: payload?.error?.message || 'Request failed' }),
      })
      if (auditLogs.length > 2000) auditLogs.length = 2000
    }
    return originalJson(payload)
  }
  return next()
}
