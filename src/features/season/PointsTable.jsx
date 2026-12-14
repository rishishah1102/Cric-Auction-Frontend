import { lazy, Suspense, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Segmented from '../../components/ui/Segmented'
import Skeleton from '../../components/ui/Skeleton'
import { useTeams } from '../teams/useTeams'
import { useAuction } from '../workspace/workspace-context'
import Leaderboard from './Leaderboard'
import PointsGrid from './PointsGrid'
import SyncLine from './SyncLine'
import { getStandings, standingsKey } from './season-api'
import './season.css'

const FixturePointsSheet = lazy(() => import('./FixturePointsSheet'))
const EnterPoints = lazy(() => import('./EnterPoints'))
const POLL_MS = 5000
const POLL_MAX_MS = 120000

export default function PointsTable() {
  const { auction, isAdmin, base, teamId: myTeam } = useAuction()
  const id = auction.id
  const [params, setParams] = useSearchParams()
  const want = params.get('tab')
  const tab = want === 'players' ? 'players' : want === 'enter' && isAdmin ? 'enter' : 'leaderboard'
  const fixtureId = params.get('fixture')
  const since = useRef(0)
  const standings = useQuery({
    queryKey: standingsKey(id),
    queryFn: ({ signal }) => getStandings(id, signal),
    staleTime: 60000,
    // While a sync runs, refetch every 5 s for at most 2 min.
    refetchInterval: (query) => {
      if (!query.state.data?.sync?.running) { since.current = 0; return false }
      if (!since.current) since.current = Date.now()
      return Date.now() - since.current < POLL_MAX_MS ? POLL_MS : false
    },
  })
  const teams = useTeams(id)
  const meta = useMemo(() => new Map((teams.data || []).map((t) => [t.id, t])), [teams.data])
  const patch = (kv) => setParams((p) => {
    const n = new URLSearchParams(p)
    for (const [k, v] of Object.entries(kv)) { if (v) n.set(k, v); else n.delete(k) }
    return n
  }, { replace: true })
  const options = [
    { value: 'leaderboard', label: 'Leaderboard' },
    { value: 'players', label: 'Players' },
    ...(isAdmin ? [{ value: 'enter', label: 'Enter points' }] : []),
  ]

  let body
  if (tab === 'enter') {
    body = <Suspense fallback={<Skeleton h={120} r={12} />}><EnterPoints auctionId={id} /></Suspense>
  } else if (tab === 'players') {
    body = <PointsGrid auctionId={id} meta={meta} myTeam={myTeam} onFixture={(v) => patch({ fixture: v })} search />
  } else if (standings.isError) {
    body = <ErrorState error={standings.error} onRetry={() => standings.refetch()} />
  } else if (standings.isPending) {
    body = <div aria-busy="true" aria-label="Loading leaderboard" className="pg-load">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={56} r={12} />)}</div>
  } else if (standings.data.teams.length === 0) {
    body = <EmptyState title="No teams yet" body="The leaderboard fills in once teams exist." />
  } else {
    body = <Leaderboard standings={standings.data} myTeamId={myTeam} base={base} />
  }

  return (
    <section className="pt" aria-label="Points">
      <div className="fxp-head">
        <h2 className="card-h">Points</h2>
        <SyncLine sync={standings.data?.sync} />
      </div>
      <Segmented label="Points view" options={options} value={tab} onChange={(v) => patch({ tab: v === 'leaderboard' ? '' : v, round: '' })} />
      <div key={tab} className="pt-view">{body}</div>
      {fixtureId && (
        <Suspense fallback={null}>
          <FixturePointsSheet auctionId={id} fixtureId={fixtureId} isAdmin={isAdmin} base={base} onClose={() => patch({ fixture: '' })} />
        </Suspense>
      )}
    </section>
  )
}
