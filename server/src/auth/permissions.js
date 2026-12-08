export const PERMISSIONS = Object.freeze(['VIEW', 'CREATE', 'EDIT', 'DELETE', 'APPROVE', 'MANAGE_USERS', 'MANAGE_PERMISSIONS'])

export const ROLE_PERMISSIONS = Object.freeze({
  dean: Object.freeze([...PERMISSIONS]),
  hod: Object.freeze(['VIEW', 'CREATE', 'EDIT', 'DELETE', 'MANAGE_USERS', 'MANAGE_PERMISSIONS']),
  admin: Object.freeze(['VIEW', 'CREATE', 'EDIT', 'DELETE', 'APPROVE']),
  student: Object.freeze(['VIEW', 'CREATE', 'EDIT']),
})

export function hasPermission(user, permission) {
  return Boolean(user?.active !== false && (user?.permissions || ROLE_PERMISSIONS[user?.role] || []).includes(permission))
}

export function requirePermission(permission) {
  return (request, response, next) => hasPermission(request.auth, permission)
    ? next()
    : response.status(403).json({ error: { message: `Permission denied: ${permission}.` } })
}
