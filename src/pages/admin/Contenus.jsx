import { Controller, useForm } from 'react-hook-form'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, Newspaper, Plus, Pencil, Trash2 } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import NewsModal from '../../components/admin/NewsModal'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import FormInput from '../../components/common/FormInput'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import Modal from '../../components/common/Modal'
import PaginationControls from '../../components/common/PaginationControls'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import PhotoUpload from '../../components/forms/PhotoUpload'
import {
  createCultureText,
  deleteCultureText,
  deleteNews,
  downloadNewsDocument,
  getCultureText,
  getCultureTexts,
  getNews,
  publishCultureText,
  unpublishCultureText,
  updateCultureText,
  updateNews,
} from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { applyApiValidationErrors } from '../../utils/formErrors'
import { cn } from '../../utils/format'

const CATEGORIES = ['histoire', 'gadao', 'kosso', 'tenues', 'symboles', 'traditions', 'actualites']
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function CulturalContentModal({ item, onClose, onSaved }) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: item?.title ?? '',
      category: item?.category ?? 'histoire',
      excerpt: item?.excerpt ?? '',
      content: item?.content ?? '',
      coverImage: null,
    },
  })

  const submit = async (values) => {
    try {
      if (item) await updateCultureText(item.id, values)
      else await onSaved(await createCultureText(values))
      if (item) await onSaved()
      toast.success(item ? 'Contenu mis à jour' : 'Contenu créé en brouillon')
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(error.message)
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Modifier le contenu' : 'Nouveau contenu culturel'} size="lg">
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <FormInput label="Titre" error={errors.title?.message} {...register('title', {
          required: 'Le titre est requis.',
          maxLength: { value: 200, message: '200 caractères maximum.' },
        })} />
        <FormInput as="select" label="Catégorie" error={errors.category?.message} {...register('category', { required: 'La catégorie est requise.' })}>
          {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
        </FormInput>
        <FormInput as="textarea" label="Extrait" error={errors.excerpt?.message} {...register('excerpt', { maxLength: { value: 500, message: '500 caractères maximum.' } })} />
        <FormInput as="textarea" label="Contenu (texte ou Markdown)" error={errors.content?.message} {...register('content', { maxLength: { value: 100000, message: '100 000 caractères maximum.' } })} />
        <Controller control={control} name="coverImage" render={({ field }) => (
          <PhotoUpload label="Image de couverture (facultative)" types={IMAGE_TYPES} maxMb={5} value={field.value} onChange={field.onChange} error={errors.coverImage?.message} />
        )} />
        {item?.cover_url && <a className="text-sm font-bold text-wine underline" href={item.cover_url} target="_blank" rel="noreferrer">Voir l’image actuelle</a>}
        <div className="flex justify-end gap-3">
          <Button variant="outlineDark" onClick={onClose}>Annuler</Button>
          <Button type="submit" loading={isSubmitting}>Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function Contenus() {
  const [tab, setTab] = useState('culture')
  const [culturePage, setCulturePage] = useState(1)
  const [newsPage, setNewsPage] = useState(1)
  const culture = useResource(() => getCultureTexts(culturePage))
  const news = useResource(() => getNews(newsPage))
  const firstCultureLoad = useRef(true)
  const firstNewsLoad = useRef(true)
  const [newsOpen, setNewsOpen] = useState(false)
  const [editingNews, setEditingNews] = useState(null)
  const [editingCulture, setEditingCulture] = useState(null)
  const [cultureOpen, setCultureOpen] = useState(false)
  const [toDelete, setToDelete] = useState(null)
  const [busy, setBusy] = useState(false)

  const reloadCulture = async () => culture.setData(await getCultureTexts(culturePage))
  const reloadNews = async () => news.setData(await getNews(newsPage))

  useEffect(() => {
    if (firstCultureLoad.current) {
      firstCultureLoad.current = false
      return
    }
    culture.reload()
  }, [culturePage, culture.reload])

  useEffect(() => {
    if (firstNewsLoad.current) {
      firstNewsLoad.current = false
      return
    }
    news.reload()
  }, [newsPage, news.reload])

  const openCultureEditor = async (item) => {
    if (!item) {
      setEditingCulture(null)
      setCultureOpen(true)
      return
    }
    try {
      setEditingCulture(await getCultureText(item.id))
      setCultureOpen(true)
    } catch (error) {
      toast.error(error.message)
    }
  }

  const toggleCulturePublish = async (item) => {
    try {
      if (item.status === 'published') await unpublishCultureText(item.id)
      else await publishCultureText(item.id)
      await reloadCulture()
      toast.success(item.status === 'published' ? 'Contenu remis en brouillon' : 'Contenu publié')
    } catch (error) {
      toast.error(error.message)
    }
  }

  const toggleNewsPublish = async (item) => {
    try {
      await updateNews(item.id, { status: item.published ? 'draft' : 'published' })
      await reloadNews()
      toast.success(item.published ? 'Actualité dépubliée' : 'Actualité publiée')
    } catch (error) {
      toast.error(error.message)
    }
  }

  const remove = async () => {
    if (!toDelete) return
    setBusy(true)
    try {
      if (toDelete.type === 'culture') {
        await deleteCultureText(toDelete.item.id)
        await reloadCulture()
      } else {
        await deleteNews(toDelete.item.id)
        await reloadNews()
      }
      toast.success(toDelete.type === 'culture' ? 'Contenu supprimé' : 'Actualité supprimée')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
      setToDelete(null)
    }
  }

  const download = async (item) => {
    try {
      downloadBlob(await downloadNewsDocument(item.id), `${item.title}.pdf`)
    } catch (error) {
      toast.error(error.message)
    }
  }

  return (
    <>
      <PageHeader title="Contenus">
        <Button icon={Plus} onClick={() => (tab === 'culture' ? openCultureEditor(null) : (setEditingNews(null), setNewsOpen(true)))}>
          {tab === 'culture' ? 'Nouveau contenu' : 'Nouvelle actualité'}
        </Button>
      </PageHeader>
      <div role="tablist" aria-label="Type de contenu" className="mb-5 flex gap-2">
        {[['culture', 'Contenus culturels'], ['news', 'Actualités']].map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={cn('min-h-10 px-4 text-sm font-bold', tab === value ? 'bg-bark text-gold' : 'bg-white ring-1 ring-brown/30 hover:bg-gold/20')}>{label}</button>
        ))}
      </div>

      {tab === 'culture' ? (
        <AsyncView status={culture.status} error={culture.error} reload={culture.reload} empty={<EmptyState title="Aucun contenu culturel" text="Ajoutez un contenu pour le site." />}>
          <ul className="grid gap-3 lg:grid-cols-2">
            {culture.data?.map((item) => (
              <li key={item.id} className="grid gap-3 border-t-4 border-gold bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><h2 className="text-2xl">{item.title}</h2><p className="text-xs text-bark/60">{item.category}</p></div>
                  <Badge tone={item.status === 'published' ? 'green' : 'gold'}>{item.status === 'published' ? 'Publié' : 'Brouillon'}</Badge>
                </div>
                {item.excerpt && <p className="text-sm text-bark/75">{item.excerpt}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outlineDark" icon={Pencil} onClick={() => openCultureEditor(item)}>Modifier</Button>
                  <Button size="sm" onClick={() => toggleCulturePublish(item)}>{item.status === 'published' ? 'Dépublier' : 'Publier'}</Button>
                  <Button size="sm" variant="danger" icon={Trash2} onClick={() => setToDelete({ type: 'culture', item })}>Supprimer</Button>
                </div>
              </li>
            ))}
          </ul>
        </AsyncView>
      ) : (
        <AsyncView status={news.status} error={news.error} reload={news.reload} empty={<EmptyState icon={Newspaper} title="Aucune actualité" text="Créez la première actualité du site." />}>
          <ul className="grid gap-3">
            {news.data?.map((item) => (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 bg-white p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-2xl">{item.title}</h2><Badge tone={item.published ? 'green' : 'gold'}>{item.published ? 'Publiée' : 'Brouillon'}</Badge></div>
                  <p className="mt-1 text-xs text-bark/60">{item.date}</p>
                  {item.body && <p className="mt-2 text-sm">{item.body}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outlineDark" icon={Pencil} onClick={() => { setEditingNews(item); setNewsOpen(true) }}>Modifier</Button>
                  <Button size="sm" onClick={() => toggleNewsPublish(item)}>{item.published ? 'Dépublier' : 'Publier'}</Button>
                  {item.downloadUrl && <Button size="sm" variant="outlineDark" icon={Download} onClick={() => download(item)}>Télécharger</Button>}
                  <Button size="sm" variant="danger" icon={Trash2} aria-label={`Supprimer ${item.title}`} onClick={() => setToDelete({ type: 'news', item })}>Supprimer</Button>
                </div>
              </li>
            ))}
          </ul>
        </AsyncView>
      )}

      <PaginationControls
        meta={tab === 'culture' ? culture.data?.meta : news.data?.meta}
        onPageChange={tab === 'culture' ? setCulturePage : setNewsPage}
      />
      <NewsModal
        key={editingNews?.id ?? 'new-announcement'}
        open={newsOpen}
        announcement={editingNews}
        onClose={() => { setNewsOpen(false); setEditingNews(null) }}
        onSaved={reloadNews}
      />
      {cultureOpen && (
        <CulturalContentModal
          key={editingCulture?.id ?? 'new-cultural-content'}
          item={editingCulture}
          onClose={() => { setCultureOpen(false); setEditingCulture(null) }}
          onSaved={reloadCulture}
        />
      )}
      <ConfirmDialog
        open={!!toDelete}
        danger
        title={toDelete?.type === 'culture' ? 'Supprimer le contenu' : 'Supprimer l’actualité'}
        confirmLabel="Supprimer"
        loading={busy}
        message={`Supprimer « ${toDelete?.item.title} » ? Cette action est définitive.`}
        onCancel={() => setToDelete(null)}
        onConfirm={remove}
      />
    </>
  )
}
