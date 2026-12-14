import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { teamVars } from '../../lib/color'
import CountUp from './CountUp'

const rankMap = (teams) => new Map(teams.map((t) => [t.teamId, t.rank]))

// Rank arrows against the order shown before the data last changed; they clear after 5 s.
function useRankMoves(teams) {
  const [track, setTrack] = useState(() => ({ teams, ranks: rankMap(teams), moves: new Map(), id: 0 }))
  if (track.teams !== teams) {
    const moves = new Map()
    for (const t of teams) {
      const was = track.ranks.get(t.teamId)
      if (was !== undefined && was !== t.rank) moves.set(t.teamId, was - t.rank)
    }
    setTrack({ teams, ranks: rankMap(teams), moves, id: moves.size ? track.id + 1 : track.id })
  }
  const { id } = track
  const live = track.moves.size > 0
  useEffect(() => {
    if (!live) return undefined
    const t = setTimeout(() => setTrack((cur) => (cur.id === id ? { ...cur, moves: new Map() } : cur)), 5000)
    return () => clearTimeout(t)
  }, [live, id])
  return track.moves
}

// Season table: team, earned, benched, total; highest earned first. A row opens the team's points.
export default function Leaderboard({ standings, myTeamId, base }) {
  const teams = [...standings.teams].sort((a, b) => b.earned - a.earned || b.benched - a.benched || a.name.localeCompare(b.name))
  const moves = useRankMoves(standings.teams)
  return (
    <div className="lb-wrap glass">
      <table className="lb-table">
        <thead>
          <tr>
            <th scope="col" className="lb-rk">#</th>
            <th scope="col" className="lb-team">Team</th>
            <th scope="col" className="lb-n earned">Earned</th>
            <th scope="col" className="lb-n benched">Benched</th>
            <th scope="col" className="lb-n total">Total</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((t, i) => {
            const mv = moves.get(t.teamId)
            return (
              <tr key={t.teamId} className={`lb-tr${t.teamId === myTeamId ? ' mine' : ''}${t.rank <= 3 ? ` top r${t.rank}` : ''}`} style={{ ...teamVars(t.color), '--i': i }}>
                <td className="lb-rk num">
                  <span className="lb-badge">{t.rank}</span>
                  {mv ? <b className={`lb-mv ${mv > 0 ? 'up' : 'dn'}`}><span aria-hidden="true">{mv > 0 ? '▲' : '▼'}</span><span className="sr-only">{mv > 0 ? `up ${mv}` : `down ${-mv}`}</span></b> : null}
                </td>
                <th scope="row" className="lb-team">
                  <Link to={`${base}/points/team/${t.teamId}`} className="lb-link">
                    <span className="ellipsis">{t.name}</span>
                    {t.teamId === myTeamId && <em>you</em>}
                    <span className="lb-go" aria-hidden="true">›</span>
                  </Link>
                </th>
                <td className="lb-n earned"><CountUp value={t.earned} delay={150 + i * 50} className="num" /></td>
                <td className="lb-n benched num">{t.benched}</td>
                <td className="lb-n total num">{t.total}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
