import { useEffect, useState } from 'react'
import Crest from '../teams/Crest'
import { teamVars } from '../../lib/color'
import CountUp from './CountUp'

const MEDAL = ['gold', 'silver', 'bronze']
const ord = (n) => {
  const v = n % 100
  return `${n}${['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'}`
}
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

function Move({ n }) {
  if (!n) return null
  return (
    <b className={`lb-mv ${n > 0 ? 'up' : 'dn'}`}>
      <span aria-hidden="true">{n > 0 ? '▲' : '▼'}{Math.abs(n)}</span>
      <span className="sr-only">{n > 0 ? `up ${n}` : `down ${-n}`}</span>
    </b>
  )
}

// XI points per played round, as small labelled chips; the best round glows.
function Rounds({ rounds, played }) {
  const list = rounds.filter((r) => played.has(r.roundId))
  if (!list.length) return null
  const best = Math.max(...list.map((r) => r.earned))
  return (
    <span className="lb-rds" aria-label="XI points per round">
      {list.map((r, i) => (
        <i key={r.roundId} className={best > 0 && r.earned === best ? 'best' : ''} style={{ '--d': `${i * 60}ms` }}>R{r.number} <b className="num">{r.earned}</b></i>
      ))}
    </span>
  )
}

function Podium({ t, i, played, move, mine, onOpen }) {
  return (
    <li className={`lb-pod ${MEDAL[i]}${mine ? ' mine' : ''}`} style={{ ...teamVars(t.color), '--o': i }}>
      <button type="button" onClick={() => onOpen(t.teamId)} aria-label={`${t.name}, ${ord(t.rank)}, ${t.earned} XI points. Open round points`}>
        <span className="lb-medal" aria-hidden="true"><span>{t.rank}</span></span>
        <Crest team={t} size={i === 0 ? 64 : 52} />
        <span className="lb-pod-name ellipsis">{t.name}{mine && <em> · you</em>}</span>
        <span className="lb-big"><CountUp value={t.earned} delay={200 + i * 120} className="num" /><small>XI pts</small></span>
        <span className="lb-sub num">Bench {t.benched} · Total {t.total}</span>
        <Rounds rounds={t.rounds} played={played} />
        <Move n={move} />
      </button>
    </li>
  )
}

export default function Leaderboard({ standings, myTeamId, onOpen }) {
  const teams = standings.teams
  const moves = useRankMoves(teams)
  const played = new Set(standings.rounds.filter((r) => r.status !== 'open').map((r) => r.id))
  const top = teams.slice(0, 3)
  const rest = teams.slice(3)
  const mine = teams.find((t) => t.teamId === myTeamId)
  const lead = teams[0]
  return (
    <div className="lb">
      {mine && lead && (
        <p className="lb-me glass" role="status" style={teamVars(mine.color)}>
          <span className="rp-dot" aria-hidden="true" />
          {mine.rank === 1 ? <><b>{mine.name}</b> is top of the table</> : <><b>{mine.name}</b> is {ord(mine.rank)} · {Math.max(0, lead.earned - mine.earned)} pts off the top</>}
        </p>
      )}
      <ol className={`lb-podium n${top.length}`} aria-label="Top teams">
        {top.map((t, i) => <Podium key={t.teamId} t={t} i={i} played={played} move={moves.get(t.teamId)} mine={t.teamId === myTeamId} onOpen={onOpen} />)}
      </ol>
      {rest.length > 0 && (
        <ol className="lb-list" start={4} aria-label="Rest of the table">
          {rest.map((t, i) => (
            <li key={t.teamId} className={t.teamId === myTeamId ? 'mine' : ''} style={{ ...teamVars(t.color), '--i': i }}>
              <button type="button" className="lb-row" onClick={() => onOpen(t.teamId)}>
                <span className="lb-rk num">{t.rank}<Move n={moves.get(t.teamId)} /></span>
                <Crest team={t} size={36} />
                <span className="lb-nm">
                  <b className="ellipsis">{t.name}{t.teamId === myTeamId && <em> · you</em>}</b>
                  <Rounds rounds={t.rounds} played={played} />
                </span>
                <span className="lb-st xi"><CountUp value={t.earned} delay={300 + i * 60} className="num" /><small>XI</small></span>
                <span className="lb-st bn"><span className="num">{t.benched}</span><small>Bench</small></span>
                <span className="lb-st tt"><span className="num">{t.total}</span><small>Total</small></span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="mini lb-note">Ranked by XI points, then bench points. Chips show XI points per played round. Tap a team for its round points.</p>
    </div>
  )
}
