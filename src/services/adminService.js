import { api, demo, IS_DEMO } from './api'
import { EDITIONS_DEMO } from '../data/editions'
import { CANDIDATURES_DEMO, MESSAGES_DEMO, MEMBERS_DEMO, NEWS_DEMO, SETTINGS_DEMO, VISITS_DEMO } from '../data/admin'
import { ARCHIVE_MEDIA } from '../data/archives'
import { CULTURE_SECTIONS } from '../data/site'

/* Base en mémoire (mode démonstration) : les modifications persistent le temps de la session,
   pour que le tableau de bord et les autres pages restent cohérents. Rechargement = remise à zéro. */
const db = {
  editions: structuredClone(EDITIONS_DEMO),
  candidatures: structuredClone(CANDIDATURES_DEMO),
  messages: structuredClone(MESSAGES_DEMO),
  members: structuredClone(MEMBERS_DEMO),
  news: structuredClone(NEWS_DEMO),
  media: structuredClone(ARCHIVE_MEDIA),
  settings: structuredClone(SETTINGS_DEMO),
  culture: structuredClone(CULTURE_SECTIONS),
}

function unwrap(response) {
  let payload = response?.data ?? response
  while (payload && typeof payload === 'object' && !Array.isArray(payload)
    && Object.prototype.hasOwnProperty.call(payload, 'data')
    && (Object.prototype.hasOwnProperty.call(payload, 'success')
      || Object.prototype.hasOwnProperty.call(payload, 'message'))) {
    payload = payload.data
  }
  return payload
}

function unwrapList(response) {
  let payload = response?.data ?? response
  let meta

  while (payload && typeof payload === 'object' && !Array.isArray(payload)
    && Object.prototype.hasOwnProperty.call(payload, 'data')) {
    if (payload.meta) meta = payload.meta
    payload = payload.data
  }

  if (!Array.isArray(payload)) {
    throw new Error('La réponse de l’API ne contient pas une liste valide.')
  }

  if (meta) Object.defineProperty(payload, 'meta', { value: meta, configurable: true })
  return payload
}

const requestData = (request) => request.then((response) => unwrap(response.data))
const list = (key, url) => (IS_DEMO ? demo(db[key], 350) : api.get(url).then(unwrapList))

function update(key, url, id, patch) {
  if (!IS_DEMO) return requestData(api.put(`${url}/${id}`, patch))
  db[key] = db[key].map((item) => (item.id === id ? { ...item, ...patch } : item))
  return demo(db[key].find((item) => item.id === id), 250)
}

function create(key, url, item) {
  if (!IS_DEMO) return requestData(api.post(url, item))
  const created = { id: `${key}-${Date.now()}`, ...item }
  db[key] = [created, ...db[key]]
  return demo(created, 250)
}

function remove(key, url, id) {
  if (!IS_DEMO) return requestData(api.delete(`${url}/${id}`))
  db[key] = db[key].filter((item) => item.id !== id)
  return demo({ id }, 250)
}

function normalizeCandidate(candidate) {
  if (candidate.status === 'approved') return { ...candidate, status: 'validated' }
  if (candidate.status === 'rejected') return { ...candidate, status: 'refused' }
  return candidate
}

export const getStats = async () => {
  if (IS_DEMO) {
    const [candidates, messages, members] = await Promise.all([
      demo(db.candidatures, 350),
      demo(db.messages, 350),
      demo(db.members, 350),
    ])
    return {
      pending: candidates.filter((item) => item.status === 'pending').length,
      unread: messages.filter((item) => !item.read).length,
      members: members.length,
      visits: VISITS_DEMO,
    }
  }

  const response = await api.get('/admin/dashboard')
  const data = unwrap(response.data)
  const stats = data?.stats ?? data
  return {
    ...stats,
    pending: stats.pending ?? stats.pending_candidates ?? stats.candidates_pending ?? stats.pending_candidates_count,
    unread: stats.unread ?? stats.unread_messages ?? stats.messages_unread ?? stats.unread_messages_count,
    members: stats.members ?? stats.users ?? stats.total_users ?? stats.total_members ?? stats.users_count,
    visits: stats.visits ?? stats.monthly_visits ?? stats.visits_this_month,
  }
}

export const getEditions = () => list('editions', '/admin/editions')
export const createEdition = (edition) => create('editions', '/admin/editions', edition)
export const saveEdition = (edition) => {
  const existing = db.editions.some((item) => item.id === edition.id)
  if (IS_DEMO && !existing) return create('editions', '/admin/editions', edition)
  if (edition.status === 'published') {
    if (IS_DEMO) return update('editions', '/admin/editions', edition.id, edition)
    return requestData(api.put(`/admin/editions/${edition.id}`, edition))
      .then(() => requestData(api.post(`/admin/editions/${edition.id}/publish`)))
  }
  if (edition.status === 'archived') {
    if (IS_DEMO) return update('editions', '/admin/editions', edition.id, edition)
    return requestData(api.put(`/admin/editions/${edition.id}`, edition))
      .then(() => requestData(api.post(`/admin/editions/${edition.id}/archive`)))
  }
  return update('editions', '/admin/editions', edition.id, edition)
}
export const deleteEdition = (id) => remove('editions', '/admin/editions', id)

export const getCandidatures = async () => {
  if (IS_DEMO) return demo(db.candidatures, 350)
  const candidates = await api.get('/admin/candidates').then(unwrapList)
  const normalized = candidates.map(normalizeCandidate)
  if (candidates.meta) Object.defineProperty(normalized, 'meta', { value: candidates.meta, configurable: true })
  return normalized
}
export const getCandidature = (id) => (
  IS_DEMO
    ? demo(db.candidatures.find((item) => item.id === id), 250)
    : api.get(`/admin/candidates/${id}`).then((response) => normalizeCandidate(unwrap(response.data)))
)
export const setCandidatureStatus = (id, status) => {
  const action = status === 'validated' || status === 'approved' ? 'approve' : 'reject'
  if (!IS_DEMO) return requestData(api.post(`/admin/candidates/${id}/${action}`))
  const nextStatus = action === 'approve' ? 'validated' : 'refused'
  db.candidatures = db.candidatures.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
  return demo(db.candidatures.find((item) => item.id === id), 250)
}
export const exportCandidatures = () => api.get('/admin/candidates/export', { responseType: 'blob' }).then((response) => response.data)
export const getCandidaturePhoto = (id) => api.get(`/admin/candidates/${id}/photo`, { responseType: 'blob' }).then((response) => response.data)

export const getMessages = () => list('messages', '/admin/messages')
export const getMessage = (id) => (
  IS_DEMO
    ? demo(db.messages.find((item) => item.id === id), 250)
    : api.get(`/admin/messages/${id}`).then((response) => unwrap(response.data))
)
export const setMessageRead = (id, read) => {
  if (!IS_DEMO) return requestData(api.post(`/admin/messages/${id}/${read ? 'read' : 'unread'}`))
  db.messages = db.messages.map((item) => (item.id === id ? { ...item, read } : item))
  return demo(db.messages.find((item) => item.id === id), 250)
}
export const replyToMessage = (id, text) => (
  IS_DEMO
    ? demo({ simulated: true }, 700)
    : requestData(api.post(`/admin/messages/${id}/reply`, { text }))
)

export const getMembers = () => list('members', '/admin/users')
export const getMember = (id) => (
  IS_DEMO
    ? demo(db.members.find((item) => item.id === id), 250)
    : api.get(`/admin/users/${id}`).then((response) => unwrap(response.data))
)
export const createMember = (member) => create('members', '/admin/users', member)
export const updateMember = (id, member) => update('members', '/admin/users', id, member)
export const deleteMember = (id) => remove('members', '/admin/users', id)

export const getNews = () => list('news', '/admin/announcements')
export const createNews = (news) => create('news', '/admin/announcements', {
  date: new Date().toISOString().slice(0, 10),
  published: false,
  ...news,
})
export const updateNews = (id, patch) => update('news', '/admin/announcements', id, patch)
export const deleteNews = (id) => remove('news', '/admin/announcements', id)

export const getCultureTexts = () => list('culture', '/admin/cultural-contents')
export const updateCultureText = (id, patch) => update('culture', '/admin/cultural-contents', id, patch)
export const publishCultureText = (id) => requestData(api.post(`/admin/cultural-contents/${id}/publish`))
export const unpublishCultureText = (id) => requestData(api.post(`/admin/cultural-contents/${id}/unpublish`))

export const getMedia = () => list('media', '/admin/media')
export const addMedia = (media) => create('media', '/admin/media', media)
export const deleteMedia = (id) => remove('media', '/admin/media', id)

export const getDiscussions = () => IS_DEMO ? demo([], 350) : api.get('/admin/discussions').then(unwrapList)
export const getMemories = () => IS_DEMO ? demo([], 350) : api.get('/admin/memories').then(unwrapList)
export const approveMemory = (id) => requestData(api.post(`/admin/memories/${id}/approve`))
export const rejectMemory = (id) => requestData(api.post(`/admin/memories/${id}/reject`))
export const getNewsletterSubscribers = () => IS_DEMO ? demo([], 350) : api.get('/admin/newsletter').then(unwrapList)
export const exportNewsletter = () => api.get('/admin/newsletter/export', { responseType: 'blob' }).then((response) => response.data)
export const getReports = () => IS_DEMO ? demo([], 350) : api.get('/admin/reports').then(unwrapList)
export const reviewReport = (id, review) => requestData(api.post(`/admin/reports/${id}/review`, review))

export const getSettings = () => (
  IS_DEMO ? demo(db.settings, 300) : api.get('/admin/settings').then((response) => unwrap(response.data))
)
export const saveSettings = (settings) => {
  if (!IS_DEMO) return requestData(api.put('/admin/settings', settings))
  db.settings = { ...db.settings, ...settings }
  return demo(db.settings, 600)
}
