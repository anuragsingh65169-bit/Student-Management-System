import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { findAccount, publicAccount } from './accounts.js'

const sessionDurationMs = 8 * 60 * 60 * 1000
const signingSecret = process.env.SMSS_SESSION_SECRET || randomBytes(32).toString('hex')
const sessions = new Map()

function sign(value) {
  return createHmac('sha256', signingSecret).update(value).digest('base64url')
}

export function createSession(user) {
  const sessionId = randomBytes(24).toString('base64url')
  const expiresAt = Date.now() + sessionDurationMs
  sessions.set(sessionId, { userId: user.userId, expiresAt })
  const payload = Buffer.from(JSON.stringify({ sid: sessionId, exp: expiresAt })).toString('base64url')
  return { token: `${payload}.${sign(payload)}`, user, expiresAt: new Date(expiresAt).toISOString() }
}

export function readSessionToken(token) {
  if (typeof token !== 'string') return null
  const [payload, signature, ...extra] = token.split('.')
  if (!payload || !signature || extra.length) return null
  const expected = Buffer.from(sign(payload))
  const supplied = Buffer.from(signature)
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null

  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    const session = sessions.get(claims.sid)
    if (!session || claims.exp !== session.expiresAt || Date.now() >= session.expiresAt) {
      sessions.delete(claims.sid)
      return null
    }
    const account = findAccount(session.userId)
    if (!account || account.active === false) {
      sessions.delete(claims.sid)
      return null
    }
    return { sessionId: claims.sid, user: publicAccount(account) }
  } catch {
    return null
  }
}

export function revokeSession(sessionId) {
  if (sessionId) sessions.delete(sessionId)
}

export function revokeUserSessions(userId) {
  for (const [sessionId, session] of sessions) {
    if (session.userId === userId) sessions.delete(sessionId)
  }
}
