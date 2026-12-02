import Button from './Button'

export default function PaginationControls({ meta, onPageChange, className = '' }) {
  if (!meta || meta.last_page <= 1) return null

  return (
    <nav aria-label="Pagination" className={`mt-4 flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <span className="text-sm text-bark/70">Page {meta.current_page} sur {meta.last_page} · {meta.total} résultat(s)</span>
      <div className="flex gap-2">
        <Button variant="outlineDark" disabled={meta.current_page <= 1} onClick={() => onPageChange(meta.current_page - 1)}>Précédent</Button>
        <Button variant="outlineDark" disabled={meta.current_page >= meta.last_page} onClick={() => onPageChange(meta.current_page + 1)}>Suivant</Button>
      </div>
    </nav>
  )
}
