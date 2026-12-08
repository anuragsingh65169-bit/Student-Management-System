const inFlightGets = new Map()
export const AUTH_TOKEN_KEY = 'smss-auth-token'

function storedToken() {
  try { return sessionStorage.getItem(AUTH_TOKEN_KEY) } catch { return null }
}

export function apiRequest(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  if (method !== 'GET') return performRequest(url, options)

  const requestKey = `${storedToken() || 'anonymous'}:${url}`
  const existing = inFlightGets.get(requestKey)
  if (existing) return existing

  const request = performRequest(url, options)
  inFlightGets.set(requestKey, request)
  request.then(
    () => { if (inFlightGets.get(requestKey) === request) inFlightGets.delete(requestKey) },
    () => { if (inFlightGets.get(requestKey) === request) inFlightGets.delete(requestKey) },
  )
  return request
}

async function performRequest(url, options) {
  let response
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(storedToken() ? { Authorization: `Bearer ${storedToken()}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    const error = new Error('Could not connect to the service. Check that the backend is running and try again.')
    error.status = 0
    throw error
  }

  let body
  try {
    body = await response.json()
  } catch {
    body = null
  }

  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('smss:session-expired'))
    }
    const error = new Error(body?.error?.message || `The request failed (${response.status}).`)
    error.status = response.status
    error.fields = body?.error?.fields || {}
    throw error
  }

  return body?.data
}

export function queryString(filters = {}) {
  const query = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) query.set(key, String(value).trim())
  })
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

export function jsonBody(data) {
  return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}

export function saveAuthToken(token) {
  try { sessionStorage.setItem(AUTH_TOKEN_KEY, token) } catch {
    throw new Error('Browser session storage is unavailable. Enable it to keep your signed-in demo session.')
  }
}

export function clearAuthToken() {
  try { sessionStorage.removeItem(AUTH_TOKEN_KEY) } catch { /* Session state still clears in memory. */ }
}

export function hasAuthToken() {
  return Boolean(storedToken())
}
