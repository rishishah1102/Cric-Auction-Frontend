import { pageList } from '../../lib/paging'

// Numbered pager. `total` is the number of pages known so far; `more` adds a next step
// past it when the real total is unknown (cursor paging). Renders nothing for one page.
export default function Pager({ page, total, onPage, more = false, busy = false, label = 'Pages' }) {
  if (total <= 1 && !more) return null
  const last = page >= total - 1 && !more
  return (
    <nav className="pager" aria-label={label}>
      <button type="button" className="pg-btn pg-step" disabled={page === 0 || busy} onClick={() => onPage(page - 1)} aria-label="Previous page">‹</button>
      {pageList(page, total).map((n, i) => (n < 0
        ? <span key={`gap${i}`} className="pg-gap" aria-hidden="true">…</span>
        : <button key={n} type="button" className={`pg-btn num${n === page ? ' on' : ''}`} aria-current={n === page ? 'page' : undefined}
            disabled={busy} onClick={() => n !== page && onPage(n)}>{n + 1}</button>))}
      <button type="button" className="pg-btn pg-step" disabled={last || busy} onClick={() => onPage(page + 1)} aria-label="Next page">
        {busy ? <span className="pg-spin" aria-hidden="true" /> : '›'}
      </button>
      <span className="sr-only" aria-live="polite">Page {page + 1}{more ? '' : ` of ${total}`}</span>
    </nav>
  )
}
