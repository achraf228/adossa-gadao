import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import Modal from '../common/Modal'
import FormInput from '../common/FormInput'
import Button from '../common/Button'
import DemoNotice from '../common/DemoNotice'
import { replyToMessage } from '../../services/adminService'
import { applyApiValidationErrors } from '../../utils/formErrors'

export default function ReplyModal({ message, onClose, onSent }) {
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: { body: '' } })
  const submit = async ({ body }) => {
    try { await replyToMessage(message.id, body); await onSent?.(); toast.success('Réponse envoyée'); reset(); onClose() }
    catch (error) { applyApiValidationErrors(error, setError); toast.error(error.message) }
  }
  return (
    <Modal open={!!message} onClose={onClose} title="Répondre" size="md">
      {message && (
        <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
          <p className="text-sm"><b>À :</b> {message.from} &lt;{message.email}&gt;<br /><b>Objet :</b> Re : {message.subject}</p>
          <FormInput as="textarea" label="Votre réponse" error={errors.body?.message} {...register('body', {
            required: 'Écrivez votre réponse.',
            minLength: { value: 5, message: 'La réponse doit contenir au moins 5 caractères.' },
            maxLength: { value: 5000, message: '5 000 caractères maximum.' },
          })} />
          <DemoNotice children="Mode démonstration : la réponse n’est pas envoyée par e-mail." />
          <div className="flex justify-end gap-3"><Button variant="outlineDark" onClick={onClose}>Annuler</Button><Button type="submit" loading={isSubmitting}>Envoyer la réponse</Button></div>
        </form>
      )}
    </Modal>
  )
}
