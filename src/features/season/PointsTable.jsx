import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pill from '../../components/ui/Pill'
import Segmented from '../../components/ui/Segmented'
import Skeleton from '../../components/ui/Skeleton'
import { teamVars } from '../../lib/color'
import { useTeams } from '../teams/useTeams'
import { useAuction } from '../workspace/workspace-context'
import Leaderboard from './Leaderboard'
import RoundGrid, { PlayerGrid } from './RoundGrid'
import Scoreboard from './Scoreboard'
import SyncLine from './SyncLine'
import TeamSwitch from './TeamSwitch'
import CountUp from './CountUp'
import { getRoundPoints, getStandings, listRounds, roundPointsKey, roundsKey, standingsKey } from './season-api'
import { ROUND_STATUS, liveStatus } from './season-format'
import './season.css'

const FixturePointsSheet = lazy(() => import('./FixturePointsSheet'))
const EnterPoints = lazy(() => import('./EnterPoints'))
const POLL_MS = 5000
const POLL_MAX_MS = 120000
const TABS = ['table', 'round', 'players', 'enter']

// The round being played: the latest one whose XIs have locked, else the first round.
function activeRound(rounds) {
  const played = rounds.filter((r) => liveStatus(r) !== 'open' && liveStatus(r) !== 'soon')
  return played[played.length - 1] || rounds[0] || null
}

function TeamCard({ team, meta, grid, roundId, onFixture }) {
  const [bench, setBench] = useState(false)
  const m = meta.get(team.teamId)
  return (
    <section className="rp-card glass" style={teamVars(m?.color)} aria-label={`${team.teamName} points`}>
      <header className="rp-card-h">
        <span className="rp-dot" aria-hidden="true" />
        <h3 className="ellipsis">{team.teamName}</h3>
        {!team.hidden && (
          <span className="rp-sums">
            <span className="rp-sum xi"><CountUp key={`${roundId}-${team.teamId}`} value={team.earned} className="num" /><small>XI pts</small></span>
            <span className="rp-sum bn"><b className="num">{team.benched}</b><small>Bench</small></span>
          </span>
        )}
      </header>
      {team.hidden ? (
        <p className="mini rp-hidden">This XI stays hidden until picks close.</p>
      ) : team.players.length === 0 ? (
        <p className="mini rp-hidden">No XI picked for this round.</p>
      ) : (
        <PlayerGrid key={`${roundId}-${team.teamId}`} team={team} fixtures={grid.fixtures} onFixture={onFixture} showBench={bench} onBench={() => setBench((b) => !b)} />
      )}
    </section>
  )
}

export default function PointsTable() {
  const { auction, isAdmin, base, teamId: myTeam } = useAuction()
  const id = auction.id
  const [params, setParams] = useSearchParams()
  const want = params.get('tab')
  const tab = TABS.includes(want) && (want !== 'enter' || isAdmin) ? want : 'table'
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
  const rounds = useQuery({ queryKey: roundsKey(id), queryFn: ({ signal }) => listRounds(id, signal) })
  const teams = useTeams(id)

  const roundList = useMemo(() => [...(rounds.data || [])].sort((a, b) => a.number - b.number), [rounds.data])
  const round = useMemo(() => roundList.find((r) => r.id === params.get('round')) || activeRound(roundList), [roundList, params])
  const syncing = Boolean(standings.data?.sync?.running)
  const rp = useQuery({
    queryKey: round ? roundPointsKey(id, round.id) : ['round-points-idle'],
    enabled: Boolean(round) && tab === 'round',
    queryFn: ({ signal }) => getRoundPoints(id, round.id, signal),
    placeholderData: keepPreviousData,
    refetchInterval: syncing ? POLL_MS : false,
  })

  const meta = useMemo(() => new Map((teams.data || []).map((t) => [t.id, t])), [teams.data])
  const season = useMemo(() => new Map((standings.data?.teams || []).map((t) => [t.teamId, t])), [standings.data])
  const grid = rp.data
  const pickTeam = params.get('team') || myTeam || grid?.teams[0]?.teamId
  const team = grid?.teams.find((t) => t.teamId === pickTeam) || grid?.teams[0] || null

  const patch = (kv) => setParams((p) => {
    const n = new URLSearchParams(p)
    for (const [k, v] of Object.entries(kv)) { if (v) n.set(k, v); else n.delete(k) }
    return n
  }, { replace: true })
  const options = [
    { value: 'table', label: 'Table' },
    { value: 'round', label: 'Round' },
    { value: 'players', label: 'Players' },
    ...(isAdmin ? [{ value: 'enter', label: 'Enter' }] : []),
  ]
  const status = round ? liveStatus(round) : null
  const [sLabel, sTone] = ROUND_STATUS[status] || [status, 'muted']
  const openFixture = (v) => patch({ fixture: v })
  const needsRound = tab === 'round' || tab === 'players'

  let body
  if (tab === 'enter') {
    body = <Suspense fallback={<Skeleton h={120} r={12} />}><EnterPoints auctionId={id} /></Suspense>
  } else if (tab === 'table') {
    body = standings.isError ? <ErrorState error={standings.error} onRetry={() => standings.refetch()} />
      : standings.isPending ? <div aria-busy="true" aria-label="Loading table" className="rp-load"><Skeleton h={200} r={18} />{[0, 1].map((i) => <Skeleton key={i} h={64} r={14} />)}</div>
        : standings.data.teams.length === 0 ? <EmptyState title="No teams yet" body="The table fills in once teams exist." />
          : <Leaderboard standings={standings.data} myTeamId={myTeam} onOpen={(t) => patch({ tab: 'round', team: t })} />
  } else if (rounds.isError) {
    body = <ErrorState error={rounds.error} onRetry={() => rounds.refetch()} />
  } else if (rounds.isPending) {
    body = <div aria-busy="true" aria-label="Loading points" className="rp-load">{[0, 1, 2].map((i) => <Skeleton key={i} h={i ? 180 : 52} r={14} />)}</div>
  } else if (!round) {
    body = <EmptyState title="No rounds yet" body="Points show here once the admin sets up a round with matches." />
  } else if (tab === 'players') {
    body = <Scoreboard key={round.id} auctionId={id} round={round} meta={meta} myTeam={myTeam} onFixture={openFixture} />
  } else if (rp.isError) {
    body = <ErrorState error={rp.error} onRetry={() => rp.refetch()} />
  } else if (rp.isPending) {
    body = <div aria-busy="true" aria-label="Loading points" className="rp-load">{[0, 1].map((i) => <Skeleton key={i} h={180} r={14} />)}</div>
  } else if (grid.fixtures.length === 0) {
    body = <EmptyState title="No matches in this round" body={isAdmin ? 'Add matches to this round in Fixtures.' : 'Matches show here once the admin adds them.'} />
  } else {
    body = (
      <div className={`rp-cards${rp.isPlaceholderData ? ' stale' : ''}`}>
        <RoundGrid key={`t-${round.id}`} grid={grid} meta={meta} season={season} selected={team?.teamId} myTeam={myTeam}
          onTeam={(v) => patch({ team: v })} onFixture={openFixture} />
        {team && <TeamCard key={`${round.id}-${team.teamId}`} team={team} meta={meta} grid={grid} roundId={round.id} onFixture={openFixture} />}
      </div>
    )
  }

  return (
    <section className="pt" aria-label="Points">
      <div className="fxp-head">
        <h2 className="card-h">Points</h2>
        <SyncLine sync={standings.data?.sync} />
      </div>
      <Segmented label="Points view" options={options} value={tab} onChange={(v) => patch({ tab: v === 'table' ? '' : v })} />
      {needsRound && round && (
        <div className="rp-bar">
          <TeamSwitch label="Round" placeholder="Pick a round" teams={roundList} value={round.id} onChange={(v) => patch({ round: v })} />
          {tab === 'round' && grid?.teams.length > 0 && (
            <TeamSwitch teams={grid.teams.map((t) => ({ id: t.teamId, name: t.teamName }))} value={team?.teamId} onChange={(v) => patch({ team: v })} />
          )}
          <Pill tone={sTone}>{sLabel}</Pill>
        </div>
      )}
      <div key={tab} className="pt-view">{body}</div>
      {fixtureId && (
        <Suspense fallback={null}>
          <FixturePointsSheet auctionId={id} fixtureId={fixtureId} isAdmin={isAdmin} base={base} onClose={() => patch({ fixture: '' })} />
        </Suspense>
      )}
    </section>
  )
}
