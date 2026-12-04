import { api, demo, IS_DEMO } from './api'
import { EDITIONS_DEMO } from '../data/editions'
import { CANDIDATURES_DEMO, MESSAGES_DEMO, MEMBERS_DEMO, NEWS_DEMO, SETTINGS_DEMO, VISITS_DEMO } from '../data/admin'
import { ARCHIVE_MEDIA } from '../data/archives'
import { CULTURE_SECTIONS } from '../data/site'
import { optimizeImage, videoPoster } from '../utils/image'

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
  const status = candidate.status === 'approved'
    ? 'validated'
    : candidate.status === 'rejected' ? 'refused' : candidate.status
  return {
    ...candidate,
    name: candidate.full_name ?? candidate.name,
    birthDate: candidate.birth_date ?? candidate.birthDate,
    date: candidate.created_at?.slice(0, 10) ?? candidate.date,
    photo: candidate.photo_url ?? candidate.photo,
    status,
  }
}

function normalizeMessage(message) {
  return {
    ...message,
    from: message.name ?? message.from,
    body: message.message ?? message.body,
    read: message.is_read ?? message.read ?? false,
    date: message.created_at?.slice(0, 10) ?? message.date,
  }
}

function normalizeMember(member) {
  return {
    ...member,
    joined: member.created_at?.slice(0, 10) ?? member.joined,
  }
}

function normalizeMedia(media) {
  const isVideo = media.mime_type?.startsWith('video/') || media.type === 'video'
  return {
    ...media,
    type: media.type === 'document' ? 'document' : media.category === 'poster' ? 'poster' : isVideo ? 'video' : 'photo',
    src: null,
    videoSrc: null,
    tone: 'brown',
  }
}

function normalizeProgramEvent(event) {
  return {
    ...event,
    startsAt: event.starts_at ?? event.startsAt ?? '',
    endsAt: event.ends_at ?? event.endsAt ?? '',
  }
}

function serializeProgramEvent(event) {
  return {
    title: event.title,
    description: event.description || null,
    starts_at: event.startsAt || null,
    ends_at: event.endsAt || null,
    location: event.location || null,
    ...(event.position !== undefined ? { position: Number(event.position) } : {}),
  }
}

function normalizeEdition(edition) {
  return {
    ...edition,
    startDate: edition.start_date ?? edition.startDate ?? '',
    endDate: edition.end_date ?? edition.endDate ?? '',
    posterUrl: edition.poster_url ?? edition.posterUrl ?? null,
    posterIsDocument: edition.poster_is_document ?? edition.posterIsDocument ?? false,
    officialAnnouncementUrl: edition.official_announcement_url ?? edition.officialAnnouncementUrl ?? null,
    accessTransport: edition.access_transport ?? edition.accessTransport ?? '',
    posterName: edition.poster_url ? 'Affiche enregistrée' : (edition.posterName || ''),
    program: (edition.program ?? []).map((day) => ({
      ...day,
      eventDate: day.event_date ?? day.eventDate ?? '',
      events: (day.events ?? []).map(normalizeProgramEvent),
    })),
  }
}

function normalizeAnnouncement(announcement) {
  return {
    ...announcement,
    body: announcement.description ?? announcement.body ?? '',
    date: announcement.created_at?.slice(0, 10) ?? announcement.date ?? '',
    published: (announcement.status ?? (announcement.published ? 'published' : 'draft')) === 'published',
    downloadUrl: announcement.download_url ?? announcement.downloadUrl ?? null,
  }
}

function normalizeCulturalContent(content) {
  return {
    ...content,
    provided: Boolean(content.content),
    coverUrl: content.cover_url ?? content.coverUrl ?? null,
  }
}

function serializeAnnouncement(announcement) {
  const fields = {}
  if ('title' in announcement) fields.title = announcement.title
  if ('body' in announcement || 'description' in announcement) fields.description = announcement.body ?? announcement.description ?? null
  if ('editionId' in announcement || 'edition_id' in announcement) {
    const editionId = announcement.editionId ?? announcement.edition_id
    fields.edition_id = editionId ? Number(editionId) : null
  }
  if ('status' in announcement || 'published' in announcement) {
    fields.status = announcement.status ?? (announcement.published ? 'published' : 'draft')
  }
  return fields
}

function fileFormData(fields, fileField, file, method) {
  const formData = new FormData()
  if (method === 'put') formData.append('_method', 'PUT')
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue
    // Laravel refuse les chaînes "true" et "false" pour une règle boolean : il attend 1 ou 0.
    if (typeof value === 'boolean') formData.append(key, value ? '1' : '0')
    else formData.append(key, value === null ? '' : String(value))
  }
  if (file) formData.append(fileField, file)
  return formData
}

function serializeMedia(media) {
  const fields = {}
  for (const [source, target] of [
    ['title', 'title'],
    ['description', 'description'],
    ['editionId', 'edition_id'],
    ['edition_id', 'edition_id'],
    ['category', 'category'],
    ['year', 'year'],
    ['isFeatured', 'is_featured'],
    ['is_featured', 'is_featured'],
    ['status', 'status'],
  ]) {
    if (source in media && !(target in fields)) {
      const value = media[source]
      fields[target] = target === 'edition_id'
        ? (value === '' ? null : value ? Number(value) : null)
        : target === 'year' ? (value === '' || value == null ? null : Number(value))
          : target === 'is_featured' ? Boolean(value)
            : value
    }
  }
  return fields
}

function serializeEdition(edition) {
  return {
    year: Number(edition.year),
    title: edition.title,
    theme: edition.theme || null,
    description: edition.description || null,
    venue: edition.venue || null,
    access_transport: edition.accessTransport || null,
    accommodation: edition.accommodation || null,
    organization: edition.organization || null,
    contact: edition.contact || null,
    start_date: edition.startDate || null,
    end_date: edition.endDate || null,
    program_days: (edition.program || []).map((day) => ({
      ...(day.id && /^\d+$/.test(String(day.id)) ? { id: Number(day.id) } : {}),
      title: day.title,
      description: day.description || null,
      event_date: day.eventDate || null,
    })),
  }
}

async function editionFormData(edition, method) {
  const formData = new FormData()
  if (method === 'put') formData.append('_method', 'PUT')
  const payload = serializeEdition(edition)
  for (const [key, value] of Object.entries(payload)) {
    if (key === 'program_days') {
      value.forEach((day, index) => {
        for (const [field, fieldValue] of Object.entries(day)) {
          if (fieldValue !== null && fieldValue !== undefined) {
            formData.append(`program_days[${index}][${field}]`, String(fieldValue))
          }
        }
      })
    } else if (value !== undefined) {
      formData.append(key, value === null ? '' : String(value))
    }
  }
  if (edition.poster instanceof File) formData.append('official_poster', await optimizeImage(edition.poster))
  if (edition.officialAnnouncementFile instanceof File) {
    formData.append('official_announcement_file', edition.officialAnnouncementFile)
  }
  return formData
}

async function editionRequest(edition, method, url) {
  if (edition.poster instanceof File || edition.officialAnnouncementFile instanceof File) {
    const body = await editionFormData(edition, method)
    return api.post(url, body).then((response) => normalizeEdition(unwrap(response.data)))
  }
  return api[method](url, serializeEdition(edition)).then((response) => normalizeEdition(unwrap(response.data)))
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
  const visits = data?.visits_this_month
  return {
    ...stats,
    pending: stats.pending ?? stats.pending_candidates ?? stats.candidates_pending ?? stats.pending_candidates_count,
    unread: stats.unread ?? stats.unread_messages ?? stats.messages_unread ?? stats.unread_messages_count,
    members: stats.members ?? stats.users ?? stats.total_users ?? stats.total_members ?? stats.users_count,
    visits: visits?.available ? visits.value : (stats.visits ?? stats.monthly_visits ?? null),
    visitsReason: visits?.reason ?? null,
  }
}

export const getEditions = async (page = 1) => {
  if (IS_DEMO) return demo(db.editions, 350)
  const editions = await api.get('/admin/editions', { params: { page } }).then(unwrapList)
  const normalized = editions.map(normalizeEdition)
  if (editions.meta) Object.defineProperty(normalized, 'meta', { value: editions.meta, configurable: true })
  return normalized
}
export const getEdition = (id) => (
  IS_DEMO
    ? demo(db.editions.find((item) => item.id === id), 250)
    : api.get(`/admin/editions/${id}`).then((response) => normalizeEdition(unwrap(response.data)))
)
export const createEdition = (edition) => {
  if (IS_DEMO) return create('editions', '/admin/editions', edition)
  return editionRequest(edition, 'post', '/admin/editions')
}
export const saveEdition = (edition) => {
  const existing = db.editions.some((item) => item.id === edition.id)
  if (IS_DEMO && !existing) return create('editions', '/admin/editions', edition)
  if (edition.status === 'published') {
    if (IS_DEMO) return update('editions', '/admin/editions', edition.id, edition)
    return editionRequest(edition, 'put', `/admin/editions/${edition.id}`)
      .then(() => api.post(`/admin/editions/${edition.id}/publish`))
      .then((response) => normalizeEdition(unwrap(response.data)))
  }
  if (edition.status === 'archived') {
    if (IS_DEMO) return update('editions', '/admin/editions', edition.id, edition)
    return editionRequest(edition, 'put', `/admin/editions/${edition.id}`)
      .then(() => api.post(`/admin/editions/${edition.id}/archive`))
      .then((response) => normalizeEdition(unwrap(response.data)))
  }
  if (!IS_DEMO) return editionRequest(edition, 'put', `/admin/editions/${edition.id}`)
  return update('editions', '/admin/editions', edition.id, edition)
}
export const deleteEdition = (id) => remove('editions', '/admin/editions', id)
export const createProgramEvent = (dayId, event) => (
  IS_DEMO
    ? (() => {
      const created = { ...event, id: `event-${Date.now()}` }
      for (const edition of db.editions) {
        const day = edition.program?.find((item) => item.id === dayId)
        if (day) day.events = [...(day.events || []), created]
      }
      return demo(created, 250)
    })()
    : requestData(api.post(`/admin/program-days/${dayId}/events`, serializeProgramEvent(event)))
)
export const updateProgramEvent = (id, event) => (
  IS_DEMO
    ? (() => {
      const updated = { ...event, id }
      for (const edition of db.editions) {
        for (const day of edition.program || []) {
          day.events = (day.events || []).map((item) => (item.id === id ? updated : item))
        }
      }
      return demo(updated, 250)
    })()
    : requestData(api.put(`/admin/program-events/${id}`, serializeProgramEvent(event)))
)
export const deleteProgramEvent = (id) => (
  IS_DEMO
    ? (() => {
      for (const edition of db.editions) {
        for (const day of edition.program || []) {
          day.events = (day.events || []).filter((item) => item.id !== id)
        }
      }
      return demo({ id }, 250)
    })()
    : requestData(api.delete(`/admin/program-events/${id}`))
)

export const getCandidatures = async (page = 1, status = 'all') => {
  if (IS_DEMO) return demo(db.candidatures, 350)
  const apiStatus = status === 'validated' ? 'approved' : status === 'refused' ? 'rejected' : status
  const candidates = await api.get('/admin/candidates', { params: { page, ...(apiStatus !== 'all' ? { status: apiStatus } : {}) } }).then(unwrapList)
  const normalized = candidates.map(normalizeCandidate)
  if (candidates.meta) Object.defineProperty(normalized, 'meta', { value: candidates.meta, configurable: true })
  return normalized
}
export const getCandidature = (id) => (
  IS_DEMO
    ? demo(db.candidatures.find((item) => item.id === id), 250)
    : api.get(`/admin/candidates/${id}`).then((response) => normalizeCandidate(unwrap(response.data)))
)
export const setCandidatureStatus = (id, status, rejectionReason = '') => {
  const action = status === 'validated' || status === 'approved' ? 'approve' : 'reject'
  if (!IS_DEMO) {
    const body = action === 'reject' && rejectionReason ? { rejection_reason: rejectionReason } : {}
    return api.post(`/admin/candidates/${id}/${action}`, body)
      .then((response) => normalizeCandidate(unwrap(response.data)))
  }
  const nextStatus = action === 'approve' ? 'validated' : 'refused'
  db.candidatures = db.candidatures.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
  return demo(db.candidatures.find((item) => item.id === id), 250)
}
export const exportCandidatures = () => api.get('/admin/candidates/export', { responseType: 'blob' }).then((response) => response.data)
export const getCandidaturePhoto = (id) => api.get(`/admin/candidates/${id}/photo`, { responseType: 'blob' }).then((response) => response.data)

export const getMessages = async (page = 1) => {
  if (IS_DEMO) return demo(db.messages, 350)
  const items = await api.get('/admin/messages', { params: { page } }).then(unwrapList)
  const normalized = items.map(normalizeMessage)
  if (items.meta) Object.defineProperty(normalized, 'meta', { value: items.meta, configurable: true })
  return normalized
}
export const getMessage = (id) => (
  IS_DEMO
    ? demo(db.messages.find((item) => item.id === id), 250)
    : api.get(`/admin/messages/${id}`).then((response) => normalizeMessage(unwrap(response.data)))
)
export const setMessageRead = (id, read) => {
  if (!IS_DEMO) {
    return api.post(`/admin/messages/${id}/${read ? 'read' : 'unread'}`)
      .then((response) => normalizeMessage(unwrap(response.data)))
  }
  db.messages = db.messages.map((item) => (item.id === id ? { ...item, read } : item))
  return demo(db.messages.find((item) => item.id === id), 250)
}
export const replyToMessage = (id, text) => (
  IS_DEMO
    ? demo({ simulated: true }, 700)
    : api.post(`/admin/messages/${id}/reply`, { body: text }).then((response) => normalizeMessage(unwrap(response.data)))
)

export const getMembers = async (page = 1, search = '') => {
  if (IS_DEMO) return demo(db.members, 350)
  const items = await api.get('/admin/users', { params: { page, ...(search ? { search } : {}) } }).then(unwrapList)
  const normalized = items.map(normalizeMember)
  if (items.meta) Object.defineProperty(normalized, 'meta', { value: items.meta, configurable: true })
  return normalized
}
export const getMember = (id) => (
  IS_DEMO
    ? demo(db.members.find((item) => item.id === id), 250)
    : api.get(`/admin/users/${id}`).then((response) => normalizeMember(unwrap(response.data)))
)
export const createMember = (member) => create('members', '/admin/users', member)
export const updateMember = (id, member) => update('members', '/admin/users', id, member)
export const deleteMember = (id) => remove('members', '/admin/users', id)

export const getNews = async (page = 1) => {
  if (IS_DEMO) return demo(db.news, 350)
  const items = await api.get('/admin/announcements', { params: { page } }).then(unwrapList)
  const normalized = items.map(normalizeAnnouncement)
  if (items.meta) Object.defineProperty(normalized, 'meta', { value: items.meta, configurable: true })
  return normalized
}
export const createNews = (news) => {
  if (IS_DEMO) return create('news', '/admin/announcements', { date: new Date().toISOString().slice(0, 10), published: false, ...news })
  const fields = serializeAnnouncement(news)
  const request = news.document instanceof File
    ? api.post('/admin/announcements', fileFormData(fields, 'document', news.document, 'post'))
    : api.post('/admin/announcements', fields)
  return request.then((response) => normalizeAnnouncement(unwrap(response.data)))
}
export const updateNews = (id, patch) => {
  if (IS_DEMO) return update('news', '/admin/announcements', id, patch)
  const fields = serializeAnnouncement(patch)
  const request = patch.document instanceof File
    ? api.post(`/admin/announcements/${id}`, fileFormData(fields, 'document', patch.document, 'put'))
    : api.put(`/admin/announcements/${id}`, fields)
  return request.then((response) => normalizeAnnouncement(unwrap(response.data)))
}
export const deleteNews = (id) => remove('news', '/admin/announcements', id)
export const downloadNewsDocument = (id) => api.get(`/admin/announcements/${id}/download`, { responseType: 'blob' }).then((response) => response.data)

export const getCultureTexts = async (page = 1) => {
  if (IS_DEMO) return demo(db.culture, 350)
  const items = await api.get('/admin/cultural-contents', { params: { page } }).then(unwrapList)
  const normalized = items.map(normalizeCulturalContent)
  if (items.meta) Object.defineProperty(normalized, 'meta', { value: items.meta, configurable: true })
  return normalized
}
export const getCultureText = (id) => (
  IS_DEMO
    ? demo(db.culture.find((item) => item.id === id), 250)
    : api.get(`/admin/cultural-contents/${id}`).then((response) => normalizeCulturalContent(unwrap(response.data)))
)
export const createCultureText = async (content) => {
  if (IS_DEMO) return create('culture', '/admin/cultural-contents', content)
  const { coverImage, ...fields } = content
  const request = coverImage instanceof File
    ? api.post('/admin/cultural-contents', fileFormData(fields, 'cover_image', await optimizeImage(coverImage), 'post'))
    : api.post('/admin/cultural-contents', fields)
  return request.then((response) => normalizeCulturalContent(unwrap(response.data)))
}
export const updateCultureText = async (id, content) => {
  if (IS_DEMO) return update('culture', '/admin/cultural-contents', id, content)
  const { coverImage, ...fields } = content
  const request = coverImage instanceof File
    ? api.post(`/admin/cultural-contents/${id}`, fileFormData(fields, 'cover_image', await optimizeImage(coverImage), 'put'))
    : api.put(`/admin/cultural-contents/${id}`, fields)
  return request.then((response) => normalizeCulturalContent(unwrap(response.data)))
}
export const deleteCultureText = (id) => remove('culture', '/admin/cultural-contents', id)
export const publishCultureText = (id) => (
  IS_DEMO ? update('culture', '/admin/cultural-contents', id, { status: 'published' }) : requestData(api.post(`/admin/cultural-contents/${id}/publish`))
)
export const unpublishCultureText = (id) => (
  IS_DEMO ? update('culture', '/admin/cultural-contents', id, { status: 'draft' }) : requestData(api.post(`/admin/cultural-contents/${id}/unpublish`))
)

export const getMedia = async (page = 1) => {
  if (IS_DEMO) return demo(db.media, 350)
  const items = await api.get('/admin/media', { params: { page } }).then(unwrapList)
  const normalized = items.map(normalizeMedia)
  if (items.meta) Object.defineProperty(normalized, 'meta', { value: items.meta, configurable: true })
  return normalized
}
export const getMediaItem = (id) => (
  IS_DEMO
    ? demo(db.media.find((item) => item.id === id), 250)
    : api.get(`/admin/media/${id}`).then((response) => normalizeMedia(unwrap(response.data)))
)
export const getMediaFile = (id, thumbnail = false) => (
  api.get(`/admin/media/${id}/${thumbnail ? 'thumbnail' : 'file'}`, { responseType: 'blob' })
    .then((response) => response.data)
)
export const addMedia = async (media) => {
  if (IS_DEMO) return create('media', '/admin/media', media)
  const fields = serializeMedia(media)
  const formData = fileFormData(fields, 'file', await optimizeImage(media.file), 'post')
  // La miniature choisie dans le formulaire n'était pas envoyée à la création.
  const thumbnail = media.thumbnail instanceof File ? await optimizeImage(media.thumbnail) : await videoPoster(media.file)
  if (thumbnail) formData.append('thumbnail', thumbnail)
  return api.post('/admin/media', formData).then((response) => normalizeMedia(unwrap(response.data)))
}
export const updateMedia = async (id, media) => {
  if (IS_DEMO) return update('media', '/admin/media', id, media)
  const fields = serializeMedia(media)
  if (media.file instanceof File || media.thumbnail instanceof File) {
    const formData = fileFormData(fields, 'file', await optimizeImage(media.file), 'put')
    const thumbnail = media.thumbnail instanceof File ? await optimizeImage(media.thumbnail) : await videoPoster(media.file)
    if (thumbnail) formData.append('thumbnail', thumbnail)
    return api.post(`/admin/media/${id}`, formData).then((response) => normalizeMedia(unwrap(response.data)))
  }
  return api.put(`/admin/media/${id}`, fields).then((response) => normalizeMedia(unwrap(response.data)))
}
export const deleteMedia = (id) => remove('media', '/admin/media', id)

export const getDiscussions = (status, page = 1) => IS_DEMO
  ? demo([], 350)
  : api.get('/admin/discussions', { params: { ...(status ? { status } : {}), page } }).then(unwrapList)
export const hideDiscussion = (id) => IS_DEMO ? demo({ id }) : requestData(api.post(`/admin/discussions/${id}/hide`))
export const restoreDiscussion = (id) => IS_DEMO ? demo({ id }) : requestData(api.post(`/admin/discussions/${id}/restore`))
export const deleteDiscussion = (id) => IS_DEMO ? demo({ id }) : requestData(api.delete(`/admin/discussions/${id}`))
export const getDiscussionReplies = (id) => IS_DEMO ? demo([]) : api.get(`/discussions/${id}/replies`).then(unwrapList)
export const hideDiscussionReply = (discussionId, replyId) => IS_DEMO ? demo({ id: replyId }) : requestData(api.post(`/admin/discussions/${discussionId}/replies/${replyId}/hide`))
export const restoreDiscussionReply = (discussionId, replyId) => IS_DEMO ? demo({ id: replyId }) : requestData(api.post(`/admin/discussions/${discussionId}/replies/${replyId}/restore`))
export const deleteDiscussionReply = (discussionId, replyId) => IS_DEMO ? demo({ id: replyId }) : requestData(api.delete(`/admin/discussions/${discussionId}/replies/${replyId}`))
export const getMemories = (status, page = 1) => IS_DEMO
  ? demo([], 350)
  : api.get('/admin/memories', { params: { ...(status ? { status } : {}), page } }).then(unwrapList)
export const approveMemory = (id) => IS_DEMO ? demo({ id }) : requestData(api.post(`/admin/memories/${id}/approve`))
export const rejectMemory = (id, rejectionReason = null) => IS_DEMO ? demo({ id }) : requestData(api.post(`/admin/memories/${id}/reject`, { rejection_reason: rejectionReason }))
export const deleteMemory = (id) => IS_DEMO ? demo({ id }) : requestData(api.delete(`/admin/memories/${id}`))
export const getNewsletterSubscribers = (params = {}) => IS_DEMO
  ? demo([], 350)
  : api.get('/admin/newsletter', { params }).then(unwrapList)
export const deleteNewsletterSubscriber = (id) => IS_DEMO ? demo({ id }) : requestData(api.delete(`/admin/newsletter/${id}`))
export const exportNewsletter = (params = {}) => IS_DEMO
  ? demo(new Blob())
  : api.get('/admin/newsletter/export', { params, responseType: 'blob' }).then((response) => response.data)
export const getReports = (status = 'open', page = 1) => IS_DEMO
  ? demo([], 350)
  : api.get('/admin/reports', { params: { status, page } }).then(unwrapList)
export const reviewReport = (id, review) => IS_DEMO ? demo({ id, ...review }) : requestData(api.post(`/admin/reports/${id}/review`, review))

export const getSettings = async () => {
  if (IS_DEMO) return demo(db.settings, 300)
  const result = unwrap(await api.get('/admin/settings').then((response) => response.data))
  return result.settings
}
export const saveSettings = (settings) => {
  if (!IS_DEMO) {
    return requestData(api.put('/admin/settings', { settings })).then((result) => result.settings)
  }
  db.settings = { ...db.settings, ...settings }
  return demo(db.settings, 600)
}
