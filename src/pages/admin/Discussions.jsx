import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Eye, EyeOff, MessageSquare, Trash2 } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import StatusBadge from '../../components/admin/StatusBadge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import PaginationControls from '../../components/common/PaginationControls'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import {
  deleteDiscussion, deleteDiscussionReply, getDiscussionReplies, getDiscussions,
  hideDiscussion, hideDiscussionReply, restoreDiscussion, restoreDiscussionReply,
} from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { cn, formatDate } from '../../utils/format'

export default function Discussions() {
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const { data, setData, status, error, reload } = useResource(() => getDiscussions(filter === 'all' ? undefined : filter, page))
  const [selected, setSelected] = useState(null)
  const [replies, setReplies] = useState([])
  const [loadingReplies, setLoadingReplies] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(null)
  const initialLoad = useRef(true)
  const discussions = data || []

  useEffect(() => {
    if (initialLoad.current) {
      initialLoad.current = false
      return
    }
    reload()
  }, [filter, page, reload])

  const open = async (item) => {
    setSelected(item)
    setReplies([])
    if (item.status !== 'published') return
    setLoadingReplies(true)
    try {
      setReplies(await getDiscussionReplies(item.id))
    } catch (requestError) {
      toast.error(`Impossible de charger les réponses : ${requestError.message}`)
    } finally {
      setLoadingReplies(false)
    }
  }

  const moderateDiscussion = async (item, action) => {
    setBusy(item.id)
    try {
      const updated = action === 'hide' ? await hideDiscussion(item.id) : await restoreDiscussion(item.id)
      setData((list) => list.map((entry) => entry.id === item.id ? { ...entry, ...updated, status: action === 'hide' ? 'hidden' : 'published' } : entry))
      setSelected((current) => current?.id === item.id ? { ...current, ...updated, status: action === 'hide' ? 'hidden' : 'published' } : current)
      if (action === 'restore') {
        const freshReplies = await getDiscussionReplies(item.id)
        setReplies(freshReplies)
      } else setReplies([])
      toast.success(action === 'hide' ? 'Discussion masquée' : 'Discussion rétablie')
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setBusy(null)
    }
  }

  const moderateReply = async (reply, action) => {
    setBusy(reply.id)
    try {
      const updated = action === 'hide'
        ? await hideDiscussionReply(selected.id, reply.id)
        : await restoreDiscussionReply(selected.id, reply.id)
      setReplies((list) => action === 'hide'
        ? list.map((item) => item.id === reply.id ? { ...item, ...updated, status: 'hidden' } : item)
        : list.map((item) => item.id === reply.id ? { ...item, ...updated, status: 'published' } : item))
      toast.success(action === 'hide' ? 'Réponse masquée' : 'Réponse rétablie')
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    setBusy(confirm.item.id)
    try {
      if (confirm.type === 'discussion') {
        await deleteDiscussion(confirm.item.id)
        setData((list) => list.filter((item) => item.id !== confirm.item.id))
        if (selected?.id === confirm.item.id) setSelected(null)
        toast.success('Discussion supprimée')
      } else {
        await deleteDiscussionReply(selected.id, confirm.item.id)
        setReplies((list) => list.filter((item) => item.id !== confirm.item.id))
        toast.success('Réponse supprimée')
      }
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setConfirm(null)
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader title="Discussions" />
      <div role="group" aria-label="Filtrer les discussions" className="mb-5 flex flex-wrap gap-2">
        {[['all', 'Toutes'], ['published', 'Publiées'], ['hidden', 'Masquées']].map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1); setSelected(null) }} className={cn('min-h-10 px-4 text-sm font-bold', filter === value ? 'bg-bark text-gold' : 'bg-white ring-1 ring-brown/30 hover:bg-gold/20')}>{label}</button>)}
      </div>
      <AsyncView status={status} error={error} reload={reload} empty={<EmptyState icon={MessageSquare} title="Aucune discussion" text="Les discussions communautaires apparaîtront ici." />}>
        {discussions.length === 0 ? <EmptyState title="Aucun résultat" text="Aucune discussion ne correspond à ce filtre." /> : (
          <div className="grid gap-5 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
            <ul className="grid content-start gap-2">
              {discussions.map((item) => <li key={item.id}>
                <button type="button" onClick={() => open(item)} aria-current={selected?.id === item.id} className={cn('w-full border-l-4 bg-white p-4 text-left hover:bg-gold/10', selected?.id === item.id ? 'border-gold' : 'border-transparent')}>
                  <span className="flex items-start justify-between gap-2"><b>{item.title}</b><StatusBadge status={item.status} /></span>
                  <span className="mt-1 block text-xs text-bark/60">{item.author?.name || 'Membre'} · {formatDate(item.created_at)}</span>
                  <span className="mt-2 block text-xs text-bark/70">{item.replies_count || 0} réponse(s)</span>
                </button>
              </li>)}
            </ul>
            <article className="min-h-64 bg-white p-6">
              {!selected ? <EmptyState icon={MessageSquare} title="Sélectionnez une discussion" text="Son contenu et ses réponses s’afficheront ici." className="border-0" /> : <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h2 className="text-3xl">{selected.title}</h2><p className="mt-1 text-sm text-bark/60">{selected.author?.name || 'Membre'} · {formatDate(selected.created_at)}</p></div>
                  <StatusBadge status={selected.status} />
                </div>
                <p className="mt-5 whitespace-pre-wrap leading-relaxed">{selected.content}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {selected.status === 'published'
                    ? <Button icon={EyeOff} variant="outlineDark" loading={busy === selected.id} onClick={() => moderateDiscussion(selected, 'hide')}>Masquer</Button>
                    : <Button icon={Eye} loading={busy === selected.id} onClick={() => moderateDiscussion(selected, 'restore')}>Rétablir</Button>}
                  <Button icon={Trash2} variant="danger" onClick={() => setConfirm({ type: 'discussion', item: selected })}>Supprimer</Button>
                </div>
                <section className="mt-7 border-t border-sand pt-5">
                  <h3 className="text-2xl">Réponses ({selected.replies_count || replies.length})</h3>
                  {selected.status !== 'published'
                    ? <p className="mt-3 text-sm text-bark/65">Les réponses d’une discussion masquée ne sont pas exposées par une route de lecture admin.</p>
                    : loadingReplies
                      ? <p role="status" className="mt-3 text-sm">Chargement des réponses…</p>
                      : replies.length === 0
                        ? <p className="mt-3 text-sm text-bark/65">Aucune réponse publiée.</p>
                        : <ul className="mt-3 grid gap-3">{replies.map((reply) => <li key={reply.id} className="border-l-4 border-gold bg-cream p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2"><p className="text-xs font-bold">{reply.author?.name || 'Membre'} · {formatDate(reply.created_at)}</p><StatusBadge status={reply.status} /></div>
                          <p className="mt-2 whitespace-pre-wrap text-sm">{reply.content}</p>
                          <div className="mt-3 flex gap-2">{reply.status === 'published'
                            ? <Button size="sm" variant="outlineDark" icon={EyeOff} loading={busy === reply.id} onClick={() => moderateReply(reply, 'hide')}>Masquer</Button>
                            : <Button size="sm" icon={Eye} loading={busy === reply.id} onClick={() => moderateReply(reply, 'restore')}>Rétablir</Button>}
                            <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirm({ type: 'reply', item: reply })}>Supprimer</Button>
                          </div>
                        </li>)}</ul>}
                </section>
              </>}
            </article>
          </div>
        )}
      </AsyncView>
      <PaginationControls meta={data?.meta} onPageChange={(nextPage) => { setPage(nextPage); setSelected(null); setReplies([]) }} />
      <ConfirmDialog open={!!confirm} danger title={confirm?.type === 'reply' ? 'Supprimer la réponse' : 'Supprimer la discussion'} confirmLabel="Supprimer" message="Cette suppression est définitive." onCancel={() => setConfirm(null)} onConfirm={remove} loading={Boolean(busy)} />
    </>
  )
}
