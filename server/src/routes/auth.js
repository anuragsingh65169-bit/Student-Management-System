import { Router } from 'express'
import { findAccount, publicAccount, verifyPassword } from '../auth/accounts.js'
import { createSession, revokeSession } from '../auth/sessions.js'
import { authenticate } from '../middleware/authentication.js'
import { requirePermission } from '../auth/permissions.js'

const router = Router()

router.post('/auth/login', (request, response) => {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
  const account = findAccount(body.userId)
  if (!account || account.active === false || !verifyPassword(account, body.password)) {
    return response.status(401).json({ error: { message: 'The user ID or password is incorrect.' } })
  }
  const session = createSession(publicAccount(account))
  return response.json({ data: { token: session.token, expiresAt: session.expiresAt, user: session.user } })
})

router.get('/auth/session', authenticate, requirePermission('VIEW'), (request, response) => response.json({ data: { user: request.auth } }))

router.post('/auth/logout', authenticate, (request, response) => {
  revokeSession(request.sessionId)
  return response.json({ data: { loggedOut: true } })
})

export default router
