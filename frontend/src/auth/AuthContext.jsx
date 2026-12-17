import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { fetchAuthStatus, obtainToken } from '../api/authApi.js'
import { ApiError } from '../api/errors.js'
import { clearTokens, getAccessToken, setTokens } from './tokenStorage.js'

/**
 * @typedef {{ userId: number, username: string }} AuthUser
 */

/**
 * @typedef {object} AuthContextValue
 * @property {AuthUser | null} user
 * @property {boolean} isAuthenticated
 * @property {boolean} isLoading
 * @property {string | null} error
 * @property {(credentials: { username: string, password: string }) => Promise<void>} login
 * @property {() => void} logout
 * @property {() => Promise<void>} refreshSession
 */

const AuthContext = createContext(/** @type {AuthContextValue | null} */ (null))

export function AuthProvider({ children }) {
  const [user, setUser] = useState(/** @type {AuthUser | null} */ (null))
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const refreshSession = useCallback(async () => {
    const token = getAccessToken()
    if (!token) {
      setUser(null)
      return
    }
    try {
      const status = await fetchAuthStatus()
      setUser({ userId: status.user_id, username: status.username })
      setError(null)
    } catch (err) {
      setUser(null)
      if (err instanceof ApiError && err.status === 401) {
        clearTokens()
      }
      throw err
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      try {
        await refreshSession()
      } catch {
        if (!cancelled) {
          setUser(null)
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }
    bootstrap()
    return () => {
      cancelled = true
    }
  }, [refreshSession])

  const login = useCallback(async (credentials) => {
    setError(null)
    setIsLoading(true)
    try {
      const tokens = await obtainToken(credentials)
      setTokens({ access: tokens.access, refresh: tokens.refresh })
      const status = await fetchAuthStatus()
      setUser({ userId: status.user_id, username: status.username })
    } catch (err) {
      clearTokens()
      setUser(null)
      const message =
        err instanceof ApiError ? err.detail : 'Unable to sign in. Please try again.'
      setError(message)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    clearTokens()
    setUser(null)
    setError(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      error,
      login,
      logout,
      refreshSession,
    }),
    [user, isLoading, error, login, logout, refreshSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}