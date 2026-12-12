import { useEffect, useState } from 'react'

// 12 fills every row of a 1-, 2-, 3- or 4-column grid, so only the last page can be short.
// List grids that page with this must stick to those column counts.
export const PAGE_SIZE = 12

// Page indexes to show (0-based); -1 marks a gap. Keeps first, last and the neighbours of the current page.
export function pageList(cur, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i)
  const keep = new Set([0, total - 1, cur - 1, cur, cur + 1].filter((n) => n >= 0 && n < total))
  const out = []
  ;[...keep].sort((a, b) => a - b).forEach((n, i, arr) => { if (i && n - arr[i - 1] > 1) out.push(-1); out.push(n) })
  return out
}

// Class for a page's list: slides in from the right going forward, from the left going back.
// Give the list key={page} so it remounts and the animation runs on every change.
export const slideClass = (dir) => (dir > 0 ? 'pg-slide-next' : dir < 0 ? 'pg-slide-prev' : '')

// Client-side paging of a full list. The page resets when `resetKey` changes and is
// clamped when the list shrinks (e.g. the last item on the last page is deleted).
export function usePaged(items, resetKey = '') {
  const [st, setSt] = useState({ key: resetKey, n: 0, dir: 0 })
  const total = Math.max(1, Math.ceil((items?.length || 0) / PAGE_SIZE))
  const page = Math.min(st.key === resetKey ? st.n : 0, total - 1)
  useEffect(() => { if (st.n) window.scrollTo(0, 0) }, [st.n])
  const slice = (items || []).slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  return [slice, { page, total, dir: st.key === resetKey ? st.dir : 0, onPage: (n) => setSt({ key: resetKey, n, dir: Math.sign(n - page) }) }]
}
