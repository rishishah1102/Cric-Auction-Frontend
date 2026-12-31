import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../lib/api'
import { teamVars } from '../../lib/color'
import { formatCr } from '../../lib/format'
import { playersKey, useAuction } from '../workspace/workspace-context'
import { useLive } from './live-context'

const KEEP = 20
const PAGE = 100

// Every sold player, newest sale first. The players endpoint orders by number, so
// all sold pages are read and sorted here. playersKey is invalidated by the live
// runtime on each sale and undo, so this refreshes itself.
async function latestSales(id, signal) {
  const all = []
  let after
  for (let i = 0; i < 50; i++) {
    const res = await api(`/auctions/${encodeURIComponent(id)}/players`, { signal, query: { status: 'sold', limit: PAGE, after } })
    all.push(...(res?.data || []))
    if (!res?.next) break
    after = Number(res.next)
  }
  return all
    .filter((p) => p.sale)
    .sort((a, b) => (Date.parse(b.sale.soldAt) || 0) - (Date.parse(a.sale.soldAt) || 0))
    .slice(0, KEEP)
}

function Item({ p, team, fresh }) {
  return (
    <span className={`tk-i${fresh ? ' new' : ''}`}>
      <b>{p.name}</b>
      <span className="tk-ar" aria-hidden="true">→</span>
      <span className="tk-tm" style={team ? { color: teamVars(team.color)['--ct'] } : undefined}>{team?.shortCode || '—'}</span>
      <span className="tk-pr">{formatCr(p.sale.price)}</span>
    </span>
  )
}

// The SOLD crawl: the latest sales, each with the buying team's code in its colour.
export default function SoldTicker() {
  const { auction } = useAuction()
  const teams = useLive((s) => s.teams)
  const q = useQuery({
    queryKey: [...playersKey(auction.id), 'sold-ticker'],
    queryFn: ({ signal }) => latestSales(auction.id, signal),
    staleTime: 30_000,
  })
  const rows = q.data || []
  // The newest sale lights up once, the first time it shows after the room loaded.
  // (State adjusted while rendering, when a new newest sale first shows up.)
  // Only a sale newer than any seen before lights up (an undo bringing back an older one does not).
  const newest = q.data ? Date.parse(rows[0]?.sale?.soldAt) || 0 : null
  const [st, setSt] = useState({ seen: null, max: null, fresh: null })
  if (newest !== null && newest !== st.seen) {
    const later = st.max !== null && newest > st.max
    setSt({ seen: newest, max: Math.max(newest, st.max ?? 0), fresh: later ? rows[0].id : st.fresh })
  }
  const fresh = st.fresh

  const set = (copy) => (
    <span className="tk-set" aria-hidden={copy || undefined}>
      {rows.map((p) => <Item key={p.id} p={p} team={teams[p.sale.teamId]} fresh={p.id === fresh} />)}
    </span>
  )
  return (
    <div className="tk" role="region" aria-label="Latest sales">
      <span className="tk-tag">Sold</span>
      <div className="tk-track">
        {rows.length === 0 ? (
          <span className="tk-empty">{q.isError ? "Couldn't load the latest sales." : q.isPending ? 'Loading sales…' : 'No players sold yet. Sales appear here as they happen.'}</span>
        ) : (
          <div className="tk-run" key={rows[0].id} style={{ '--tk-s': `${Math.max(18, rows.length * 6)}s` }}>
            {set(false)}
            {set(true)}
          </div>
        )}
      </div>
    </div>
  )
}
