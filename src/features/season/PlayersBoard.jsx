import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Skeleton from '../../components/ui/Skeleton'
import { useTeams } from '../teams/useTeams'
import { getPlayerStandings, playerStandingsKey } from './season-api'
import { ROLE_ORDER } from './xi-rules'

const ROLE_SHORT = Object.fromEntries(ROLE_ORDER.map(([r, s]) => [r, s]))

export default function PlayersBoard({ auctionId }) {
  const [teamId, setTeamId] = useState('')
  const [limit, setLimit] = useState(50)
  const teams = useTeams(auctionId)
  const q = useQuery({
    queryKey: [...playerStandingsKey(auctionId, teamId || 'all'), limit],
    queryFn: ({ signal }) => getPlayerStandings(auctionId, { teamId: teamId || undefined, limit }, signal),
    staleTime: 60000,
    placeholderData: keepPreviousData,
  })
  const pick = (id) => { setTeamId(id); setLimit(50) }
  const rows = q.data || []
  const ranks = rows.map((p) => rows.findIndex((x) => x.points === p.points) + 1)
  return (
    <div className="pb">
      <div className="pb-chips" role="group" aria-label="Filter by team">
        <Chip on={!teamId} onClick={() => pick('')}>All</Chip>
        {(teams.data || []).map((t) => <Chip key={t.id} on={teamId === t.id} onClick={() => pick(t.id)}>{t.shortCode || t.name}</Chip>)}
      </div>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.isPending ? (
        <div aria-busy="true" aria-label="Loading players">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={52} r={12} />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState title="No player points yet" body="Points appear here once fixtures are scored." />
      ) : (
        <>
          <div role="table" aria-label="Player standings" className="pb-table">
            <div className="sr-only" role="row">
              <span role="columnheader">Rank</span><span role="columnheader">Player</span><span role="columnheader">Fixtures</span><span role="columnheader">Points</span>
            </div>
            <ul className="pb-list" role="rowgroup" aria-busy={q.isPlaceholderData || undefined}>
              {rows.map((p, i) => (
                <li key={p.playerId} className="pb-row" role="row">
                  <span className="tb-rank num" role="cell">{ranks[i]}</span>
                  <span className="pb-who" role="cell">
                    <strong className="ellipsis" title={p.name}>{p.name}</strong>
                    <span className="mini ellipsis">{ROLE_SHORT[p.role] || p.role} · {p.teamName || '—'}</span>
                  </span>
                  <span className="pb-fx mini num" role="cell">{p.fixtures} {p.fixtures === 1 ? 'fixture' : 'fixtures'}</span>
                  <span className="tb-n tb-tot num" role="cell">{p.points}</span>
                </li>
              ))}
            </ul>
          </div>
          {rows.length >= limit && limit < 300 && <Button variant="ghost" onClick={() => setLimit(300)}>Show more</Button>}
        </>
      )}
    </div>
  )
}
