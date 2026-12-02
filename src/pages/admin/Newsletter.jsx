import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, Mail, Search, Trash2 } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import StatusBadge from '../../components/admin/StatusBadge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import DataTable from '../../components/common/DataTable'
import { EmptyState, ErrorState, Loader } from '../../components/common/StateBlock'
import { deleteNewsletterSubscriber, exportNewsletter, getNewsletterSubscribers } from '../../services/adminService'
import { formatDate } from '../../utils/format'

const STATUSES = [['all', 'Tous'], ['subscribed', 'Inscrits'], ['pending', 'En attente'], ['unsubscribed', 'Désinscrits']]

export default function Newsletter() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      const list = await getNewsletterSubscribers({
        ...(filter !== 'all' ? { status: filter } : {}),
        ...(query ? { search: query } : {}),
        page,
      })
      setRows(list)
      setMeta(list.meta || null)
      setStatus(list.length ? 'success' : 'empty')
    } catch (requestError) {
      setError(requestError)
      setStatus('error')
    }
  }, [filter, page, query])

  useEffect(() => { load() }, [load])

  const remove = async () => {
    setBusy(true)
    try {
      await deleteNewsletterSubscriber(toDelete.id)
      toast.success('Abonné supprimé')
      setToDelete(null)
      await load()
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const download = async () => {
    try {
      const blob = await exportNewsletter({
        ...(filter !== 'all' ? { status: filter } : {}),
        ...(query ? { search: query } : {}),
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'abonnes-newsletter.csv'
      anchor.click()
      URL.revokeObjectURL(url)
      toast.success('Export téléchargé')
    } catch (requestError) {
      toast.error(requestError.message)
    }
  }

  return (
    <>
      <PageHeader title="Newsletter"><Button icon={Download} onClick={download}>Exporter CSV</Button></PageHeader>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label="Filtrer les abonnés" className="flex flex-wrap gap-2">
          {STATUSES.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1) }} className={`min-h-10 px-4 text-sm font-bold ${filter === value ? 'bg-bark text-gold' : 'bg-white ring-1 ring-brown/30 hover:bg-gold/20'}`}>{label}</button>)}
        </div>
        <label className="relative block w-full max-w-sm"><Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-bark/50" /><input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Rechercher une adresse e-mail" placeholder="Rechercher une adresse e-mail" className="input-base pl-9" /></label>
      </div>
      {status === 'loading' ? <Loader /> : status === 'error' ? <ErrorState message={error?.message} onRetry={load} /> : status === 'empty'
        ? <EmptyState icon={Mail} title="Aucun abonné" text="Aucun résultat pour les filtres choisis." />
        : <DataTable caption="Abonnés à la newsletter" rows={rows} columns={[
          { key: 'email', header: 'Adresse e-mail', render: (subscriber) => <b>{subscriber.email}</b> },
          { key: 'status', header: 'Statut', render: (subscriber) => <StatusBadge status={subscriber.status} /> },
          { key: 'consent', header: 'Consentement', render: (subscriber) => formatDate(subscriber.consent_at) },
          { key: 'subscribed', header: 'Inscription', render: (subscriber) => formatDate(subscriber.subscribed_at) },
          { key: 'actions', header: 'Action', render: (subscriber) => <Button size="sm" variant="danger" icon={Trash2} aria-label={`Supprimer ${subscriber.email}`} onClick={() => setToDelete(subscriber)} /> },
        ]} />}
      {meta && meta.last_page > 1 && <div className="mt-4 flex items-center justify-between gap-4">
        <span className="text-sm text-bark/70">Page {meta.current_page} sur {meta.last_page} · {meta.total} abonné(s)</span>
        <div className="flex gap-2"><Button variant="outlineDark" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Précédent</Button><Button variant="outlineDark" disabled={page >= meta.last_page} onClick={() => setPage((value) => value + 1)}>Suivant</Button></div>
      </div>}
      <ConfirmDialog open={!!toDelete} danger title="Supprimer l’abonné" confirmLabel="Supprimer" message={`Supprimer l’adresse « ${toDelete?.email} » de la liste ?`} onCancel={() => setToDelete(null)} onConfirm={remove} loading={busy} />
    </>
  )
}
