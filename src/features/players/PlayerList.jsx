import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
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

const Row = memo(function Row({ p, team, onOpen }) {
  const os = useHasOverseas()
  const sold = p.status === 'sold' && p.sale
  const [label, tone] = STATUS_PILL[p.status] || [p.status, 'muted']
  return (
    <li className="pl-item">
      <button type="button" className="pl-row" onClick={() => onOpen(p.id)}>
        <Jersey number={p.number} color={sold ? team?.color : undefined} size={36} />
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
  useEffect(() => { window.scrollTo(0, 0) }, [q, status, role])

  const list = useInfiniteQuery({
    placeholderData: keepPreviousData,
    queryKey: [...playersKey(auction.id), { q, status, role }],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api(`/auctions/${id}/players`, { signal, query: { q, status, role, limit: PAGE_SIZE, after: pageParam || undefined } }),
    getNextPageParam: (last) => (last?.next ? Number(last.next) : undefined),
  })
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list

  // Pages may overlap while the list changes under us; show each player once.
  const players = useMemo(() => {
    const seen = new Map()
    for (const pg of list.data?.pages || []) for (const p of pg.data || []) if (!seen.has(p.id)) seen.set(p.id, p)
    return [...seen.values()]
  }, [list.data])

  const sentinel = useRef(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage || isFetchingNextPage) return undefined
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) fetchNextPage() }, { rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, players.length])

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
      </div>
      <Segmented label="Status" options={options} value={status} onChange={(v) => setParam('status', v)} />
      <div className="pl-chips" role="group" aria-label="Role">
        {ROLES.map((r) => <Chip key={r.value} on={role === r.value} onClick={() => setParam('role', role === r.value ? '' : r.value)}>{r.label}</Chip>)}
      </div>

      {list.isPending ? (
        <div className="pl-skel" aria-busy="true" aria-label="Loading players">
          {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} h={60} r={12} />)}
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
          {hasNextPage && <div ref={sentinel} className="pl-more" aria-hidden="true">{isFetchingNextPage && <Skeleton h={60} r={12} />}</div>}
          {list.isFetchNextPageError && (
            <p className="field-msg err" role="alert">Could not load more. <button type="button" className="text-link" onClick={() => fetchNextPage()}>Retry</button></p>
          )}
          {!hasNextPage && <p className="mini pl-end">{players.length} {players.length === 1 ? 'player' : 'players'}</p>}
        </>
      )}

      {isAdmin && (
        <button type="button" className="fab" onClick={() => setParam('new', '1')}><Icon name="plus" size={18} />Player</button>
      )}

      {creating && <PlayerSheet key="new" onClose={closeSheet('new')} />}
      {playerParam && <PlayerSheet key={playerParam} playerId={playerParam} onClose={closeSheet('player')} />}
      {importing && <ImportPlayers onClose={closeSheet('import')} />}
    </section>
  )
}
