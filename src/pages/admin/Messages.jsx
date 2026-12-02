import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Mail, MailOpen, Reply } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import StatusBadge from '../../components/admin/StatusBadge'
import ReplyModal from '../../components/admin/ReplyModal'
import Button from '../../components/common/Button'
import PaginationControls from '../../components/common/PaginationControls'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import { getMessage, getMessages, setMessageRead } from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { cn, formatDate } from '../../utils/format'

export default function Messages() {
  const [page, setPage] = useState(1)
  const { data, setData, status, error, reload } = useResource(() => getMessages(page))
  const [selectedId, setSelectedId] = useState(null)
  const [selected, setSelected] = useState(null)
  const [reply, setReply] = useState(null)
  const [loadingMessage, setLoadingMessage] = useState(false)
  const initialLoad = useRef(true)

  useEffect(() => {
    if (initialLoad.current) {
      initialLoad.current = false
      return
    }
    setSelected(null)
    setSelectedId(null)
    reload()
  }, [page, reload])

  const refreshMessage = async (id = selectedId) => {
    const messages = await getMessages(page)
    setData(messages)
    if (id !== null && id !== undefined) setSelected(await getMessage(id))
  }

  const mark = async (message, read, silent = false) => {
    try {
      const updated = await setMessageRead(message.id, read)
      setData((list) => list.map((item) => (item.id === message.id ? { ...item, ...updated, read } : item)))
      setSelected((current) => current?.id === message.id ? { ...current, ...updated, read } : current)
      if (!silent) toast.success(read ? 'Message marqué comme lu' : 'Message marqué comme non lu')
    } catch (requestError) {
      toast.error(requestError.message)
    }
  }

  const open = async (message) => {
    setSelectedId(message.id)
    setLoadingMessage(true)
    try {
      let full = await getMessage(message.id)
      if (!full.read) {
        const marked = await setMessageRead(message.id, true)
        full = { ...full, ...marked, replies: full.replies || [] }
      }
      setSelected(full)
      setData((list) => list.map((item) => (item.id === full.id ? { ...item, ...full, read: true } : item)))
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setLoadingMessage(false)
    }
  }

  return (
    <>
      <PageHeader title="Messages">
        <span className="bg-white px-3 py-2 text-sm"><b>{(data || []).filter((message) => !message.read).length}</b> non lu(s)</span>
      </PageHeader>
      <AsyncView status={status} error={error} reload={reload} empty={<EmptyState icon={Mail} title="Boîte vide" text="Les messages envoyés au comité apparaîtront ici." />}>
        <div className="grid gap-5 lg:grid-cols-[22rem_1fr]">
          <ul className="grid content-start gap-2" aria-label="Liste des messages">
            {data?.map((message) => (
              <li key={message.id}>
                <button type="button" onClick={() => open(message)} aria-current={message.id === selectedId} className={cn('w-full border-l-4 bg-white p-4 text-left transition-colors hover:bg-gold/10', message.id === selectedId ? 'border-gold' : 'border-transparent')}>
                  <span className="flex items-center justify-between gap-2"><span className={cn('truncate text-sm', !message.read && 'font-bold')}>{message.from}</span>{!message.read && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold" aria-label="Non lu" />}</span>
                  <span className={cn('mt-0.5 block truncate text-sm', !message.read ? 'font-bold' : 'text-bark/70')}>{message.subject}</span>
                  <span className="mt-1 block text-xs text-bark/55">{formatDate(message.date)}</span>
                </button>
              </li>
            ))}
          </ul>
          <article className="min-h-64 bg-white p-6" aria-live="polite">
            {!selected ? (
              <EmptyState icon={MailOpen} title={loadingMessage ? 'Chargement du message' : 'Sélectionnez un message'} text="Cliquez sur un message pour le lire." className="border-0" />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h2 className="text-3xl">{selected.subject}</h2><p className="mt-1 text-sm text-bark/70">{selected.from} &lt;{selected.email}&gt; · {formatDate(selected.date)}</p></div>
                  <StatusBadge status={selected.read ? 'read' : 'unread'} />
                </div>
                {loadingMessage && <p role="status" className="mt-2 text-xs text-bark/60">Actualisation…</p>}
                <p className="mt-5 whitespace-pre-wrap leading-relaxed">{selected.body}</p>
                {selected.replies?.length > 0 && (
                  <section className="mt-6 grid gap-3 border-t border-sand pt-4" aria-label="Réponses envoyées">
                    <h3 className="text-xl">Réponses</h3>
                    {selected.replies.map((item) => (
                      <article key={item.id} className="border-l-4 border-gold bg-cream p-3">
                        <p className="whitespace-pre-wrap text-sm">{item.body}</p>
                        <p className="mt-2 text-xs text-bark/60">{item.admin || 'Administration'} · {formatDate(item.sent_at)}</p>
                      </article>
                    ))}
                  </section>
                )}
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button icon={Reply} onClick={() => setReply(selected)}>Répondre</Button>
                  <Button variant="outlineDark" onClick={() => mark(selected, !selected.read)}>Marquer comme {selected.read ? 'non lu' : 'lu'}</Button>
                </div>
              </>
            )}
          </article>
        </div>
      </AsyncView>
      <PaginationControls meta={data?.meta} onPageChange={setPage} />
      <ReplyModal message={reply} onClose={() => setReply(null)} onSent={() => refreshMessage(reply?.id)} />
    </>
  )
}
