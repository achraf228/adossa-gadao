import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bed, Bus, CalendarPlus, Download, FileText, ListChecks, MapPin, Users, X } from 'lucide-react'
import Button from '../common/Button'
import Pattern from '../common/Pattern'
import SectionTitle from '../common/SectionTitle'
import { cn } from '../../utils/format'

function downloadUrl(url) {
  return `${url}${url.includes('?') ? '&' : '?'}download=1`
}

const filled = (value) => typeof value === 'string' && value.trim().length > 0

/** Les informations qui s'ouvrent par-dessus l'affiche. Seules celles qui sont renseignées apparaissent. */
function buildPanels(edition) {
  const organization = [
    filled(edition.organization) ? edition.organization.trim() : null,
    filled(edition.contact) ? `Contact : ${edition.contact.trim()}` : null,
  ].filter(Boolean).join('\n\n')

  return [
    { id: 'lieu', label: 'Lieu', icon: MapPin, text: edition.venue },
    { id: 'acces', label: 'Accès et transport', icon: Bus, text: edition.accessTransport },
    { id: 'hebergement', label: 'Hébergement', icon: Bed, text: edition.accommodation },
    { id: 'organisation', label: filled(edition.organization) ? 'Organisation' : 'Contact', icon: Users, text: organization },
  ].filter((panel) => filled(panel.text))
}

function Poster({ edition, onFailed, failed }) {
  const title = edition.title || `ADOSSA-GADAO ${edition.year}`
  const isImage = edition.posterUrl && !edition.posterIsDocument && !failed

  if (isImage) {
    return <img src={edition.posterUrl} alt={`Affiche officielle : ${title}`} onError={onFailed} className="block max-h-[85dvh] w-auto max-w-full bg-bark object-contain" />
  }
  // Pas d'affiche image (aucune, PDF ou fichier introuvable) : un fond sobre garde les informations accessibles.
  return (
    <div className="relative grid aspect-[3/4] w-[min(26rem,100%)] place-items-center bg-brown text-gold">
      <Pattern className="absolute inset-0 opacity-[0.14]" />
      <div className="relative px-6 pb-24 text-center">
        <FileText size={32} className="mx-auto" aria-hidden />
        <p className="mt-4 font-display text-4xl text-cream">{title}</p>
        <p className="mt-3 text-sm text-cream/80">
          {failed ? 'L’affiche n’est pas disponible pour le moment.' : edition.posterIsDocument ? 'Affiche au format PDF.' : 'L’affiche sera publiée prochainement.'}
        </p>
      </div>
    </div>
  )
}

/**
 * Fiche de l'édition : une grande affiche, avec les informations pratiques par-dessus.
 * Un clic sur Lieu, Accès, Hébergement ou Organisation fait apparaître le détail sur l'affiche.
 */
export default function EditionFiche({ edition, period, hasProgram, onAddToCalendar }) {
  const panels = buildPanels(edition)
  const [openId, setOpenId] = useState(null)
  const [failed, setFailed] = useState(false)
  const panelRef = useRef(null)
  const baseId = useId()
  const open = panels.find((panel) => panel.id === openId) || null

  useEffect(() => { setFailed(false) }, [edition.posterUrl])
  useEffect(() => { if (open) panelRef.current?.focus() }, [open])

  if (!edition.posterUrl && panels.length === 0 && !edition.officialAnnouncementUrl) return null

  const toggle = (id) => setOpenId((current) => (current === id ? null : id))
  const OpenIcon = open?.icon

  return (
    <section className="bg-sand/50 py-16 sm:py-20" aria-labelledby="fiche">
      <div className="container-x">
        <SectionTitle id="fiche" title="L’affiche et les informations" subtitle={panels.length ? 'Touchez Lieu, Accès, Hébergement ou Organisation pour voir le détail sur l’affiche.' : undefined} />

        <div
          className="relative mx-auto w-fit max-w-full overflow-hidden bg-bark shadow-2xl"
          onKeyDown={(event) => { if (event.key === 'Escape' && openId) setOpenId(null) }}
        >
          <Poster edition={edition} failed={failed} onFailed={() => setFailed(true)} />

          <AnimatePresence>
            {open && (
              <motion.div
                key={open.id}
                ref={panelRef}
                id={`${baseId}-panel`}
                role="region"
                aria-label={open.label}
                tabIndex={-1}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 overflow-y-auto bg-bark/95 px-5 pb-32 pt-5 text-cream outline-none sm:px-7"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-3xl text-gold">{OpenIcon && <OpenIcon size={22} aria-hidden />}{open.label}</h3>
                  <button type="button" onClick={() => setOpenId(null)} aria-label="Fermer" className="grid h-11 w-11 shrink-0 place-items-center hover:bg-white/10"><X size={22} /></button>
                </div>
                <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-cream/90">{open.text}</p>
                {open.id === 'lieu' && period && <p className="mt-5 font-bold text-gold">{period}</p>}
              </motion.div>
            )}
          </AnimatePresence>

          {panels.length > 0 && (
            <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-bark via-bark/80 to-transparent px-3 pb-3 pt-20 sm:px-5 sm:pb-5">
              <ul className="flex flex-wrap gap-2" aria-label="Informations de l’édition">
                {panels.map((panel) => {
                  const Icon = panel.icon
                  const active = panel.id === openId
                  return (
                    <li key={panel.id}>
                      <button
                        type="button"
                        aria-expanded={active}
                        aria-controls={`${baseId}-panel`}
                        onClick={() => toggle(panel.id)}
                        className={cn(
                          'inline-flex min-h-11 items-center gap-2 px-3.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                          active ? 'bg-gold text-bark' : 'bg-cream/95 text-bark hover:bg-gold',
                        )}
                      >
                        <Icon size={16} aria-hidden />{panel.label}
                      </button>
                    </li>
                  )
                })}
                {hasProgram && (
                  <li>
                    <a href="#programme" className="inline-flex min-h-11 items-center gap-2 bg-wine px-3.5 text-sm font-bold text-cream transition-colors hover:bg-wine/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">
                      <ListChecks size={16} aria-hidden />Programme
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="mx-auto mt-6 flex max-w-xl flex-wrap justify-center gap-3">
          {edition.posterUrl && !failed && (
            <Button variant="dark" icon={Download} href={downloadUrl(edition.posterUrl)} target="_blank" rel="noreferrer">Télécharger l’affiche</Button>
          )}
          {edition.officialAnnouncementUrl && (
            <Button variant="outlineDark" icon={FileText} href={downloadUrl(edition.officialAnnouncementUrl)} target="_blank" rel="noreferrer">Communiqué officiel (PDF)</Button>
          )}
          {edition.startDate && edition.endDate && (
            <Button variant="outlineDark" icon={CalendarPlus} onClick={onAddToCalendar}>Ajouter à mon agenda</Button>
          )}
        </div>
      </div>
    </section>
  )
}
