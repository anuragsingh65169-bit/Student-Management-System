import { readSessionToken } from '../auth/sessions.js'

export function authenticate(request, response, next) {
  const authorization = request.get('authorization') || ''
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  const session = match ? readSessionToken(match[1]) : null
  if (!session) return response.status(401).json({ error: { message: 'Authentication required. Sign in and try again.' } })
  request.auth = session.user
  request.sessionId = session.sessionId
  return next()
}

export function requireRoles(...roles) {
  return (request, response, next) => {
    if (!roles.includes(request.auth?.role)) {
      return response.status(403).json({ error: { message: 'You are not authorized to perform this action.' } })
    }
    return next()
  }
}
