export const AUTH_STORAGE_KEY = 'adossa-gadao.auth'
export const AUTH_UNAUTHORIZED_EVENT = 'adossa-gadao:unauthorized'

export function readAuthSession() {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY)
  if (!raw) return null

  try {
    const session = JSON.parse(raw)
    if (
      typeof session?.token === 'string'
      && session.token
      && session.user
      && typeof session.user === 'object'
      && !Array.isArray(session.user)
    ) {
      return session
    }
  } catch (error) {
    console.warn('La session enregistrée est illisible et sera supprimée.', error)
  }

  localStorage.removeItem(AUTH_STORAGE_KEY)
  return null
}

export const getAuthToken = () => readAuthSession()?.token || null

export function saveAuthSession(session) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY)
}
