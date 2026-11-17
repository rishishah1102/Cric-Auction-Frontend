import { useEffect, useMemo, useRef, useState } from 'react'
import Crest from '../teams/Crest'
import '../teams/teams.css'
import useFlip from './useFlip'

const ord = (n) => {
  const v = n % 100
  return `${n}${['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'}`
}
const rankMap = (teams) => new Map(teams.map((t) => [t.teamId, t.rank]))

// Arrows against the ranks shown before the data last changed; they clear after 4 s.
function useRankMoves(teams) {
  const [track, setTrack] = useState(() => ({ teams, ranks: rankMap(teams), moves: new Map() }))
  if (track.teams !== teams) {
    const moves = new Map()
    for (const t of teams) {
      const was = track.ranks.get(t.teamId)
      if (was !== undefined && was !== t.rank) moves.set(t.teamId, was - t.rank)
    }
    setTrack({ teams, ranks: rankMap(teams), moves: moves.size ? moves : track.moves })
  }
  const live = track.moves.size > 0
  useEffect(() => {
    if (!live) return undefined
    const t = setTimeout(() => setTrack((cur) => (cur.moves.size ? { ...cur, moves: new Map() } : cur)), 4000)
    return () => clearTimeout(t)
  }, [live, track.teams])
  return track.moves
}

function Row({ t, move, open, onToggle }) {
  const bodyId = `tb-${t.teamId}`
  return (
    <li data-key={t.teamId} className={`tb-li${open ? ' open' : ''}`}>
      <button type="button" className="tb-row" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
        <span className="tb-rank num">
          {t.rank}
          {move ? <b className={`tb-mv ${move > 0 ? 'up' : 'dn'}`} aria-label={move > 0 ? `Up ${move}` : `Down ${-move}`}>{move > 0 ? '▲' : '▼'}</b> : null}
        </span>
        <span className="tb-team"><Crest team={t} size={32} /><span className="ellipsis" title={t.name}>{t.name}</span></span>
        <span className="tb-n num" aria-label="Earned">{t.earned}</span>
        <span className="tb-n num dim" aria-label="Bench">{t.benched}</span>
        <span className="tb-n tb-tot num" aria-label="Total">{t.total}</span>
      </button>
      {open && (
        <ul id={bodyId} className="tb-rounds">
          {t.rounds.length === 0 ? <li className="mini">No rounds yet.</li> : t.rounds.map((r) => (
            <li key={r.roundId}><span>Round {r.number}</span><span className="num">{r.earned} earned · {r.benched} benched</span></li>
          ))}
        </ul>
      )}
    </li>
  )
}

export default function TeamsBoard({ standings, myTeamId }) {
  const teams = standings.teams
  const moves = useRankMoves(teams)
  const listRef = useRef(null)
  useFlip(listRef)
  const [open, setOpen] = useState(() => new Set())
  const mine = useMemo(() => teams.find((t) => t.teamId === myTeamId), [teams, myTeamId])
  const top = teams[0]
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <div className="tb">
      <div className="tb-head label" aria-hidden="true">
        <span>#</span><span>Team</span><span>Earned</span><span>Bench</span><span className="tb-tot">Total</span>
      </div>
      <ul ref={listRef} className="tb-list">
        {teams.map((t) => <Row key={t.teamId} t={t} move={moves.get(t.teamId)} open={open.has(t.teamId)} onToggle={() => toggle(t.teamId)} />)}
      </ul>
      {mine && top && (
        <p className="tb-foot glass" role="status">
          {mine.rank === 1 ? 'Top of the table' : `${mine.name} is ${ord(mine.rank)} · ${Math.max(0, top.earned - mine.earned)} pts off the top`}
        </p>
      )}
    </div>
  )
}
