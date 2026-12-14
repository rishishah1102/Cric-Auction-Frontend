import { lazy, Suspense, useMemo, useRef } from 'react'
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
import RoundGrid, { PlayerGrid } from './RoundGrid'
import SyncLine from './SyncLine'
import TeamSwitch from './TeamSwitch'
import { getRoundPoints, getStandings, listRounds, roundPointsKey, roundsKey, standingsKey } from './season-api'
import { ROUND_STATUS, liveStatus } from './season-format'
import './season.css'

const FixturePointsSheet = lazy(() => import('./FixturePointsSheet'))
const EnterPoints = lazy(() => import('./EnterPoints'))
const POLL_MS = 5000
const POLL_MAX_MS = 120000

// The round being played: the latest one whose XIs have locked, else the first round.
function activeRound(rounds) {
  const sorted = [...rounds].sort((a, b) => a.number - b.number)
  const played = sorted.filter((r) => liveStatus(r) !== 'open' && liveStatus(r) !== 'soon')
  return played[played.length - 1] || sorted[0] || null
}

export default function PointsTable() {
  const { auction, isAdmin, base, teamId: myTeam } = useAuction()
  const id = auction.id
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'enter' && isAdmin ? 'enter' : 'round'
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

  const set = (k, v) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })
  const options = [{ value: 'round', label: 'Round points' }, { value: 'enter', label: 'Enter points' }]
  const status = round ? liveStatus(round) : null
  const [sLabel, sTone] = ROUND_STATUS[status] || [status, 'muted']
  const loading = rounds.isPending || (round && rp.isPending)
  const error = rounds.isError ? rounds : rp.isError ? rp : null

  return (
    <section className="pt" aria-label="Points">
      <div className="fxp-head">
        <h2 className="card-h">Points</h2>
        <SyncLine sync={standings.data?.sync} />
      </div>
      {isAdmin && <Segmented label="Points view" options={options} value={tab} onChange={(v) => set('tab', v === 'round' ? '' : v)} />}
      {tab === 'enter' ? (
        <Suspense fallback={<Skeleton h={120} r={12} />}><EnterPoints auctionId={id} /></Suspense>
      ) : error ? (
        <ErrorState error={error.error} onRetry={() => error.refetch()} />
      ) : loading ? (
        <div aria-busy="true" aria-label="Loading points" className="rp-load">{[0, 1, 2].map((i) => <Skeleton key={i} h={i ? 180 : 52} r={14} />)}</div>
      ) : !round ? (
        <EmptyState title="No rounds yet" body="Points show here once the admin sets up a round with matches." />
      ) : (
        <>
          <div className="rp-bar">
            <TeamSwitch label="Round" placeholder="Pick a round" teams={roundList} value={round.id} onChange={(v) => set('round', v)} />
            {grid?.teams.length > 0 && (
              <TeamSwitch teams={grid.teams.map((t) => ({ id: t.teamId, name: t.teamName }))} value={team?.teamId} onChange={(v) => set('team', v)} />
            )}
            <Pill tone={sTone}>{sLabel}</Pill>
          </div>
          {grid.fixtures.length === 0 ? (
            <EmptyState title="No matches in this round" body={isAdmin ? 'Add matches to this round in Fixtures.' : 'Matches show here once the admin adds them.'} />
          ) : (
            <div className={`rp-cards${rp.isPlaceholderData ? ' stale' : ''}`}>
              <RoundGrid key={`t-${round.id}`} grid={grid} meta={meta} season={season} selected={team?.teamId} myTeam={myTeam}
                onTeam={(v) => set('team', v)} onFixture={(v) => set('fixture', v)} />
              {team && (
                <section className="rp-card glass" style={teamVars(meta.get(team.teamId)?.color)} aria-label={`${team.teamName} XI points`}>
                  <header className="rp-card-h">
                    <span className="rp-dot" aria-hidden="true" />
                    <h3 className="ellipsis">{team.teamName}</h3>
                    <span className="rp-sum"><b className="num">{team.hidden ? '—' : team.total}</b><small>pts this round</small></span>
                  </header>
                  {team.hidden ? (
                    <p className="mini rp-hidden">This XI stays hidden until picks close.</p>
                  ) : team.players.length === 0 ? (
                    <p className="mini rp-hidden">No XI picked for this round.</p>
                  ) : (
                    <PlayerGrid key={`p-${round.id}-${team.teamId}`} team={team} fixtures={grid.fixtures} onFixture={(v) => set('fixture', v)} />
                  )}
                </section>
              )}
            </div>
          )}
        </>
      )}
      {fixtureId && (
        <Suspense fallback={null}>
          <FixturePointsSheet auctionId={id} fixtureId={fixtureId} isAdmin={isAdmin} base={base} onClose={() => set('fixture', '')} />
        </Suspense>
      )}
    </section>
  )
}
