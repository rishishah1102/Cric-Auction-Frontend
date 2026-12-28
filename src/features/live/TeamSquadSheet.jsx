import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { imgUrl, rotStyle } from '../../lib/cloudinary'
import ErrorState from '../../components/ui/ErrorState'
import Jersey from '../../components/ui/Jersey'
import Money from '../../components/ui/Money'
import Overseas from '../../components/ui/Overseas'
import Sheet from '../../components/ui/Sheet'
import Skeleton from '../../components/ui/Skeleton'
import { teamVars } from '../../lib/color'
import { roleLabel } from '../players/players-model'
import Crest from '../teams/Crest'
import { playersKey, useAuction, useHasOverseas } from '../workspace/workspace-context'
import { useLive } from './live-context'

function Face({ p, color }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className="tsq-art">
      {p.photoUrl && !broken
        ? <img src={imgUrl(p.photoUrl, 96)} style={rotStyle(p.photoUrl)} width={44} height={44} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        : <Jersey number={p.number} color={color || 'var(--volt)'} size={32} />}
    </span>
  )
}

// A team's purse and the players it has bought, most expensive first. Sales
// refresh the players query (live runtime), so the list follows the room.
export default function TeamSquadSheet({ teamId, onClose }) {
  const { auction } = useAuction()
  const os = useHasOverseas()
  const t = useLive((s) => s.teams[teamId])
  const squadMax = useLive((s) => s.auction?.rules?.squadMax ?? 0)
  const q = useQuery({
    queryKey: [...playersKey(auction.id), 'team', teamId],
    queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auction.id)}/players`, { signal, query: { teamId, status: 'sold', limit: 100 } }),
    enabled: Boolean(teamId),
  })
  if (!t) return null
  const list = [...(q.data?.data || [])].sort((a, b) => (b.sale?.price ?? 0) - (a.sale?.price ?? 0) || a.name.localeCompare(b.name))

  return (
    <Sheet open onClose={onClose} title={t.name}>
      <div className="tsq" style={teamVars(t.color)}>
        <div className="tsq-head">
          <Crest team={t} size={48} />
          <dl className="tsq-stats">
            <div><dt>Players</dt><dd className="num">{t.squad.count}{squadMax ? <small>/{squadMax}</small> : null}</dd></div>
            <div><dt>Spent</dt><dd><Money value={t.purse.spent} /></dd></div>
            <div><dt>Left</dt><dd><Money value={t.purse.left} /></dd></div>
            <div><dt>Can bid</dt><dd>{t.maxBid > 0 ? <Money value={t.maxBid} /> : <span className="tsq-no">No</span>}</dd></div>
          </dl>
        </div>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.isPending ? (
          <div className="tsq-list" aria-busy="true" aria-label="Loading players">{[0, 1, 2].map((i) => <Skeleton key={i} h={60} r={12} />)}</div>
        ) : list.length === 0 ? (
          <p className="tsq-empty">No players bought yet.</p>
        ) : (
          <ul className="tsq-list" aria-label={`${t.name} players`}>
            {list.map((p, i) => (
              <li key={p.id} className="tsq-row" style={{ '--i': i }}>
                <Face p={p} color={t.color} />
                <span className="tsq-who">
                  <b>{p.name}{os && p.overseas && <Overseas />}</b>
                  <small>{roleLabel(p.role) || 'Player'}</small>
                </span>
                <b className="tsq-price num"><Money value={p.sale?.price} /></b>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
