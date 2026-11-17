import { lazy, Suspense, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Segmented from '../../components/ui/Segmented'
import Skeleton from '../../components/ui/Skeleton'
import { useAuction } from '../workspace/workspace-context'
import PlayersBoard from './PlayersBoard'
import SyncLine from './SyncLine'
import TeamsBoard from './TeamsBoard'
import { getStandings, standingsKey } from './season-api'
import './season.css'

const FixturePointsSheet = lazy(() => import('./FixturePointsSheet'))
const EnterPoints = lazy(() => import('./EnterPoints'))
const POLL_MS = 5000
const POLL_MAX_MS = 120000

export default function PointsTable() {
  const { auction, isAdmin, base, teamId } = useAuction()
  const id = auction.id
  const [params, setParams] = useSearchParams()
  const want = params.get('tab')
  const tab = want === 'players' ? 'players' : want === 'enter' && isAdmin ? 'enter' : 'teams'
  const fixtureId = params.get('fixture')
  const since = useRef(0)
  const q = useQuery({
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
  const setTab = (v) => setParams((p) => { const n = new URLSearchParams(p); if (v === 'teams') n.delete('tab'); else n.set('tab', v); return n })
  const closeSheet = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('fixture'); return n })
  const options = [{ value: 'teams', label: 'Teams' }, { value: 'players', label: 'Players' }, ...(isAdmin ? [{ value: 'enter', label: 'Enter points' }] : [])]
  const data = q.data
  return (
    <section className="pt" aria-label="Points table">
      <div className="fxp-head">
        <h2 className="card-h">Points</h2>
        <SyncLine sync={data?.sync} />
      </div>
      <Segmented label="Points view" options={options} value={tab} onChange={setTab} />
      {tab === 'players' ? (
        <PlayersBoard auctionId={id} />
      ) : tab === 'enter' ? (
        <Suspense fallback={<Skeleton h={120} r={12} />}><EnterPoints auctionId={id} /></Suspense>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.isPending ? (
        <div aria-busy="true" aria-label="Loading standings">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={56} r={12} />)}</div>
      ) : data.teams.length === 0 ? (
        <EmptyState title="No teams yet" body="The table fills in once teams exist." />
      ) : (
        <TeamsBoard standings={data} myTeamId={teamId} />
      )}
      {fixtureId && (
        <Suspense fallback={null}>
          <FixturePointsSheet auctionId={id} fixtureId={fixtureId} isAdmin={isAdmin} base={base} onClose={closeSheet} />
        </Suspense>
      )}
    </section>
  )
}
