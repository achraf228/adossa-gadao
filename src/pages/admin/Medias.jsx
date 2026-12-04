import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Download, Images, Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import DemoNotice from '../../components/common/DemoNotice'
import FormInput from '../../components/common/FormInput'
import ImagePlaceholder from '../../components/common/ImagePlaceholder'
import Modal from '../../components/common/Modal'
import PaginationControls from '../../components/common/PaginationControls'
import PhotoUpload from '../../components/forms/PhotoUpload'
import Lightbox from '../../components/gallery/Lightbox'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import { addMedia, deleteMedia, getMedia, getMediaFile, getMediaItem, updateMedia } from '../../services/adminService'
import { IS_DEMO } from '../../services/api'
import { useResource } from '../../hooks/useResource'
import { applyApiValidationErrors } from '../../utils/formErrors'
import { IMAGE_TYPES, MEDIA_TYPES } from '../../utils/validators'
import { cn } from '../../utils/format'

const TABS = [['all', 'Tous'], ['photo', 'Photos'], ['video', 'Vidéos'], ['poster', 'Affiches'], ['document', 'Documents']]
const LABEL = { photo: 'Photo', video: 'Vidéo', poster: 'Affiche', document: 'Document' }
const UPLOAD_TYPES = [...MEDIA_TYPES, 'application/pdf']
const CATEGORIES = [['other', 'Autre'], ['ceremony', 'Cérémonie'], ['dance', 'Danse'], ['culture', 'Culture'], ['poster', 'Affiche'], ['announcement', 'Annonce']]
const EMPTY_MEDIA = { title: '', description: '', category: 'other', year: '', editionId: '', isFeatured: false, status: 'published', file: null, thumbnail: null }

export default function Medias() {
  const [page, setPage] = useState(1)
  const { data, setData, status, error, reload } = useResource(() => getMedia(page))
  const [tab, setTab] = useState('all')
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [index, setIndex] = useState(null)
  const [authorizedUrls, setAuthorizedUrls] = useState({})
  const [videoAsset, setVideoAsset] = useState(null)
  const [fullImage, setFullImage] = useState(null)
  const { register, control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: EMPTY_MEDIA })
  const initialLoad = useRef(true)
  const isEditing = Boolean(editing && editing !== 'new')

  useEffect(() => {
    if (editing === 'new') reset(EMPTY_MEDIA)
    else if (editing && editing !== 'new') reset({
      ...EMPTY_MEDIA,
      ...editing,
      editionId: editing.edition_id ?? editing.editionId ?? '',
      isFeatured: editing.is_featured ?? editing.isFeatured ?? false,
      file: null,
      thumbnail: null,
    })
  }, [editing, reset])

  useEffect(() => {
    if (initialLoad.current) {
      initialLoad.current = false
      return
    }
    reload()
  }, [page, reload])

  useEffect(() => {
    if (IS_DEMO || !data?.length) {
      setAuthorizedUrls({})
      return undefined
    }
    let active = true
    const urls = []
    Promise.all(data.filter((media) => media.mime_type?.startsWith('image/') || media.thumbnail_url).map(async (media) => {
      const blob = await getMediaFile(media.id, Boolean(media.thumbnail_url))
      const url = URL.createObjectURL(blob)
      urls.push(url)
      return [media.id, url]
    })).then((entries) => {
      if (active) setAuthorizedUrls(Object.fromEntries(entries))
      else urls.forEach((url) => URL.revokeObjectURL(url))
    }).catch((requestError) => {
      if (active) toast.error(`Impossible de charger certains aperçus : ${requestError.message}`)
    })
    return () => {
      active = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [data])

  const visibleItems = useMemo(() => (data || []).filter((media) => tab === 'all' || media.type === tab), [data, tab])
  const lightboxItems = useMemo(() => visibleItems.filter((media) => media.type !== 'document'), [visibleItems])
  const items = useMemo(() => visibleItems.map((media) => ({
    ...media,
    src: authorizedUrls[media.id] || media.src,
    fullSrc: media.id === lightboxItems[index]?.id && fullImage?.id === media.id ? fullImage.url : null,
    videoSrc: media.id === lightboxItems[index]?.id && videoAsset?.id === media.id ? videoAsset.url : media.videoSrc,
  })), [authorizedUrls, data, index, lightboxItems, videoAsset, visibleItems])
  const visualItems = useMemo(() => items.filter((media) => media.type !== 'document'), [items])

  useEffect(() => {
    if (index === null || IS_DEMO) return undefined
    const selected = lightboxItems[index]
    if (!selected || selected.type !== 'video' || selected.videoSrc) return undefined
    let active = true
    let url
    getMediaFile(selected.id).then((blob) => {
      url = URL.createObjectURL(blob)
      if (active) setVideoAsset({ id: selected.id, url })
      else URL.revokeObjectURL(url)
    }).catch((requestError) => toast.error(`Impossible de charger la vidéo : ${requestError.message}`))
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [index, lightboxItems])

  useEffect(() => {
    if (index === null || IS_DEMO) return undefined
    const selected = lightboxItems[index]
    if (!selected || selected.type === 'video' || !selected.mime_type?.startsWith('image/')) return undefined
    let active = true
    let url
    getMediaFile(selected.id).then((blob) => {
      url = URL.createObjectURL(blob)
      if (active) setFullImage({ id: selected.id, url })
      else URL.revokeObjectURL(url)
    }).catch((requestError) => toast.error(`Impossible de charger l’image : ${requestError.message}`))
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [index, lightboxItems])

  const openEditor = async (media) => {
    if (!media) {
      setEditing('new')
      return
    }
    try {
      setEditing(await getMediaItem(media.id))
    } catch (requestError) {
      toast.error(requestError.message)
    }
  }

  const submit = async (values) => {
    const payload = {
      title: values.title.trim(),
      description: values.description.trim() || null,
      category: values.category,
      year: values.year ? Number(values.year) : null,
      editionId: values.editionId ? Number(values.editionId) : null,
      isFeatured: values.isFeatured,
      status: values.status,
      file: values.file,
      thumbnail: values.thumbnail,
    }
    if (!isEditing && !payload.file) {
      setError('file', { type: 'required', message: 'Sélectionnez un fichier média.' })
      return
    }
    try {
      if (isEditing) await updateMedia(editing.id, payload)
      else await addMedia(payload)
      setData(await getMedia(page))
      toast.success(isEditing ? 'Média modifié' : 'Média ajouté')
      if (payload.status !== 'published') toast.warning('Ce média n’est pas publié : il n’apparaît pas dans les archives du site.')
      setEditing(null)
    } catch (requestError) {
      applyApiValidationErrors(requestError, setError)
      toast.error(requestError.message)
    }
  }

  const remove = async () => {
    try {
      await deleteMedia(toDelete.id)
      setData(await getMedia(page))
      toast.success('Média supprimé')
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setToDelete(null)
    }
  }

  const openLightbox = (media) => {
    if (media.type === 'document') {
      download(media)
      return
    }
    setIndex(lightboxItems.findIndex((item) => item.id === media.id))
  }

  const download = async (media) => {
    try {
      const url = URL.createObjectURL(await getMediaFile(media.id))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = media.original_name || media.title
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (requestError) {
      toast.error(`Impossible de télécharger le document : ${requestError.message}`)
    }
  }

  return (
    <>
      <PageHeader title="Médias"><Button icon={Plus} onClick={() => openEditor(null)}>Ajouter un média</Button></PageHeader>
      <DemoNotice className="mb-5" />
      <div role="group" aria-label="Filtrer par type" className="mb-5 flex flex-wrap gap-2">
        {TABS.map(([value, label]) => <button key={value} type="button" aria-pressed={tab === value} onClick={() => { setTab(value); setIndex(null) }} className={cn('min-h-10 px-4 text-sm font-bold', tab === value ? 'bg-bark text-gold' : 'bg-white ring-1 ring-brown/30 hover:bg-gold/20')}>{label}</button>)}
      </div>
      <AsyncView status={status} error={error} reload={reload} empty={<EmptyState icon={Images} title="Aucun média" text="Ajoutez des photos, vidéos ou affiches." action={<Button icon={Plus} onClick={() => openEditor(null)}>Ajouter un média</Button>} />}>
        {items.length === 0 ? <EmptyState title="Aucun média de ce type" /> : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {items.map((media) => (
              <li key={media.id} className="group relative bg-white">
                <button type="button" onClick={() => openLightbox(media)} aria-label={media.type === 'document' ? `Télécharger : ${media.title}` : `Agrandir : ${media.title}`} className="block aspect-[4/3] w-full overflow-hidden">
                  <div className="h-full w-full transition-transform duration-500 group-hover:scale-105"><ImagePlaceholder src={media.src} tone={media.tone} kind={media.type} label={LABEL[media.type]} /></div>
                </button>
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <div className="min-w-0"><p className="truncate text-xs font-bold">{media.title}</p><div className="mt-1 flex gap-1"><Badge tone="dark">{LABEL[media.type]}</Badge><Badge tone="gold">{media.year || '—'}</Badge></div></div>
                  <span className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => openEditor(media)} aria-label={`Modifier ${media.title}`} className="p-2 text-bark hover:bg-gold/10"><Pencil size={17} /></button>
                    {media.type === 'document' && <button type="button" onClick={() => download(media)} aria-label={`Télécharger ${media.title}`} className="p-2 text-bark hover:bg-gold/10"><Download size={17} /></button>}
                    <button type="button" onClick={() => setToDelete(media)} aria-label={`Supprimer ${media.title}`} className="p-2 text-wine hover:bg-wine/10"><Trash2 size={17} /></button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AsyncView>

      <PaginationControls meta={data?.meta} onPageChange={setPage} />
      <Modal open={!!editing} onClose={() => setEditing(null)} title={isEditing ? 'Modifier le média' : 'Ajouter un média'} size="md">
        {editing && <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
          <FormInput label="Titre" error={errors.title?.message} {...register('title', { required: 'Le titre est obligatoire.', maxLength: { value: 190, message: '190 caractères maximum.' } })} />
          <FormInput as="textarea" label="Description" error={errors.description?.message} {...register('description', { maxLength: { value: 3000, message: '3 000 caractères maximum.' } })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput as="select" label="Catégorie" error={errors.category?.message} {...register('category', { required: 'Choisissez une catégorie.' })}>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</FormInput>
            <FormInput label="Année" type="number" error={errors.year?.message} {...register('year', { validate: (value) => !value || (Number(value) >= 1950 && Number(value) <= 2100) || 'L’année doit être comprise entre 1950 et 2100.' })} />
          </div>
          <FormInput label="ID de l’édition (facultatif)" type="number" error={errors.editionId?.message} {...register('editionId', { validate: (value) => !value || (Number.isInteger(Number(value)) && Number(value) > 0) || 'Indiquez un identifiant d’édition valide.' })} />
          <FormInput as="select" label="Statut" hint="Seul le statut « Publié » affiche le média dans les archives du site." error={errors.status?.message} {...register('status')}><option value="draft">Brouillon</option><option value="published">Publié</option><option value="archived">Archivé</option></FormInput>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('isFeatured')} />Mettre ce média en avant</label>
          <Controller control={control} name="file" rules={{ required: !isEditing ? 'Sélectionnez un fichier média.' : false }} render={({ field, fieldState }) => (
            <PhotoUpload label={isEditing ? 'Remplacer le fichier (facultatif)' : 'Fichier média'} types={UPLOAD_TYPES} maxMb={100} hint="JPG, PNG, WEBP, MP4, WEBM, PDF · 100 Mo maximum" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />)} />
          <Controller control={control} name="thumbnail" render={({ field, fieldState }) => (
            <PhotoUpload label="Miniature (facultative)" types={IMAGE_TYPES} maxMb={5} value={field.value} onChange={field.onChange} error={fieldState.error?.message} />)} />
          <div className="flex justify-end gap-3"><Button variant="outlineDark" onClick={() => setEditing(null)}>Annuler</Button><Button type="submit" loading={isSubmitting}>{isEditing ? 'Enregistrer' : 'Ajouter'}</Button></div>
        </form>}
      </Modal>
      <ConfirmDialog open={!!toDelete} danger title="Supprimer le média" confirmLabel="Supprimer" message={`Supprimer « ${toDelete?.title} » ? Cette action est définitive.`} onCancel={() => setToDelete(null)} onConfirm={remove} />
      <Lightbox items={visualItems} index={index} onClose={() => setIndex(null)} onIndex={setIndex} />
    </>
  )
}
