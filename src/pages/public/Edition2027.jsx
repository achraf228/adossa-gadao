import { useEffect, useState } from 'react'
import { CalendarPlus, Download, MapPin, Users } from 'lucide-react'
import { toast } from 'sonner'
import HeroSection from '../../components/layout/HeroSection'
import Countdown from '../../components/cards/Countdown'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import SectionTitle from '../../components/common/SectionTitle'
import ImagePlaceholder from '../../components/common/ImagePlaceholder'
import Pattern from '../../components/common/Pattern'
import Reveal from '../../components/animations/Reveal'
import { EDITION_DATES, PROGRAM_2027 } from '../../data/editions'
import { IMAGES, SITE } from '../../data/site'
import { downloadIcs } from '../../utils/ics'
import { usePageTitle } from '../../hooks/usePageTitle'
import { cn } from '../../utils/format'
import { getCurrentEdition } from '../../services/publicService'

const TONES = [
  { box: 'bg-gold text-bark', mute: 'text-bark/80', tag: 'bg-bark text-gold' },
  { box: 'bg-bark text-cream', mute: 'text-cream/80', tag: 'bg-gold text-bark' },
  { box: 'bg-wine text-cream', mute: 'text-cream/85', tag: 'bg-cream text-wine' },
]

const FALLBACK_EDITION = {
  year: EDITION_DATES.year,
  title: `ADOSSA-GADAO ${EDITION_DATES.year}`,
  startDate: EDITION_DATES.startDay,
  endDate: EDITION_DATES.endDay,
  posterUrl: IMAGES.poster2027,
  posterIsDocument: false,
  officialAnnouncementUrl: null,
  venue: '',
  accessTransport: '',
  accommodation: '',
  organization: SITE.committee,
  contact: SITE.email,
  program: PROGRAM_2027.map((day, index) => ({
    ...day,
    eventDate: `2027-01-${String(8 + index).padStart(2, '0')}`,
    events: [],
  })),
}

function isoDateTime(date, endOfDay = false) {
  if (!date) return ''
  return `${date.slice(0, 10)}T${endOfDay ? '23:59:59' : '00:00:00'}Z`
}

function formatDay(date) {
  if (!date) return ''
  const label = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`))
  return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1)
}

/** Affiche en entier (sans recadrage). Si le fichier n'est plus sur le serveur, on le dit au lieu d'afficher une image cassée. */
function PosterPreview({ src }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <div className="grid h-full place-items-center bg-white p-4 text-center text-sm text-bark/70">L’affiche n’est pas disponible pour le moment.</div>
  return (
    <a href={src} target="_blank" rel="noreferrer" aria-label="Ouvrir l’affiche en grand" className="block h-full">
      <img src={src} alt="Affiche officielle" loading="lazy" onError={() => setFailed(true)} className="h-full w-full bg-white object-contain" />
    </a>
  )
}

function downloadUrl(url) {
  if (!url) return ''
  return `${url}${url.includes('?') ? '&' : '?'}download=1`
}

export default function Edition2027() {
  usePageTitle('Édition 2027', 'Programme, compte à rebours et informations officielles de l’édition en cours d’Adossa-Gadao.')
  const [result, setResult] = useState({ loading: true, edition: null, error: null })
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setResult({ loading: true, edition: null, error: null })
    getCurrentEdition()
      .then((edition) => {
        if (active) setResult({ loading: false, edition, error: null })
      })
      .catch((error) => {
        if (active) setResult({ loading: false, edition: null, error })
      })
    return () => { active = false }
  }, [retry])

  const edition = result.edition || (!result.loading && !result.error ? FALLBACK_EDITION : null)
  const program = edition?.program || []
  const period = edition?.startDate && edition?.endDate
    ? `${formatDay(edition.startDate)} – ${formatDay(edition.endDate)}`
    : ''
  const practicalInfo = [
    ['Lieu', edition?.venue],
    ['Accès et transport', edition?.accessTransport],
    ['Hébergement', edition?.accommodation],
  ].filter(([, value]) => typeof value === 'string' && value.trim())
  const hasOrganization = Boolean(edition?.organization?.trim() || edition?.contact?.trim())
  const hasInformation = Boolean(
    edition?.officialAnnouncementUrl || edition?.posterUrl || practicalInfo.length || hasOrganization,
  )

  const addToCalendar = () => {
    if (!edition?.startDate || !edition?.endDate) {
      toast.error('Les dates de cette édition ne sont pas disponibles.')
      return
    }
    const description = [
      'Fête traditionnelle Tem, préfecture de Tchaoudjo.',
      edition.contact?.trim() ? `Contact : ${edition.contact.trim()}` : null,
    ].filter(Boolean).join('\n')
    downloadIcs({
      title: edition.title || `ADOSSA-GADAO ${edition.year}`,
      description,
      startDate: edition.startDate.slice(0, 10),
      endDate: edition.endDate.slice(0, 10),
      filename: `adossa-gadao-${edition.year}.ics`,
    })
    toast.success(`Fichier agenda téléchargé${period ? ` (${period})` : ''}.`)
  }

  return (
    <>
      <HeroSection tone="brown" eyebrow="Édition en cours" title={edition?.title || (edition ? `ADOSSA-GADAO ${edition.year}` : 'ADOSSA-GADAO')} size="md">
        {result.loading && <p role="status" className="text-sm text-cream/80">Chargement des informations de l’édition…</p>}
        {result.error && (
          <div role="alert" className="grid justify-items-center gap-3 text-sm text-cream">
            <p>Les informations de l’édition ne sont pas disponibles pour le moment.</p>
            <Button variant="light" onClick={() => setRetry((value) => value + 1)}>Réessayer</Button>
          </div>
        )}
        {edition?.startDate && edition?.endDate && (
          <Countdown
            start={isoDateTime(edition.startDate)}
            end={isoDateTime(edition.endDate, true)}
          />
        )}
      </HeroSection>

      {edition && (edition.theme?.trim() || edition.description?.trim()) && (
        <section className="bg-cream pt-16 sm:pt-20" aria-labelledby="presentation">
          <div className="container-x max-w-3xl">
            <Reveal>
              <h2 id="presentation" className="text-4xl sm:text-5xl">{edition.theme?.trim() || 'Présentation'}</h2>
              {edition.description?.trim() && <p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-bark/85">{edition.description}</p>}
              {period && <p className="mt-5 font-bold text-brown">{period}</p>}
            </Reveal>
          </div>
        </section>
      )}

      {edition && program.length > 0 && (
        <section id="programme" className="scroll-mt-20 bg-cream py-16 sm:py-20" aria-labelledby="prog">
          <div className="container-x">
            <SectionTitle id="prog" title="Programme" subtitle={period || undefined} />
            <ul className="grid gap-5 md:grid-cols-3">
              {program.map((day, index) => {
                const tone = TONES[index % TONES.length]
                const dayLabel = day.day || formatDay(day.eventDate) || `Jour ${index + 1}`
                return (
                  <Reveal as="li" key={day.id ?? `${day.eventDate}-${index}`} delay={index * 0.12}>
                    <Card className={cn('relative h-full overflow-hidden p-7', tone.box)}>
                      <Pattern className="absolute -right-10 -bottom-10 h-48 w-48 opacity-[0.12]" />
                      <span className={cn('relative inline-block px-2.5 py-1 text-xs font-bold', tone.tag)}>Jour {index + 1}</span>
                      <h3 className="relative mt-4 text-3xl sm:text-4xl">{dayLabel}</h3>
                      {day.title && <p className="relative mt-3 text-lg font-bold">{day.title}</p>}
                      {day.description && <p className={cn('relative mt-2 leading-relaxed', tone.mute)}>{day.description}</p>}
                      {day.events?.length > 0 && (
                        <ul className="relative mt-4 grid gap-3 border-t border-current/20 pt-4">
                          {day.events.map((event) => (
                            <li key={event.id} className="text-sm">
                              <p className="font-bold">
                                {[event.startsAt, event.endsAt].filter(Boolean).join(' – ')}
                                {[event.startsAt, event.endsAt].some(Boolean) ? ' · ' : ''}
                                {event.title}
                              </p>
                              {event.description && <p className={cn('mt-1', tone.mute)}>{event.description}</p>}
                              {event.location && <p className={cn('mt-1', tone.mute)}>{event.location}</p>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </Card>
                  </Reveal>
                )
              })}
            </ul>
          </div>
        </section>
      )}

      {edition && hasInformation && (
        <section className="bg-sand/50 py-16 sm:py-20" aria-labelledby="infos">
          <div className="container-x">
            <SectionTitle id="infos" title="Informations" />
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {edition.officialAnnouncementUrl && (
                <Reveal>
                  <Card accent hover={false} className="flex h-full flex-col p-6">
                    <h3 className="text-2xl">Communiqué officiel</h3>
                    <p className="mt-3 flex-1 text-sm text-bark/70">Document PDF publié par le comité d’organisation.</p>
                    <Button className="mt-5 w-full" icon={Download} href={downloadUrl(edition.officialAnnouncementUrl)} target="_blank" rel="noreferrer">
                      Télécharger le communiqué
                    </Button>
                  </Card>
                </Reveal>
              )}

              {edition.posterUrl && (
                <Reveal>
                  <Card accent hover={false} className="flex h-full flex-col p-6">
                    <h3 className="text-2xl">Affiche officielle</h3>
                    <div className="mt-4 aspect-[3/4] max-h-[28rem] w-full overflow-hidden bg-sand/40">
                      {edition.posterIsDocument
                        ? <div className="grid h-full place-items-center bg-white text-lg font-bold text-bark">Affiche au format PDF</div>
                        : edition.posterUrl.startsWith('http') ? <PosterPreview src={edition.posterUrl} /> : <ImagePlaceholder src={edition.posterUrl} kind="poster" tone="brown" label="Affiche officielle" />}
                    </div>
                    <Button className="mt-5 w-full" icon={Download} href={downloadUrl(edition.posterUrl)} target="_blank" rel="noreferrer">
                      Télécharger l’affiche
                    </Button>
                  </Card>
                </Reveal>
              )}

              {practicalInfo.length > 0 && (
                <Reveal>
                  <Card accent hover={false} className="flex h-full flex-col p-6">
                    <h3 className="text-2xl">Infos pratiques</h3>
                    <dl className="mt-4 grid flex-1 content-start gap-4 text-sm">
                      {practicalInfo.map(([label, value]) => (
                        <div key={label} className="flex items-start gap-3 border-b border-sand pb-3">
                          <MapPin size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden />
                          <div><dt className="font-bold">{label}</dt><dd className="mt-1 whitespace-pre-line">{value}</dd></div>
                        </div>
                      ))}
                    </dl>
                    {edition.startDate && edition.endDate && (
                      <Button className="mt-5 w-full" variant="dark" icon={CalendarPlus} onClick={addToCalendar}>Ajouter à mon agenda</Button>
                    )}
                  </Card>
                </Reveal>
              )}

              {hasOrganization && (
                <Reveal>
                  <Card accent hover={false} className="h-full p-6">
                    <h3 className="text-2xl">Organisation</h3>
                    <Users className="mt-4 text-gold" size={28} />
                    {edition.organization?.trim() && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{edition.organization}</p>}
                    {edition.contact?.trim() && <p className="mt-4 whitespace-pre-line text-sm"><b>Contact :</b> {edition.contact}</p>}
                  </Card>
                </Reveal>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
