import { api, demo, IS_DEMO } from './api'
import { ARCHIVE_MEDIA, CULTURE_GALLERY, PAST_COMMUNIQUES } from '../data/archives'
import { DISCUSSIONS_DEMO, MEMORIES_DEMO } from '../data/community'
import { optimizeFormDataImages } from '../utils/image'

/* Toutes les écritures renvoient { simulated: true } en mode démonstration. */
const write = (method, url, payload, ms = 1100) =>
  IS_DEMO ? demo({ simulated: true }, ms) : api[method](url, payload).then((response) => ({ ...response.data, simulated: false }))

function unwrapList(response) {
  let payload = response?.data ?? response
  let meta
  while (payload && typeof payload === 'object' && !Array.isArray(payload)
    && Object.prototype.hasOwnProperty.call(payload, 'data')) {
    if (payload.meta) meta = payload.meta
    payload = payload.data
  }
  if (!Array.isArray(payload)) throw new Error('La réponse de l’API ne contient pas une liste valide.')
  if (meta) Object.defineProperty(payload, 'meta', { value: meta, configurable: true })
  return payload
}

const readList = (url, fallback, params, normalize = (item) => item) => {
  if (IS_DEMO) return demo(fallback)
  return api.get(url, { params }).then((response) => {
    const items = unwrapList(response)
    const normalized = items.map(normalize)
    if (items.meta) Object.defineProperty(normalized, 'meta', { value: items.meta, configurable: true })
    return normalized
  })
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

function normalizeEdition(edition) {
  return {
    ...edition,
    startDate: edition.start_date ?? edition.startDate ?? '',
    endDate: edition.end_date ?? edition.endDate ?? '',
    posterUrl: edition.poster_url ?? edition.posterUrl ?? null,
    posterIsDocument: edition.poster_is_document ?? edition.posterIsDocument ?? false,
    officialAnnouncementUrl: edition.official_announcement_url ?? edition.officialAnnouncementUrl ?? null,
    accessTransport: edition.access_transport ?? edition.accessTransport ?? '',
    program: (edition.program ?? []).map((day) => ({
      ...day,
      eventDate: day.event_date ?? day.eventDate ?? '',
      events: (day.events ?? []).map((event) => ({
        ...event,
        startsAt: event.starts_at ?? event.startsAt ?? '',
        endsAt: event.ends_at ?? event.endsAt ?? '',
      })),
    })),
  }
}

export const getCurrentEdition = async () => {
  if (IS_DEMO) return null
  try {
    const response = await api.get('/editions/current')
    return normalizeEdition(unwrap(response.data))
  } catch (error) {
    if (error.status === 404) return null
    throw error
  }
}

function normalizeMedia(item) {
  const isVideo = item.type === 'video'
  return {
    ...item,
    type: item.type === 'document' ? 'document' : item.category === 'poster' ? 'poster' : isVideo ? 'video' : 'photo',
    // Grille : miniature légère (ou le fichier lui-même pour une image). Une vidéo n'a d'aperçu que si une miniature existe.
    src: item.thumbnail_url ?? (isVideo ? null : item.file_url),
    // Agrandissement : fichier d'origine, pas la miniature.
    fullSrc: isVideo ? null : item.file_url,
    videoSrc: isVideo ? item.file_url : null,
    tone: 'brown',
  }
}

export const getArchiveMedia = () => readList('/media', ARCHIVE_MEDIA, undefined, normalizeMedia)
  .then((items) => items.filter((item) => item.type !== 'document'))
export const getCommuniques = () => readList('/announcements', PAST_COMMUNIQUES, undefined, (item) => ({
  ...item,
  // Sans édition rattachée, on affiche l'année de publication.
  year: item.edition_year ?? item.year ?? (item.published_at ? new Date(item.published_at).getFullYear() : ''),
  file: item.download_url ?? item.file ?? null,
}))
export const getCultureGallery = () => readList('/media', CULTURE_GALLERY, { category: 'culture' }, normalizeMedia)
  .then((items) => items.filter((item) => item.type !== 'document'))
export const getCandidates = () => readList('/candidates', [1, 2, 3, 4].map((n) => ({
  id: `c${n}`, name: `Candidate ${n}`, info: 'Présentation à venir', photo: null, tone: ['brown', 'gold', 'wine', 'bark'][n - 1],
})), undefined, (candidate) => ({
  ...candidate,
  name: candidate.full_name ?? candidate.name,
  photo: candidate.photo_url ?? candidate.photo,
  info: '',
}))
export const getDiscussions = () => readList('/discussions', DISCUSSIONS_DEMO, undefined, (discussion) => ({
  ...discussion,
  subject: discussion.title ?? discussion.subject,
  author: discussion.author?.name ?? discussion.author ?? '',
  date: discussion.created_at ?? discussion.date,
  replies: discussion.replies ?? [],
  repliesCount: discussion.replies_count ?? discussion.replies?.length ?? 0,
}))
export const getDiscussionReplies = (id) => {
  if (IS_DEMO) return demo(DISCUSSIONS_DEMO.find((discussion) => discussion.id === id)?.replies ?? [])
  return readList(`/discussions/${id}/replies`, [], undefined, (reply) => ({
    ...reply,
    author: reply.author?.name ?? reply.author ?? '',
    date: reply.created_at ?? reply.date,
    text: reply.content ?? reply.text,
  }))
}
export const getMemories = () => readList('/memories', MEMORIES_DEMO, undefined, (memory) => ({
  ...memory,
  kind: memory.image_url ? 'photo' : 'quote',
  text: memory.content ?? memory.text ?? '',
  author: memory.author?.name ?? memory.author ?? '',
  src: memory.image_url ?? memory.src ?? null,
  tone: 'brown',
}))

export const subscribeNewsletter = (email) => write('post', '/newsletter/subscribe', { email }, 900)
export const submitCandidature = async (formData) => {
  const payload = new FormData()
  for (const [field, value] of formData.entries()) {
    const name = field === 'name' ? 'full_name' : field === 'birthDate' ? 'birth_date' : field
    payload.append(name, value)
  }
  return write('post', '/candidates', IS_DEMO ? payload : await optimizeFormDataImages(payload), 1400)
}
export const submitContribution = () => (
  IS_DEMO
    ? demo({ simulated: true }, 1300)
    : Promise.reject(new Error('L’API actuelle ne fournit pas de route pour proposer un contenu culturel au comité.'))
)
export const shareMemory = async (formData) => write('post', '/memories', IS_DEMO ? formData : await optimizeFormDataImages(formData), 1300)
export const postReply = (discussionId, text) => write('post', `/discussions/${discussionId}/replies`, { content: text }, 600)
export const register = (payload) => write('post', '/auth/register', payload, 1200)
