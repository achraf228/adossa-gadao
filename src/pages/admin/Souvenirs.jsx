import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Quote, Trash2 } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import StatusBadge from '../../components/admin/StatusBadge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import FormInput from '../../components/common/FormInput'
import Modal from '../../components/common/Modal'
import PaginationControls from '../../components/common/PaginationControls'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import { approveMemory, deleteMemory, getMemories, rejectMemory } from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { applyApiValidationErrors } from '../../utils/formErrors'
import { cn, formatDate } from '../../utils/format'

const FILTERS = [['all', 'Tous'], ['pending', 'En attente'], ['published', 'Publiés'], ['rejected', 'Refusés']]

export default function Souvenirs() {
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const { data, setData, status, error, reload } = useResource(() => getMemories(filter === 'all' ? undefined : filter, page))
  const [rejecting, setRejecting] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [busy, setBusy] = useState(null)
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: { rejection_reason: '' } })
  const initialLoad = useRef(true)
  const memories = data || []

  useEffect(() => {
    if (initialLoad.current) {
      initialLoad.current = false
      return
    }
    reload()
  }, [filter, page, reload])

  const refresh = async () => setData(await getMemories(filter === 'all' ? undefined : filter, page))
  const approve = async (memory) => {
    setBusy(memory.id)
    try {
      await approveMemory(memory.id)
      await refresh()
      toast.success('Souvenir publié')
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setBusy(null)
    }
  }

  const reject = async ({ rejection_reason }) => {
    setBusy(rejecting.id)
    try {
      await rejectMemory(rejecting.id, rejection_reason.trim() || null)
      await refresh()
      toast.success('Souvenir refusé')
      setRejecting(null)
      reset()
    } catch (requestError) {
      applyApiValidationErrors(requestError, setError)
      toast.error(requestError.message)
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    setBusy(toDelete.id)
    try {
      await deleteMemory(toDelete.id)
      setData((list) => list.filter((memory) => memory.id !== toDelete.id))
      toast.success('Souvenir supprimé')
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setToDelete(null)
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader title="Souvenirs" />
      <div role="group" aria-label="Filtrer les souvenirs" className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1) }} className={cn('min-h-10 px-4 text-sm font-bold', filter === value ? 'bg-bark text-gold' : 'bg-white ring-1 ring-brown/30 hover:bg-gold/20')}>{label}</button>)}
      </div>
      <AsyncView status={status} error={error} reload={reload} empty={<EmptyState icon={Quote} title="Aucun souvenir" text="Les contributions des membres apparaîtront ici." />}>
        {memories.length === 0 ? <EmptyState title="Aucun résultat" text="Aucun souvenir ne correspond à ce filtre." /> : (
          <ul className="grid gap-4">
            {memories.map((memory) => <li key={memory.id} className="border-t-4 border-gold bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-2xl">{memory.title}</h2><p className="mt-1 text-xs text-bark/60">{memory.author?.name || 'Membre'} · {formatDate(memory.created_at)}</p></div>
                <StatusBadge status={memory.status} />
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{memory.content}</p>
              {memory.rejection_reason && <p className="mt-3 border-l-4 border-wine bg-wine/5 p-3 text-sm"><b>Motif de refus :</b> {memory.rejection_reason}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {memory.status === 'pending' && <>
                  <Button loading={busy === memory.id} onClick={() => approve(memory)}>Approuver et publier</Button>
                  <Button variant="outlineDark" disabled={Boolean(busy)} onClick={() => { setRejecting(memory); reset({ rejection_reason: '' }) }}>Refuser</Button>
                </>}
                <Button variant="danger" icon={Trash2} disabled={Boolean(busy)} onClick={() => setToDelete(memory)}>Supprimer</Button>
              </div>
            </li>)}
          </ul>
        )}
      </AsyncView>
      <PaginationControls meta={data?.meta} onPageChange={setPage} />
      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Refuser le souvenir" size="md">
        {rejecting && <form onSubmit={handleSubmit(reject)} noValidate className="grid gap-4">
          <p className="text-sm">Vous pouvez préciser la raison du refus. Le champ est facultatif (1 000 caractères maximum).</p>
          <FormInput as="textarea" label="Motif de refus" error={errors.rejection_reason?.message} {...register('rejection_reason', { maxLength: { value: 1000, message: '1 000 caractères maximum.' } })} />
          <div className="flex justify-end gap-3"><Button variant="outlineDark" onClick={() => setRejecting(null)}>Annuler</Button><Button type="submit" variant="danger" loading={isSubmitting}>Confirmer le refus</Button></div>
        </form>}
      </Modal>
      <ConfirmDialog open={!!toDelete} danger title="Supprimer le souvenir" confirmLabel="Supprimer" message="Cette suppression est définitive." onCancel={() => setToDelete(null)} onConfirm={remove} loading={Boolean(busy)} />
    </>
  )
}
