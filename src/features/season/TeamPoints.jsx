import { lazy, Suspense, useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import EmptyState from '../../components/ui/EmptyState'
import Icon from '../../components/ui/Icon'
import { teamVars } from '../../lib/color'
import { useTeams } from '../teams/useTeams'
import { useAuction } from '../workspace/workspace-context'
import CountUp from './CountUp'
import PointsGrid from './PointsGrid'
import { getStandings, standingsKey } from './season-api'
import './season.css'

const FixturePointsSheet = lazy(() => import('./FixturePointsSheet'))

// One team's squad, match by match (or round by round), with earned and benched points.
export default function TeamPoints() {
  const { teamId } = useParams()
  const { auction, isAdmin, base } = useAuction()
  const id = auction.id
  const [params, setParams] = useSearchParams()
  const teams = useTeams(id)
  const standings = useQuery({ queryKey: standingsKey(id), queryFn: ({ signal }) => getStandings(id, signal), staleTime: 60000 })
  const meta = useMemo(() => new Map((teams.data || []).map((t) => [t.id, t])), [teams.data])
  const team = meta.get(teamId)
  const row = standings.data?.teams.find((t) => t.teamId === teamId)
  const fixtureId = params.get('fixture')
  const setFixture = (v) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set('fixture', v); else n.delete('fixture'); return n }, { replace: true })

  if (teams.data && !team) return <EmptyState title="Team not found" body="It may have been removed." />
  return (
    <section className="pt" aria-label={`${team?.name || 'Team'} points`} style={teamVars(team?.color)}>
      <Link to={`${base}/points`} className="tp-back"><Icon name="back" size={16} />Leaderboard</Link>
      <header className="tp-head glass">
        <div className="tp-id">
          <span className="tp-eye">Team points</span>
          <h2 className="ellipsis">{team?.name || ' '}</h2>
          {row && <span className="mini">{row.rank === 1 ? 'Top of the table' : `Rank ${row.rank} of ${standings.data.teams.length}`}</span>}
        </div>
        <dl className="tp-stats">
          <div className="earned"><dt>Earned</dt><dd><CountUp value={row?.earned ?? 0} className="num" /></dd></div>
          <div className="benched"><dt>Benched</dt><dd><CountUp value={row?.benched ?? 0} delay={120} className="num" /></dd></div>
          <div className="total"><dt>Total</dt><dd><CountUp value={row?.total ?? 0} delay={240} className="num" /></dd></div>
        </dl>
      </header>
      <PointsGrid auctionId={id} teamId={teamId} meta={meta} onFixture={setFixture} defaultRound="active" />
      {fixtureId && (
        <Suspense fallback={null}>
          <FixturePointsSheet auctionId={id} fixtureId={fixtureId} isAdmin={isAdmin} base={base} onClose={() => setFixture('')} />
        </Suspense>
      )}
    </section>
  )
}
