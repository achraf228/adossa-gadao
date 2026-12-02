import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Flag } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import StatusBadge from '../../components/admin/StatusBadge'
import Button from '../../components/common/Button'
import { EmptyState, ErrorState, Loader } from '../../components/common/StateBlock'
import { getReports, reviewReport } from '../../services/adminService'
import { formatDate } from '../../utils/format'

const STATUSES = [['open', 'À traiter'], ['reviewed', 'Examinés'], ['dismissed', 'Écartés']]
const REASONS = { spam: 'Indésirable', inappropriate: 'Contenu inapproprié', harassment: 'Harcèlement', misinformation: 'Désinformation', other: 'Autre' }

export default function Signalements() {
  const [filter, setFilter] = useState('open')
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState(null)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)

  const load = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      const reports = await getReports(filter, page)
      setRows(reports)
      setMeta(reports.meta || null)
      setStatus(reports.length ? 'success' : 'empty')
    } catch (requestError) {
      setError(requestError)
      setStatus('error')
    }
  }, [filter, page])

  useEffect(() => { load() }, [load])

  const review = async (report, nextStatus) => {
    setBusy(report.id)
    try {
      await reviewReport(report.id, { status: nextStatus })
      toast.success(nextStatus === 'reviewed' ? 'Signalement marqué comme examiné' : 'Signalement écarté')
      await load()
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader title="Signalements" />
      <div role="group" aria-label="Filtrer les signalements" className="mb-5 flex flex-wrap gap-2">
        {STATUSES.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1) }} className={`min-h-10 px-4 text-sm font-bold ${filter === value ? 'bg-bark text-gold' : 'bg-white ring-1 ring-brown/30 hover:bg-gold/20'}`}>{label}</button>)}
      </div>
      {status === 'loading' ? <Loader /> : status === 'error' ? <ErrorState message={error?.message} onRetry={load} /> : status === 'empty'
        ? <EmptyState icon={Flag} title="Aucun signalement" text="Aucun signalement pour ce statut." />
        : <ul className="grid gap-4">{rows.map((report) => <li key={report.id} className="border-t-4 border-gold bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-xl">{REASONS[report.reason] || report.reason}</h2><p className="mt-1 text-xs text-bark/60">{report.reporter?.name || 'Membre'} · {formatDate(report.created_at)}</p></div>
            <StatusBadge status={report.status} />
          </div>
          <p className="mt-4 whitespace-pre-wrap text-sm">{report.details || 'Aucun détail fourni.'}</p>
          <div className="mt-4 border-l-4 border-sand bg-cream p-3 text-sm">
            <p className="font-bold">Contenu signalé · {report.target_type?.split('\\').pop() === 'DiscussionReply' ? 'Réponse' : 'Discussion'} #{report.target_id}</p>
            <p className="mt-1">{report.target_excerpt || 'Le contenu n’est plus disponible.'}</p>
          </div>
          {report.status === 'open' && <div className="mt-4 flex flex-wrap gap-2">
            <Button loading={busy === report.id} onClick={() => review(report, 'reviewed')}>Marquer comme examiné</Button>
            <Button variant="outlineDark" disabled={Boolean(busy)} onClick={() => review(report, 'dismissed')}>Écarter</Button>
          </div>}
        </li>)}</ul>}
      {meta && meta.last_page > 1 && <div className="mt-4 flex items-center justify-between gap-4">
        <span className="text-sm text-bark/70">Page {meta.current_page} sur {meta.last_page} · {meta.total} signalement(s)</span>
        <div className="flex gap-2"><Button variant="outlineDark" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Précédent</Button><Button variant="outlineDark" disabled={page >= meta.last_page} onClick={() => setPage((value) => value + 1)}>Suivant</Button></div>
      </div>}
    </>
  )
}
