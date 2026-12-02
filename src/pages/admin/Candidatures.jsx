import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, UserCheck } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import StatusBadge from '../../components/admin/StatusBadge'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import DataTable from '../../components/common/DataTable'
import PaginationControls from '../../components/common/PaginationControls'
import ImagePlaceholder from '../../components/common/ImagePlaceholder'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import { exportCandidatures, getCandidature, getCandidaturePhoto, getCandidatures } from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { useCandidatureActions } from '../../hooks/useCandidatureActions'
import { cn, formatDate } from '../../utils/format'

const FILTERS = [['all', 'Toutes'], ['pending', 'En attente'], ['validated', 'Validées'], ['refused', 'Refusées']]

export default function Candidatures() {
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const { data, setData, status, error, reload } = useResource(() => getCandidatures(page, filter))
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [photoSrc, setPhotoSrc] = useState(null)
  const initialLoad = useRef(true)
  const { validate, refuse, dialog } = useCandidatureActions(setData, async () => setData(await getCandidatures(page, filter)))
  const rows = data || []

  useEffect(() => {
    if (initialLoad.current) {
      initialLoad.current = false
      return
    }
    reload()
  }, [filter, page, reload])

  useEffect(() => () => {
    if (photoSrc) URL.revokeObjectURL(photoSrc)
  }, [photoSrc])

  const openCandidate = async (candidate) => {
    setDetail(candidate)
    setPhotoSrc(null)
    setDetailLoading(true)
    try {
      const full = await getCandidature(candidate.id)
      setDetail(full)
      if (full.photo) setPhotoSrc(URL.createObjectURL(await getCandidaturePhoto(full.id)))
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setDetailLoading(false)
    }
  }

  const exportList = async () => {
    try {
      const url = URL.createObjectURL(await exportCandidatures())
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'candidatures.csv'
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (requestError) {
      toast.error(requestError.message)
    }
  }

  const showDetail = (label, value, date = false) => (
    <div key={label} className="flex justify-between gap-3 border-b border-sand pb-1.5">
      <dt className="font-bold">{label}</dt>
      <dd>{value ? (date ? formatDate(value) : value) : '—'}</dd>
    </div>
  )

  return (
    <>
      <PageHeader title="Candidatures">
        <Button size="sm" variant="outlineDark" icon={Download} onClick={exportList}>Exporter CSV</Button>
      </PageHeader>
      <div role="group" aria-label="Filtrer par statut" className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1) }} className={cn('min-h-10 px-4 text-sm font-bold', filter === value ? 'bg-bark text-gold' : 'bg-white ring-1 ring-brown/30 hover:bg-gold/20')}>{label}</button>)}
      </div>
      <AsyncView status={status} error={error} reload={reload} empty={<EmptyState icon={UserCheck} title="Aucune candidature" text="Les candidatures envoyées depuis la page Tem Aliya Kozoh apparaîtront ici." />}>
        <DataTable caption="Liste des candidatures" rows={rows}
          empty={<EmptyState title="Aucun résultat" text="Aucune candidature pour ce statut." />}
          columns={[
            { key: 'name', header: 'Nom', render: (candidate) => <b>{candidate.name}</b> },
            { key: 'neighborhood', header: 'Quartier', render: (candidate) => candidate.neighborhood || candidate.city || '—' },
            { key: 'date', header: 'Reçue le', render: (candidate) => formatDate(candidate.date) },
            { key: 'status', header: 'Statut', render: (candidate) => <StatusBadge status={candidate.status} /> },
            { key: 'action', header: 'Action', render: (candidate) => (
              <span className="flex flex-wrap gap-2">
                <Button size="sm" variant="outlineDark" onClick={() => openCandidate(candidate)}>Détails</Button>
                {candidate.status === 'pending' && <>
                  <Button size="sm" onClick={() => validate(candidate)}>Valider</Button>
                  <Button size="sm" variant="outlineDark" onClick={() => refuse(candidate)}>Refuser</Button>
                </>}
              </span>
            ) },
          ]} />
      </AsyncView>
      <PaginationControls meta={data?.meta} onPageChange={setPage} />

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Détail de la candidature" size="md">
        {detail && (
          <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
            <div className="aspect-[3/4] overflow-hidden"><ImagePlaceholder src={photoSrc} tone="brown" label="Photo reçue" /></div>
            <div>
              {detailLoading && <p role="status" className="text-sm text-bark/60">Chargement du dossier…</p>}
              <h3 className="text-3xl">{detail.name}</h3>
              <div className="mt-2"><StatusBadge status={detail.status} /></div>
              <dl className="mt-4 grid gap-2 text-sm">
                {showDetail('Ville', detail.city)}
                {showDetail('Quartier', detail.neighborhood)}
                {showDetail('Téléphone', detail.phone)}
                {showDetail('Date de naissance', detail.birthDate, true)}
                {showDetail('Reçue le', detail.date, true)}
                {showDetail('Code de suivi', detail.tracking_code)}
                {showDetail('Consentement de publication', detail.public_display_consent ? 'Oui' : 'Non')}
              </dl>
              {detail.rejection_reason && <p className="mt-3 text-sm text-wine"><b>Motif du refus :</b> {detail.rejection_reason}</p>}
              {detail.status === 'pending' && <div className="mt-5 flex gap-2"><Button onClick={() => validate(detail)}>Valider</Button><Button variant="outlineDark" onClick={() => refuse(detail)}>Refuser</Button></div>}
            </div>
          </div>
        )}
      </Modal>
      {dialog}
    </>
  )
}
