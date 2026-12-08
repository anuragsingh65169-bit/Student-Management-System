import { apiRequest, clearAuthToken, hasAuthToken, jsonBody, saveAuthToken } from './apiClient.js'

export async function loginWithDemoAccount(userId, password) {
  const result = await apiRequest('/api/auth/login', { method: 'POST', ...jsonBody({ userId, password }) })
  saveAuthToken(result.token)
  return result.user
}

export async function getCurrentUser() {
  if (!hasAuthToken()) return null
  const result = await apiRequest('/api/auth/session')
  return result.user
}

export async function logoutDemoAccount() {
  try {
    if (hasAuthToken()) await apiRequest('/api/auth/logout', { method: 'POST' })
  } finally {
    clearAuthToken()
  }
}
