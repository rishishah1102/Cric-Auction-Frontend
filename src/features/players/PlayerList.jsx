import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { imgUrl } from '../../lib/cloudinary'
import { formatCr } from '../../lib/format'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Jersey from '../../components/ui/Jersey'
import Pill from '../../components/ui/Pill'
import Segmented from '../../components/ui/Segmented'
import Skeleton from '../../components/ui/Skeleton'
import { useTeams } from '../teams/useTeams'
import { playersKey, useAuction, useHasOverseas } from '../workspace/workspace-context'
import ImportPlayers from './ImportPlayers'
import PlayerSheet from './PlayerSheet'
import { PAGE_SIZE, ROLES, STATUS_FILTERS, STATUS_PILL, roleLabel } from './players-model'
import './players.css'

function useDebounced(value, ms) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

// Photo when the player has one, else a jersey in the team colour (accent until sold).
function Art({ p, color }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className="pl-art">
      {p.photoUrl && !broken
        ? <img src={imgUrl(p.photoUrl, 112)} width={56} height={56} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        : <Jersey number={p.number} color={color || 'var(--volt)'} size={40} />}
    </span>
  )
}

// Page indexes to show (0-based); -1 marks a gap. Keeps first, last and the neighbours of the current page.
function pageList(cur, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i)
  const keep = new Set([0, total - 1, cur - 1, cur, cur + 1].filter((n) => n >= 0 && n < total))
  const out = []
  ;[...keep].sort((a, b) => a - b).forEach((n, i, arr) => { if (i && n - arr[i - 1] > 1) out.push(-1); out.push(n) })
  return out
}

const Row = memo(function Row({ p, team, onOpen }) {
  const os = useHasOverseas()
  const sold = p.status === 'sold' && p.sale
  const [label, tone] = STATUS_PILL[p.status] || [p.status, 'muted']
  return (
    <li className="pl-item">
      <button type="button" className="pl-row" onClick={() => onOpen(p.id)}>
        <Art p={p} color={sold ? team?.color : undefined} />
        <span className="pl-txt">
          <strong className="ellipsis">{p.name}</strong>
          <small className="ellipsis">{[roleLabel(p.role), p.country].filter(Boolean).join(' · ')}{os && p.overseas ? ' · OS' : ''}</small>
        </span>
        <span className="pl-r">
          <b className="num">{formatCr(sold ? p.sale.price : p.basePrice)}</b>
          <Pill tone={tone}>{sold && team ? team.shortCode : label}</Pill>
        </span>
      </button>
    </li>
  )
})

export default function PlayerList() {
  const { auction, isAdmin } = useAuction()
  const id = encodeURIComponent(auction.id)
  const [sp, setSp] = useSearchParams()
  // Filters live in the URL (replace, not push) so a reload or shared link keeps them.
  const status = sp.get('status') || ''
  const role = sp.get('role') || ''
  const q = sp.get('q') || ''
  const [search, setSearch] = useState(q)
  const typed = useDebounced(search.trim(), 250)
  const teams = useTeams(auction.id)
  const teamById = useMemo(() => new Map((teams.data || []).map((t) => [t.id, t])), [teams.data])

  // Stable identity (setSp changes with the URL, so it is read through a ref) so memoised rows skip re-rendering.
  const setSpRef = useRef(setSp)
  useEffect(() => { setSpRef.current = setSp })
  const setParam = useCallback((k, v) => setSpRef.current((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true }), [])
  const openPlayer = useCallback((pid) => setParam('player', pid), [setParam])
  useEffect(() => {
    if (typed !== q) setSp((p) => { const n = new URLSearchParams(p); if (typed) n.set('q', typed); else n.delete('q'); return n }, { replace: true })
    // only the debounced input should write the URL
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed])
  // One page of PAGE_SIZE players on screen; the page resets whenever the filters change.
  const filterKey = `${q}|${status}|${role}`
  const [pg, setPg] = useState({ key: filterKey, n: 0 })
  const wanted = pg.key === filterKey ? pg.n : 0
  useEffect(() => { window.scrollTo(0, 0) }, [q, status, role, wanted])

  const list = useInfiniteQuery({
    placeholderData: keepPreviousData,
    queryKey: [...playersKey(auction.id), { q, status, role }],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api(`/auctions/${id}/players`, { signal, query: { q, status, role, limit: PAGE_SIZE, after: pageParam || undefined } }),
    getNextPageParam: (last) => (last?.next ? Number(last.next) : undefined),
  })
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list

  // Pages load one at a time as the user steps forward; a page already loaded shows instantly.
  const pages = list.data?.pages || []
  const page = Math.min(wanted, Math.max(0, pages.length - 1))
  const players = pages[page]?.data || []
  const canNext = page < pages.length - 1 || hasNextPage
  const goTo = (n) => setPg({ key: filterKey, n })
  // Pages are cursor-based, so jumping ahead loads each page in between first.
  const [jumping, setJumping] = useState(false)
  const jump = async (n) => {
    let have = pages.length
    if (n >= have) {
      setJumping(true)
      try {
        while (have <= n) {
          const r = await fetchNextPage()
          const got = r.data?.pages.length || 0
          if (r.isError || got <= have) break
          have = got
        }
      } finally { setJumping(false) }
    }
    goTo(Math.min(n, have - 1))
  }
  const next = () => jump(page + 1)

  const playerParam = sp.get('player')
  const creating = isAdmin && sp.get('new') === '1'
  const importing = isAdmin && sp.get('import') === '1'
  const closeSheet = (k) => () => setParam(k, '')

  const c = auction.counts || {}
  const total = c.players ?? 0
  const upcoming = Math.max(0, total - (c.sold ?? 0) - (c.unsold ?? 0))
  const countOf = { '': total, upcoming, sold: c.sold ?? 0, unsold: c.unsold ?? 0 }
  const options = STATUS_FILTERS.map((o) => ({ value: o.value, label: <span className="seg-l">{o.label}<b className="num">{countOf[o.value]}</b></span> }))
  const filtered = Boolean(q || status || role)
  // The total is only known when no search or role filter narrows the list.
  const pageCount = q || role ? 0 : Math.max(page + 1, Math.ceil(countOf[status] / PAGE_SIZE))

  return (
    <section className="pl-page" aria-label="Players">
      <div className="pl-bar">
        <label className="pl-search glass">
          <Icon name="search" size={18} />
          <input
            type="search" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100}
            placeholder="Search players" aria-label="Search players" autoComplete="off"
          />
        </label>
        {isAdmin && <Button variant="ghost" onClick={() => setParam('import', '1')}><Icon name="upload" size={18} />Import</Button>}
        {isAdmin && <Button onClick={() => setParam('new', '1')}><Icon name="plus" size={18} />Player</Button>}
      </div>
      <Segmented label="Status" options={options} value={status} onChange={(v) => setParam('status', v)} />
      <div className="pl-chips" role="group" aria-label="Role">
        {ROLES.map((r) => <Chip key={r.value} on={role === r.value} onClick={() => setParam('role', role === r.value ? '' : r.value)}>{r.label}</Chip>)}
      </div>

      {list.isPending ? (
        <div className="pl-skel" aria-busy="true" aria-label="Loading players">
          {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} h={74} r={14} />)}
        </div>
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : players.length === 0 ? (
        filtered ? (
          <EmptyState title="No players match" body="Try another name, status or role." />
        ) : (
          <EmptyState
            title="No players yet"
            body={isAdmin ? 'Import a spreadsheet or add players one by one.' : 'The admins have not added players yet.'}
            action={isAdmin && (
              <div className="error-actions">
                <Button onClick={() => setParam('import', '1')}><Icon name="upload" size={18} />Import Excel</Button>
                <Button variant="ghost" onClick={() => setParam('new', '1')}>Add player</Button>
              </div>
            )}
          />
        )
      ) : (
        <>
          <ul className="pl-list" aria-label="Players">
            {players.map((p) => <Row key={p.id} p={p} team={p.sale ? teamById.get(p.sale.teamId) : undefined} onOpen={openPlayer} />)}
          </ul>
          {list.isFetchNextPageError && (
            <p className="field-msg err" role="alert">Could not load the next page. <button type="button" className="text-link" onClick={next}>Retry</button></p>
          )}
          {(page > 0 || canNext) && (
            <nav className="pl-pager" aria-label="Pages">
              <button type="button" className="pg-btn pg-step" disabled={page === 0 || jumping} onClick={() => goTo(page - 1)} aria-label="Previous page">‹</button>
              {pageList(page, pageCount || pages.length + (hasNextPage ? 1 : 0)).map((n, i) => (n < 0
                ? <span key={`gap${i}`} className="pg-gap" aria-hidden="true">…</span>
                : <button key={n} type="button" className={`pg-btn num${n === page ? ' on' : ''}`} aria-current={n === page ? 'page' : undefined}
                    disabled={jumping} onClick={() => n !== page && jump(n)}>{n + 1}</button>))}
              <button type="button" className="pg-btn pg-step" disabled={!canNext || jumping} onClick={next} aria-label="Next page">
                {isFetchingNextPage || jumping ? <span className="pg-spin" aria-hidden="true" /> : '›'}
              </button>
              <span className="sr-only" aria-live="polite">Page {page + 1}{pageCount ? ` of ${pageCount}` : ''}</span>
            </nav>
          )}
        </>
      )}

      {creating && <PlayerSheet key="new" onClose={closeSheet('new')} />}
      {playerParam && <PlayerSheet key={playerParam} playerId={playerParam} onClose={closeSheet('player')} />}
      {importing && <ImportPlayers onClose={closeSheet('import')} />}
    </section>
  )
}
