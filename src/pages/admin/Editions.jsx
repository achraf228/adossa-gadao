import { useEffect, useRef, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import StatusBadge from '../../components/admin/StatusBadge'
import Button from '../../components/common/Button'
import FormInput from '../../components/common/FormInput'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import Modal from '../../components/common/Modal'
import PaginationControls from '../../components/common/PaginationControls'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import PhotoUpload from '../../components/forms/PhotoUpload'
import {
  createEdition,
  createProgramEvent,
  deleteEdition,
  deleteProgramEvent,
  getEdition,
  getEditions,
  saveEdition,
  updateProgramEvent,
} from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { applyApiValidationErrors } from '../../utils/formErrors'
import { cn } from '../../utils/format'

const POSTER_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const DEFAULT_VALUES = {
  year: '',
  title: '',
  theme: '',
  description: '',
  startDate: '',
  endDate: '',
  venue: '',
  accessTransport: '',
  accommodation: '',
  organization: '',
  contact: '',
  poster: null,
  officialAnnouncementFile: null,
  program: [],
}

function formValues(edition) {
  return {
    year: edition.year ?? '',
    title: edition.title ?? '',
    theme: edition.theme ?? '',
    description: edition.description ?? '',
    startDate: edition.startDate ?? '',
    endDate: edition.endDate ?? '',
    venue: edition.venue ?? '',
    accessTransport: edition.accessTransport ?? '',
    accommodation: edition.accommodation ?? '',
    organization: edition.organization ?? '',
    contact: edition.contact ?? '',
    poster: null,
    officialAnnouncementFile: null,
    program: (edition.program ?? []).map((day) => ({
      id: day.id,
      title: day.title ?? '',
      description: day.description ?? '',
      eventDate: day.eventDate ?? '',
      events: day.events ?? [],
    })),
  }
}

/** Fichier déjà enregistré d'une édition publiée : aperçu + lien, ou alerte si le fichier a disparu du serveur. */
function StoredFile({ url, label, linkText, isImage }) {
  const [state, setState] = useState('checking')
  useEffect(() => {
    let active = true
    setState('checking')
    fetch(url, { method: 'HEAD' })
      .then((response) => active && setState(response.ok ? 'ok' : 'missing'))
      .catch(() => active && setState('ok'))
    return () => { active = false }
  }, [url])

  if (state === 'missing') {
    return <p role="alert" className="mt-2 text-sm font-bold text-wine">{label} : le fichier n’est plus sur le serveur. Importez-le à nouveau, puis enregistrez.</p>
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-4">
      {isImage && state === 'ok' && <img src={url} alt={`${label} actuelle`} className="h-28 w-auto border border-sand bg-white object-contain" />}
      <a className="text-sm font-bold text-wine underline" href={`${url}?download=1`} target="_blank" rel="noreferrer">{linkText}</a>
    </div>
  )
}

function ProgramEventModal({ day, event, onClose, onSaved }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: event?.title ?? '',
      description: event?.description ?? '',
      startsAt: event?.startsAt ?? '',
      endsAt: event?.endsAt ?? '',
      location: event?.location ?? '',
    },
  })

  const submit = async (values) => {
    const payload = { ...values }
    if (event) payload.position = event.position
    try {
      if (event) await updateProgramEvent(event.id, payload)
      else await createProgramEvent(day.id, payload)
      toast.success(event ? 'Activité mise à jour' : 'Activité ajoutée')
      await onSaved()
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(error.message)
    }
  }

  return (
    <Modal open onClose={onClose} title={event ? 'Modifier l’activité' : 'Ajouter une activité'} size="md">
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <p className="text-sm text-bark/70">Journée : {day.title}</p>
        <FormInput label="Titre" error={errors.title?.message} {...register('title', { required: 'Le titre est requis.', maxLength: { value: 190, message: '190 caractères maximum.' } })} />
        <FormInput as="textarea" label="Description" error={errors.description?.message} {...register('description', { maxLength: { value: 3000, message: '3 000 caractères maximum.' } })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput label="Début" type="time" error={errors.startsAt?.message} {...register('startsAt')} />
          <FormInput label="Fin" type="time" error={errors.endsAt?.message} {...register('endsAt', {
            validate: (value, values) => !value || !values.startsAt || value > values.startsAt || 'La fin doit être après le début.',
          })} />
        </div>
        <FormInput label="Lieu" error={errors.location?.message} {...register('location', { maxLength: { value: 190, message: '190 caractères maximum.' } })} />
        <div className="flex justify-end gap-3">
          <Button variant="outlineDark" onClick={onClose}>Annuler</Button>
          <Button type="submit" loading={isSubmitting}>Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function Editions() {
  const [page, setPage] = useState(1)
  const { data, setData, status, error, reload } = useResource(() => getEditions(page))
  const initialLoad = useRef(true)
  const selectionPage = useRef(1)
  const [selectedId, setSelectedId] = useState(null)
  const [selectedEdition, setSelectedEdition] = useState(null)
  const [creating, setCreating] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [eventModal, setEventModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: DEFAULT_VALUES })
  const { fields, append, remove, move } = useFieldArray({ control, name: 'program', keyName: 'fieldId' })
  const watchedDays = watch('program')
  const watchedYear = watch('year')
  const selected = creating
    ? { id: null, year: watchedYear, status: 'draft', program: [] }
    : selectedEdition

  useEffect(() => {
    const loadedPage = Number(data?.meta?.current_page ?? 1)
    if (loadedPage !== selectionPage.current) {
      selectionPage.current = loadedPage
      setSelectedId(data?.[0]?.id ?? null)
      setSelectedEdition(null)
      setCreating(false)
      return
    }
    if (!creating && selectedId === null && data?.length) setSelectedId(data[0].id)
  }, [creating, data, selectedId])

  useEffect(() => {
    if (initialLoad.current) {
      initialLoad.current = false
      return
    }
    reload()
  }, [page, reload])

  useEffect(() => {
    if (creating || selectedId === null) return undefined
    let active = true
    setSelectedEdition(null)
    getEdition(selectedId)
      .then((edition) => {
        if (!active) return
        setSelectedEdition(edition)
        reset(formValues(edition))
      })
      .catch((requestError) => toast.error(requestError.message))
    return () => { active = false }
  }, [creating, reset, selectedId])

  const refreshSelected = async (id) => {
    const editions = await getEditions(page)
    setData(editions)
    if (id !== null && id !== undefined) {
      const edition = await getEdition(id)
      setSelectedEdition(edition)
      setSelectedId(edition.id)
      setCreating(false)
      reset(formValues(edition))
    }
    return editions
  }

  const startNewEdition = () => {
    const nextYear = Math.max(...(data || []).map((edition) => Number(edition.year)), new Date().getFullYear()) + 1
    setSelectedEdition(null)
    setSelectedId(null)
    setCreating(true)
    reset({ ...DEFAULT_VALUES, year: nextYear })
  }

  const persist = async (values, nextStatus, successMessage) => {
    const payload = {
      ...(selectedEdition || {}),
      ...values,
      year: Number(values.year),
      status: nextStatus,
      program: values.program.map((day) => ({ ...day })),
    }

    try {
      let saved
      if (creating) {
        saved = await createEdition({ ...payload, status: 'draft' })
        if (nextStatus !== 'draft') {
          saved = await saveEdition({ ...saved, ...payload, id: saved.id, status: nextStatus })
        }
      } else {
        saved = await saveEdition(payload)
      }
      const savedId = saved?.id ?? selectedId
      setCreating(false)
      if (savedId !== null && savedId !== undefined) {
        await refreshSelected(savedId)
      } else {
        const editions = await getEditions(page)
        setData(editions)
        setSelectedId(null)
        setSelectedEdition(null)
        reset(DEFAULT_VALUES)
      }
      toast.success(successMessage)
    } catch (requestError) {
      applyApiValidationErrors(requestError, setError)
      toast.error(requestError.message)
    }
  }

  const submitDraft = handleSubmit((values) => (
    persist(values, creating ? 'draft' : selectedEdition.status, 'Édition enregistrée')
  ))

  const confirmAction = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.type === 'status') {
        await persist(confirm.values, confirm.status, confirm.status === 'published' ? 'Édition publiée' : 'Édition archivée')
      } else if (confirm.type === 'delete-edition') {
        await deleteEdition(confirm.edition.id)
        const editions = await getEditions(page)
        setData(editions)
        setSelectedEdition(null)
        setSelectedId(editions[0]?.id ?? null)
        toast.success('Édition supprimée')
      } else if (confirm.type === 'delete-day') {
        remove(confirm.index)
        toast.info('Journée retirée du formulaire. Enregistrez l’édition pour appliquer la suppression.')
      } else if (confirm.type === 'delete-event') {
        await deleteProgramEvent(confirm.event.id)
        await refreshSelected(confirm.editionId)
        toast.success('Activité supprimée')
      }
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  const addProgramDay = () => append({ id: null, title: '', description: '', eventDate: '', events: [] })
  const reloadForEvents = () => refreshSelected(selectedEdition.id)

  return (
    <>
      <PageHeader title="Éditions">
        <Button icon={Plus} onClick={startNewEdition}>Nouvelle édition</Button>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
          <aside aria-label="Liste des éditions" className={status !== 'success' ? 'lg:col-span-2' : ''}>
            <AsyncView
              status={status}
              error={error}
              reload={reload}
              empty={<EmptyState
                title="Aucune édition pour le moment"
                text="Créez une édition pour commencer à gérer son programme et ses informations."
                action={<Button icon={Plus} onClick={startNewEdition}>Créer la première édition</Button>}
              />}
            >
            <h2 className="mb-3 text-2xl">Liste</h2>
            <ul className="grid gap-2">
              {data?.map((edition) => (
                <li key={edition.id}>
                  <button
                    type="button"
                    onClick={() => { setCreating(false); setSelectedId(edition.id) }}
                    aria-current={edition.id === selectedId && !creating}
                    className={cn('flex w-full items-center justify-between border-l-4 bg-white px-4 py-3 text-left transition-colors hover:bg-gold/10', edition.id === selectedId && !creating ? 'border-gold shadow-md' : 'border-transparent')}
                  >
                    <span className="font-display text-3xl">{edition.year}</span><StatusBadge status={edition.status} />
                  </button>
                </li>
              ))}
            </ul>
            </AsyncView>
          </aside>

          {selected && (
            <form onSubmit={(event) => event.preventDefault()} noValidate className="grid gap-5 bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-3xl">{creating ? 'Nouvelle édition' : `Édition ${selected.year}`}</h2>
                {!creating && <StatusBadge status={selected.status} />}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput label="Année" type="number" error={errors.year?.message} {...register('year', {
                  required: 'Indiquez l’année.',
                  setValueAs: (value) => value === '' ? undefined : Number(value),
                  min: { value: 2000, message: 'L’année doit être au moins 2000.' },
                  max: { value: 2100, message: 'L’année doit être au plus 2100.' },
                  validate: {
                    integer: (value) => Number.isInteger(value) || 'Indiquez une année valide.',
                    unique: (value) => !data?.some((edition) => edition.id !== selectedId && Number(edition.year) === value) || 'Cette année existe déjà.',
                  },
                })} />
                <FormInput label="Titre" error={errors.title?.message} {...register('title', {
                  required: 'Le titre est requis.',
                  maxLength: { value: 190, message: '190 caractères maximum.' },
                })} />
              </div>
              <FormInput label="Thème" error={errors.theme?.message} {...register('theme', { maxLength: { value: 255, message: '255 caractères maximum.' } })} />
              <FormInput as="textarea" label="Description" error={errors.description?.message} {...register('description', { maxLength: { value: 5000, message: '5 000 caractères maximum.' } })} />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput label="Début" type="date" error={errors.startDate?.message} {...register('startDate')} />
                <FormInput label="Fin" type="date" error={errors.endDate?.message} {...register('endDate', {
                  validate: (value) => !value || !watch('startDate') || value >= watch('startDate') || 'La fin doit être égale ou postérieure au début.',
                })} />
              </div>

              <section className="grid gap-4 border-t border-sand pt-5" aria-labelledby="edition-files-title">
                <div>
                  <h3 id="edition-files-title" className="text-2xl">Affiche et communiqué</h3>
                  <p className="mt-1 text-sm text-bark/70">L’affiche s’affiche en grand sur le site. Les informations ci-dessous s’ouvrent par-dessus, au clic.</p>
                </div>
              <div>
                <PhotoUpload
                  label="Affiche officielle"
                  types={POSTER_TYPES}
                  maxMb={10}
                  hint="JPG, PNG, WEBP ou PDF · 10 Mo max"
                  value={watch('poster')}
                  onChange={(file) => setValue('poster', file, { shouldDirty: true })}
                  error={errors.poster?.message}
                />
                {!watch('poster') && selectedEdition?.posterUrl && (
                  selectedEdition.status === 'draft'
                    ? <p className="mt-2 text-sm text-bark/60">Affiche enregistrée; elle sera accessible au public après publication.</p>
                    : <StoredFile url={selectedEdition.posterUrl} label="L’affiche" linkText="Télécharger l’affiche actuelle" isImage={!selectedEdition.posterIsDocument} />
                )}
              </div>

              <div>
                <PhotoUpload
                  label="Communiqué officiel (PDF)"
                  types={['application/pdf']}
                  maxMb={10}
                  hint="PDF · 10 Mo max"
                  value={watch('officialAnnouncementFile')}
                  onChange={(file) => setValue('officialAnnouncementFile', file, { shouldDirty: true })}
                  error={errors.officialAnnouncementFile?.message}
                />
                {!watch('officialAnnouncementFile') && selectedEdition?.officialAnnouncementUrl && (
                  selectedEdition.status === 'draft'
                    ? <p className="mt-2 text-sm text-bark/60">Communiqué enregistré; il sera accessible au public après publication.</p>
                    : <StoredFile url={selectedEdition.officialAnnouncementUrl} label="Le communiqué" linkText="Télécharger le communiqué actuel" isImage={false} />
                )}
              </div>
              </section>

              <section className="grid gap-4 border-t border-sand pt-5" aria-labelledby="edition-details-title">
                <h3 id="edition-details-title" className="text-2xl">Informations de l’édition</h3>
                <p className="-mt-2 text-sm text-bark/70">Chaque champ rempli devient un bouton sur l’affiche (Lieu, Accès et transport, Hébergement, Organisation). Un champ vide n’apparaît pas.</p>
                <FormInput as="textarea" label="Lieu" error={errors.venue?.message} {...register('venue', { maxLength: { value: 5000, message: '5 000 caractères maximum.' } })} />
                <FormInput as="textarea" label="Accès et transport" error={errors.accessTransport?.message} {...register('accessTransport', { maxLength: { value: 5000, message: '5 000 caractères maximum.' } })} />
                <FormInput as="textarea" label="Hébergement" error={errors.accommodation?.message} {...register('accommodation', { maxLength: { value: 5000, message: '5 000 caractères maximum.' } })} />
                <FormInput as="textarea" label="Organisation" error={errors.organization?.message} {...register('organization', { maxLength: { value: 5000, message: '5 000 caractères maximum.' } })} />
                <FormInput as="textarea" label="Contact" hint="Téléphone, e-mail ou autres coordonnées." error={errors.contact?.message} {...register('contact', { maxLength: { value: 5000, message: '5 000 caractères maximum.' } })} />
              </section>

              <section className="grid gap-3" aria-labelledby="program-title">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 id="program-title" className="text-2xl">Programme</h3>
                  <Button variant="outlineDark" size="sm" icon={Plus} onClick={addProgramDay}>Ajouter une journée</Button>
                </div>
                {fields.length === 0 && <p className="bg-sand/50 px-3 py-4 text-center text-sm">Aucune journée au programme.</p>}
                {fields.map((day, index) => {
                  const dayValues = watchedDays?.[index] || day
                  const events = dayValues.events || []
                  return (
                    <fieldset key={day.fieldId} className="grid gap-3 border border-sand p-4">
                      <legend className="px-1 text-sm font-bold">Journée {index + 1}</legend>
                      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                        <FormInput label="Titre de la journée" error={errors.program?.[index]?.title?.message} {...register(`program.${index}.title`, {
                          required: 'Le titre de la journée est requis.',
                          maxLength: { value: 190, message: '190 caractères maximum.' },
                        })} />
                        <div className="flex items-end gap-1">
                          <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0} aria-label={`Monter la journée ${index + 1}`} className="min-h-11 px-2 hover:bg-gold/20 disabled:opacity-30"><ArrowUp size={16} /></button>
                          <button type="button" onClick={() => move(index, index + 1)} disabled={index === fields.length - 1} aria-label={`Descendre la journée ${index + 1}`} className="min-h-11 px-2 hover:bg-gold/20 disabled:opacity-30"><ArrowDown size={16} /></button>
                          <button type="button" onClick={() => setConfirm({ type: 'delete-day', index, title: dayValues.title })} aria-label={`Supprimer la journée ${index + 1}`} className="min-h-11 px-2 text-wine hover:bg-wine/10"><Trash2 size={16} /></button>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <FormInput label="Date" type="date" error={errors.program?.[index]?.eventDate?.message} {...register(`program.${index}.eventDate`)} />
                        <FormInput as="textarea" label="Description" error={errors.program?.[index]?.description?.message} {...register(`program.${index}.description`, { maxLength: { value: 3000, message: '3 000 caractères maximum.' } })} />
                      </div>
                      <div className="grid gap-2 border-t border-sand pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold">Activités</h4>
                          <Button size="sm" variant="outlineDark" icon={Plus} disabled={!dayValues.id} onClick={() => setEventModal({ day: dayValues, event: null })}>Ajouter une activité</Button>
                        </div>
                        {!dayValues.id && <p className="text-xs text-bark/60">Enregistrez d’abord la journée pour pouvoir lui ajouter des activités.</p>}
                        {events.map((event) => (
                          <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 bg-cream px-3 py-2 text-sm">
                            <span>{event.startsAt ? `${event.startsAt} · ` : ''}{event.title}</span>
                            <span className="flex gap-1">
                              <button type="button" aria-label={`Modifier ${event.title}`} onClick={() => setEventModal({ day: dayValues, event })} className="p-2 hover:bg-gold/20"><Pencil size={15} /></button>
                              <button type="button" aria-label={`Supprimer ${event.title}`} onClick={() => setConfirm({ type: 'delete-event', event, editionId: selectedEdition.id })} className="p-2 text-wine hover:bg-wine/10"><Trash2 size={15} /></button>
                            </span>
                          </div>
                        ))}
                      </div>
                    </fieldset>
                  )
                })}
                {errors.program?.message && <p role="alert" className="text-sm text-wine">{errors.program.message}</p>}
              </section>

              <div className="sticky bottom-0 z-10 -mx-5 flex flex-wrap items-center gap-3 bg-white/95 px-5 py-4 shadow-[0_-10px_18px_-14px_rgba(43,23,12,0.45)] backdrop-blur sm:-mx-7 sm:px-7">
                <Button loading={isSubmitting} onClick={submitDraft}>Enregistrer</Button>
                {!creating && selected.status !== 'published' && (
                  <Button variant="dark" loading={isSubmitting} onClick={handleSubmit((values) => setConfirm({ type: 'status', status: 'published', values }))}>Publier</Button>
                )}
                {!creating && selected.status !== 'archived' && (
                  <Button variant="outlineDark" loading={isSubmitting} onClick={handleSubmit((values) => setConfirm({ type: 'status', status: 'archived', values }))}>Archiver</Button>
                )}
                {!creating && selected.status === 'draft' && (
                  <Button variant="danger" icon={Trash2} onClick={() => setConfirm({ type: 'delete-edition', edition: selectedEdition })}>Supprimer le brouillon</Button>
                )}
                <p className="basis-full text-xs text-bark/65">
                  {creating
                    ? 'Enregistrez d’abord en brouillon. Vous pourrez ensuite publier l’édition.'
                    : selected.status === 'draft'
                      ? 'Brouillon : l’édition n’est pas visible sur le site. Cliquez sur Publier quand tout est prêt (dates de début et de fin obligatoires).'
                      : selected.status === 'published'
                        ? 'Publiée : visible sur la page Édition du site. Enregistrez pour mettre à jour les informations.'
                        : 'Archivée : n’apparaît plus comme édition en cours.'}
                </p>
              </div>
            </form>
          )}
      </div>
      <PaginationControls meta={data?.meta} onPageChange={(nextPage) => { setSelectedId(null); setSelectedEdition(null); setCreating(false); setPage(nextPage) }} />

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.type === 'delete-edition' ? 'Supprimer le brouillon' : confirm?.type === 'delete-day' ? 'Retirer la journée' : confirm?.type === 'delete-event' ? 'Supprimer l’activité' : confirm?.status === 'published' ? 'Publier l’édition' : 'Archiver l’édition'}
        confirmLabel={confirm?.type?.startsWith('delete') ? 'Supprimer' : confirm?.type === 'status' ? (confirm.status === 'published' ? 'Publier' : 'Archiver') : 'Confirmer'}
        danger={confirm?.type?.startsWith('delete') || confirm?.status === 'archived'}
        loading={busy || isSubmitting}
        message={
          confirm?.type === 'delete-edition' ? 'Cette action est définitive. L’API n’autorise la suppression que pour un brouillon sans données liées.'
            : confirm?.type === 'delete-day' ? `Retirer « ${confirm.title || 'cette journée'} » du programme ? La suppression sera appliquée à l’enregistrement.`
              : confirm?.type === 'delete-event' ? `Supprimer l’activité « ${confirm.event?.title} » ? Cette action est définitive.`
                : confirm?.status === 'published' ? 'Cette édition deviendra visible sur le site public. Continuer ?'
                  : 'L’édition sera archivée et ne pourra plus être modifiée comme un brouillon. Continuer ?'
        }
        onCancel={() => setConfirm(null)}
        onConfirm={confirmAction}
      />
      {eventModal && (
        <ProgramEventModal
          key={eventModal.event?.id ?? `new-${eventModal.day.id}`}
          day={eventModal.day}
          event={eventModal.event}
          onClose={() => setEventModal(null)}
          onSaved={reloadForEvents}
        />
      )}
    </>
  )
}
