import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { clearAuthToken } from '../services/apiClient.js'
import { getCurrentUser, loginWithDemoAccount, logoutDemoAccount } from '../services/authService.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    const handleSessionExpired = () => {
      clearAuthToken()
      if (active) setUser(null)
    }
    window.addEventListener('smss:session-expired', handleSessionExpired)
    getCurrentUser()
      .then((currentUser) => { if (active) setUser(currentUser) })
      .catch(() => {
        clearAuthToken()
        if (active) setUser(null)
      })
      .finally(() => { if (active) setReady(true) })
    return () => {
      active = false
      window.removeEventListener('smss:session-expired', handleSessionExpired)
    }
  }, [])

  async function login(userId, password) {
    const authenticatedUser = await loginWithDemoAccount(userId, password)
    setUser(authenticatedUser)
    return authenticatedUser
  }

  async function logout() {
    try {
      await logoutDemoAccount()
    } catch {
      // Clear local state even if the demo API has already restarted.
    } finally {
      setUser(null)
    }
  }

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
