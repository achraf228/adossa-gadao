import { useState } from 'react'
import { toast } from 'sonner'
import ConfirmDialog from '../components/common/ConfirmDialog'
import { setCandidatureStatus } from '../services/adminService'
import FormInput from '../components/common/FormInput'

/** Valider / refuser une candidature (refus avec confirmation). `dialog` est à rendre dans la page. */
export function useCandidatureActions(setData, onChanged) {
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')

  const apply = async (c, status, rejectionReason = '') => {
    setBusy(true)
    try {
      const updated = await setCandidatureStatus(c.id, status, rejectionReason)
      setData((list) => list.map((x) => (x.id === c.id ? { ...x, ...updated, status, rejection_reason: rejectionReason || x.rejection_reason } : x)))
      await onChanged?.()
      toast.success(status === 'validated' ? `${c.name} : candidature validée` : `${c.name} : candidature refusée`)
      setTarget(null)
    } catch (error) {
      const message = error.errors?.rejection_reason?.[0]
      if (message) setReasonError(message)
      toast.error(error.message)
    } finally { setBusy(false) }
  }

  const beginReject = (candidate) => {
    setReason('')
    setReasonError('')
    setTarget(candidate)
  }

  const dialog = (
    <ConfirmDialog open={!!target} danger title="Refuser la candidature" confirmLabel="Refuser" loading={busy}
      message={`Voulez-vous vraiment refuser la candidature de ${target?.name} ?`}
      onConfirm={() => apply(target, 'refused', reason)} onCancel={() => setTarget(null)}>
      <p>Voulez-vous vraiment refuser la candidature de {target?.name} ?</p>
      <FormInput as="textarea" label="Motif du refus (facultatif)" error={reasonError} value={reason} onChange={(event) => { setReason(event.target.value); setReasonError('') }} maxLength={1000} />
    </ConfirmDialog>
  )
  return { validate: (c) => apply(c, 'validated'), refuse: beginReject, dialog }
}
