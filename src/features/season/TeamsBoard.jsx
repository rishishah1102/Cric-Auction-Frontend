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
    const t = setTimeout(() => setTrack((cur) => (cur.id === id && cur.moves.size ? { ...cur, moves: new Map() } : cur)), 4000)
    return () => clearTimeout(t)
  }, [live, id])
  return track.moves
}

function Row({ t, move, open, onToggle }) {
  const bodyId = `tb-${t.teamId}`
  return (
    <li data-key={t.teamId} className={`tb-li${open ? ' open' : ''}`} role="presentation">
      <div className="tb-row" role="row">
        <span className="tb-rank num" role="cell">
          {t.rank}
          {move ? (
            <b className={`tb-mv ${move > 0 ? 'up' : 'dn'}`}>
              <span aria-hidden="true">{move > 0 ? '▲' : '▼'}</span>
              <span className="sr-only">{move > 0 ? `Up ${move}` : `Down ${-move}`}</span>
            </b>
          ) : null}
        </span>
        <span className="tb-team" role="cell">
          <button type="button" className="tb-btn" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
            <Crest team={t} size={32} /><span className="ellipsis" title={t.name}>{t.name}</span>
            <span className="sr-only">{open ? ', hide rounds' : ', show rounds'}</span>
          </button>
        </span>
        <span className="tb-n num" role="cell">{t.earned}</span>
        <span className="tb-n num dim" role="cell">{t.benched}</span>
        <span className="tb-n tb-tot num" role="cell">{t.total}</span>
      </div>
      {open && (
        <ul id={bodyId} className="tb-rounds" role="presentation">
          {t.rounds.length === 0 ? <li className="mini">No rounds yet.</li> : t.rounds.map((r) => (
            <li key={r.roundId} role="row"><span role="cell">Round {r.number}</span><span className="num" role="cell">{r.earned} earned · {r.benched} benched</span></li>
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
      <div role="table" aria-label="Points table" className="tb-table">
        <div className="tb-head label" role="row">
          <span role="columnheader">#</span><span role="columnheader">Team</span><span role="columnheader">Earned</span><span role="columnheader">Bench</span><span role="columnheader" className="tb-tot">Total</span>
        </div>
        <ul ref={listRef} className="tb-list" role="rowgroup">
          {teams.map((t) => <Row key={t.teamId} t={t} move={moves.get(t.teamId)} open={open.has(t.teamId)} onToggle={() => toggle(t.teamId)} />)}
        </ul>
      </div>
      {mine && top && (
        <p className="tb-foot glass" role="status">
          {mine.rank === 1 ? 'Top of the table' : `${mine.name} is ${ord(mine.rank)} · ${Math.max(0, top.earned - mine.earned)} pts off the top`}
        </p>
      )}
    </div>
  )
}
