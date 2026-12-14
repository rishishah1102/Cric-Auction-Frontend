import { useDeferredValue, useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import { teamVars } from '../../lib/color'
import { Cell, FxHead } from './RoundGrid'
import TeamSwitch from './TeamSwitch'
import { getRoundScoreboard, roundScoreboardKey } from './season-api'
import { ROLE_ORDER } from './xi-rules'

const ROLE_SHORT = Object.fromEntries(ROLE_ORDER.map(([r, s]) => [r, s]))
const PAGE = 40
const ALL = '__all'
const UNSOLD = '__unsold'

function XiDot({ xi }) {
  if (xi === null || xi === undefined) return null
  return <span className={`sb-xi${xi ? ' on' : ''}`} title={xi ? 'In the playing XI' : 'On the bench'}><span className="sr-only">{xi ? 'Playing XI' : 'Bench'}</span></span>
}

// Every player whose side plays this round: points per match, round and season totals.
export default function Scoreboard({ auctionId, round, meta, myTeam, onFixture }) {
  const [text, setText] = useState('')
  const [team, setTeam] = useState(ALL)
  const [limit, setLimit] = useState(PAGE)
  const q = useQuery({
    queryKey: roundScoreboardKey(auctionId, round.id),
    queryFn: ({ signal }) => getRoundScoreboard(auctionId, round.id, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
  })
  const find = useDeferredValue(text.trim().toLowerCase())
  const rows = useMemo(() => {
    const all = q.data?.players || []
    return all.filter((p) => {
      if (team === UNSOLD ? p.teamId : team !== ALL && p.teamId !== team) return false
      if (!find) return true
      return [p.name, p.realTeam, p.teamName].some((x) => x?.toLowerCase().includes(find))
    })
  }, [q.data, team, find])
  const options = useMemo(() => [{ id: ALL, name: 'All teams' }, ...[...meta.values()].map((t) => ({ id: t.id, name: t.name })), { id: UNSOLD, name: 'Unsold' }], [meta])
  const fixtures = q.data?.fixtures || []
  const best = rows[0]?.total > 0 ? rows[0].total : null

  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (q.isPending) return <div aria-busy="true" aria-label="Loading players" className="rp-load">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={52} r={12} />)}</div>
  return (
    <section className="rp-card glass" aria-label="Player points this round">
      <header className="rp-card-h">
        <h3>Players</h3>
        <span className="mini">Everyone whose side plays in {round.name}. Green dot = in a playing XI.</span>
      </header>
      <div className="sb-tools">
        <label className="sb-search">
          <Icon name="search" size={16} />
          <span className="sr-only">Search players</span>
          <input type="search" value={text} maxLength={60} placeholder="Player, IPL side or team" onChange={(e) => { setText(e.target.value); setLimit(PAGE) }} />
          {text && <button type="button" className="sb-clear" onClick={() => setText('')} aria-label="Clear search"><Icon name="close" size={14} /></button>}
        </label>
        <TeamSwitch label="Show" teams={options} value={team} onChange={(v) => { setTeam(v); setLimit(PAGE) }} />
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No players match" body={text ? 'Try another name or side.' : 'No player plays in this round yet.'} />
      ) : (
        <>
          <div className={`rp-scroll${q.isPlaceholderData ? ' stale' : ''}`}>
            <table className="rp-table sb">
              <thead>
                <tr>
                  <th scope="col" className="rp-first">Player</th>
                  {fixtures.map((f) => <FxHead key={f.id} f={f} onFixture={onFixture} />)}
                  <th scope="col" className="rp-tot">Round</th>
                  <th scope="col" className="rp-tot">Season</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, limit).map((p, i) => {
                  const m = p.teamId ? meta.get(p.teamId) : null
                  return (
                    <tr key={p.playerId} className={`rp-row${p.teamId && p.teamId === myTeam ? ' mine' : ''}${best !== null && p.total === best ? ' star' : ''}`} style={{ ...teamVars(m?.color), '--i': Math.min(i, 20) }}>
                      <th scope="row" className="rp-first">
                        <span className="rp-who">
                          <b className="ellipsis" title={p.name}><XiDot xi={p.xi} />{p.name}</b>
                          <small className="ellipsis">
                            {[ROLE_SHORT[p.role] || p.role, p.realTeam].filter(Boolean).join(' · ')}
                            {' · '}<span className={p.teamId ? 'sb-team' : 'sb-unsold'}>{p.teamId ? (m?.shortCode || p.teamName) : 'Unsold'}</span>
                          </small>
                        </span>
                      </th>
                      {p.points.map((v, j) => <Cell key={fixtures[j].id} v={v} off={!p.plays[j] && v === 0} />)}
                      <td className="rp-n rp-tot num">{p.total}</td>
                      <td className="rp-n rp-tot num season">{p.season}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {rows.length > limit && <Button variant="ghost" onClick={() => setLimit((n) => n + PAGE * 2)}>Show more ({rows.length - limit} left)</Button>}
        </>
      )}
    </section>
  )
}
