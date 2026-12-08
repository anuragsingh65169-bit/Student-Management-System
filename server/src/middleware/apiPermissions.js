import { hasPermission } from '../auth/permissions.js'

export function authorizeApiPermission(request, response, next) {
  const path = request.path
  if (path === '/auth/logout' || path === '/auth/session') return next()
  let permission = 'VIEW'
  if (path.startsWith('/users')) permission = path.endsWith('/permissions') ? 'MANAGE_PERMISSIONS' : request.method === 'GET' ? 'MANAGE_USERS' : 'MANAGE_USERS'
  else if (/\/review(?:\/|$)/.test(path)) permission = 'APPROVE'
  else if (request.method === 'POST') permission = 'CREATE'
  else if (['PUT', 'PATCH'].includes(request.method)) permission = 'EDIT'
  else if (request.method === 'DELETE') permission = 'DELETE'
  if (!hasPermission(request.auth, permission)) return response.status(403).json({ error: { message: `Permission denied: ${permission}.` } })
  return next()
}
