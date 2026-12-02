import axios from 'axios'
import { AUTH_UNAUTHORIZED_EVENT, clearAuthSession, getAuthToken } from './authStorage'

/** Laisser VITE_API_URL vide = mode démonstration : aucune requête réseau, données locales. */
export const API_URL = import.meta.env.VITE_API_URL || ''
export const IS_DEMO = !API_URL

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = getAuthToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err.response?.status
    if (status === 401) {
      clearAuthSession()
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
    }
    const statusMessages = {
      403: 'Accès refusé : vous n’avez pas les autorisations nécessaires.',
      404: 'La ressource demandée est introuvable.',
      500: 'Le serveur a rencontré une erreur. Réessayez dans un instant.',
    }
    const message = err.response?.data?.message
      || statusMessages[status]
      || (status ? `La requête a échoué (HTTP ${status}).` : 'Le serveur est injoignable. Réessayez dans un instant.')
    const error = new Error(message)
    error.status = status
    error.errors = err.response?.data?.errors
    return Promise.reject(error)
  },
)

/** Simule une réponse serveur en mode démonstration. */
export const demo = (value, ms = 500) =>
  new Promise((resolve) => setTimeout(() => resolve(value === undefined ? undefined : structuredClone(value)), ms))
