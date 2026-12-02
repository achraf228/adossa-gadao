import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearAuthSession,
  readAuthSession,
  saveAuthSession,
} from '../services/authStorage'

export const AuthContext = createContext(null)

function getUserFromResponse(payload) {
  const user = payload?.data?.user ?? payload?.user ?? payload?.data ?? payload
  if (!user || typeof user !== 'object' || Array.isArray(user)) {
    throw new Error('La réponse de /auth/me ne contient pas de profil utilisateur valide.')
  }
  return user
}

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [session, setSession] = useState(() => readAuthSession())
  const [isLoading, setIsLoading] = useState(() => Boolean(readAuthSession()?.token))

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const handleUnauthorized = () => {
      clearAuthSession()
      if (active) {
        setSession(null)
        setIsLoading(false)
        navigate('/connexion', { replace: true })
      }
    }

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)

    const storedSession = readAuthSession()
    if (!storedSession?.token) {
      setSession(null)
      setIsLoading(false)
      return () => {
        active = false
        controller.abort()
        window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
      }
    }

    setIsLoading(true)
    api.get('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        const nextSession = { token: storedSession.token, user: getUserFromResponse(data) }
        saveAuthSession(nextSession)
        if (active) setSession(nextSession)
      })
      .catch((error) => {
        if (active && error.code !== 'ERR_CANCELED' && error.status !== 401) {
          console.error('Impossible de recharger la session utilisateur.', error)
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
      controller.abort()
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    }
  }, [navigate])

  const login = useCallback(async (credentials) => {
    const { data: response } = await api.post('/auth/login', credentials)
    const token = response?.data?.token
    const user = response?.data?.user
    if (typeof token !== 'string' || !token || !user || typeof user !== 'object' || Array.isArray(user)) {
      throw new Error('La réponse de /auth/login ne contient pas de token et de profil utilisateur valides.')
    }

    const nextSession = { token, user }
    saveAuthSession(nextSession)
    setSession(nextSession)
    return user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      clearAuthSession()
      setSession(null)
      setIsLoading(false)
      navigate('/connexion', { replace: true })
    }
  }, [navigate])

  const value = useMemo(() => ({
    login,
    logout,
    user: session?.user ?? null,
    token: session?.token ?? null,
    isAdmin: session?.user?.role === 'admin',
    isLoading,
  }), [login, logout, session, isLoading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans un AuthProvider.')
  return context
}
