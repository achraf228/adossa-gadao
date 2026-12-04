import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import Modal from '../common/Modal'
import FormInput from '../common/FormInput'
import Button from '../common/Button'
import PhotoUpload from '../forms/PhotoUpload'
import { createNews, updateNews } from '../../services/adminService'
import { applyApiValidationErrors } from '../../utils/formErrors'

const DOCUMENT_TYPES = ['application/pdf']

export default function NewsModal({ open, onClose, announcement = null, onSaved }) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: announcement?.title ?? '',
      body: announcement?.body ?? '',
      editionId: announcement?.edition_id ?? '',
      // Une nouvelle actualité est publiée par défaut : en brouillon, elle reste invisible sur le site.
      status: announcement?.status ?? 'published',
      document: null,
    },
  })

  const submit = async (values) => {
    try {
      const saved = announcement
        ? await updateNews(announcement.id, values)
        : await createNews(values)
      onSaved?.(saved)
      if (values.status === 'published') {
        toast.success(announcement ? 'Actualité mise à jour et visible sur le site' : 'Actualité publiée sur le site')
      } else {
        toast.warning(`Actualité enregistrée en ${values.status === 'archived' ? 'archive' : 'brouillon'} : elle n’apparaît pas sur le site public.`)
      }
      reset()
      onClose()
    } catch (error) {
      applyApiValidationErrors(error, setError)
      toast.error(error.message)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={announcement ? 'Modifier l’actualité' : 'Nouvelle actualité'} size="md">
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <FormInput label="Titre" error={errors.title?.message} {...register('title', {
          required: 'Le titre est requis.',
          maxLength: { value: 190, message: '190 caractères maximum.' },
        })} />
        <FormInput as="textarea" label="Description" error={errors.body?.message} {...register('body', {
          maxLength: { value: 5000, message: '5 000 caractères maximum.' },
        })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput label="ID de l’édition (facultatif)" type="number" error={errors.editionId?.message} {...register('editionId', {
            setValueAs: (value) => value === '' ? null : Number(value),
            min: { value: 1, message: 'Identifiant invalide.' },
          })} />
          <FormInput as="select" label="Statut" hint="Seul le statut « Publiée » affiche l’actualité sur le site." error={errors.status?.message} {...register('status', { required: 'Le statut est requis.' })}>
            <option value="draft">Brouillon</option>
            <option value="published">Publiée</option>
            <option value="archived">Archivée</option>
          </FormInput>
        </div>
        <Controller control={control} name="document" render={({ field }) => (
          <PhotoUpload
            label="Document PDF (facultatif)"
            types={DOCUMENT_TYPES}
            maxMb={10}
            value={field.value}
            onChange={field.onChange}
            error={errors.document?.message}
          />
        )} />
        {announcement?.downloadUrl && !errors.document && <p className="text-xs text-bark/60">Un document est déjà associé. En choisir un nouveau le remplacera.</p>}
        <div className="flex justify-end gap-3">
          <Button variant="outlineDark" onClick={onClose}>Annuler</Button>
          <Button type="submit" loading={isSubmitting}>Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}
