import { teamVars } from '../../lib/color'
import { ROLE_ORDER, roleRank } from './xi-rules'

const ROLE_SHORT = Object.fromEntries(ROLE_ORDER.map(([r, s]) => [r, s]))
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' })

// Column header: the two sides stacked, the date under them. Opens the match's points.
export function FxHead({ f, onFixture }) {
  const [a, b] = f.teams.length === 2 ? f.teams : [f.title, '']
  const d = new Date(f.startsAt)
  return (
    <th scope="col" className={`rp-fx${f.status === 'scored' ? ' done' : ''}`}>
      <button type="button" onClick={() => onFixture(f.id)} title={`${f.title}: see match points`}>
        <b>{a}</b>{b && <i>v</i>}{b && <b>{b}</b>}
        <small>{Number.isNaN(d.getTime()) ? '' : day.format(d)}</small>
        <span className="sr-only">, open match points</span>
      </button>
    </th>
  )
}

export function Cell({ v, off }) {
  const cls = off ? 'off' : v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero'
  return <td className={`rp-n num ${cls}`}>{v}</td>
}

// Teams × fixtures for one round: each cell is the team's XI points in that match.
export default function RoundGrid({ grid, meta, season, selected, myTeam, onTeam, onFixture }) {
  const { fixtures, teams } = grid
  const ranks = teams.map((t) => teams.findIndex((x) => x.earned === t.earned && x.benched === t.benched) + 1)
  return (
    <section className="rp-card glass" aria-label="Teams this round">
      <header className="rp-card-h"><h3>Teams</h3><span className="mini">Tap a team to see its XI · tap a match for its scorecard points</span></header>
      <div className="rp-scroll">
        <table className="rp-table teams">
          <thead>
            <tr>
              <th scope="col" className="rp-first"><span className="rp-rk">#</span>Team</th>
              {fixtures.map((f) => <FxHead key={f.id} f={f} onFixture={onFixture} />)}
              <th scope="col" className="rp-tot">Round</th>
              <th scope="col" className="rp-tot">Season</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((t, i) => {
              const m = meta.get(t.teamId)
              const on = t.teamId === selected
              return (
                <tr key={t.teamId} className={`rp-row${on ? ' on' : ''}${t.teamId === myTeam ? ' mine' : ''}`} style={{ ...teamVars(m?.color), '--i': i }}>
                  <th scope="row" className="rp-first">
                    <button type="button" aria-pressed={on} onClick={() => onTeam(t.teamId)}>
                      <span className="rp-rk num">{ranks[i]}</span>
                      <span className="rp-dot" aria-hidden="true" />
                      <span className="ellipsis" title={t.teamName}><span className="rp-code">{m?.shortCode || t.teamName}</span><span className="rp-full">{t.teamName}</span></span>
                    </button>
                  </th>
                  {t.hidden ? fixtures.map((f) => <td key={f.id} className="rp-n off">—</td>) : t.points.map((v, j) => <Cell key={fixtures[j].id} v={v} />)}
                  <td className="rp-n rp-tot num">{t.hidden ? '—' : t.earned}</td>
                  <td className="rp-n rp-tot num season">{season.get(t.teamId)?.earned ?? 0}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function PlayerRow({ p, fixtures, i, bench }) {
  return (
    <tr className={`rp-row${bench ? ' bench' : ''}`} style={{ '--i': i }}>
      <th scope="row" className="rp-first">
        <span className="rp-who">
          <b className="ellipsis" title={p.name}>{p.name}</b>
          <small className="ellipsis">{[ROLE_SHORT[p.role] || p.role, p.realTeam].filter(Boolean).join(' · ')}</small>
        </span>
      </th>
      {p.points.map((v, j) => <Cell key={fixtures[j].id} v={v} off={!p.plays[j] && v === 0} />)}
      <td className="rp-n rp-tot num">{p.total}</td>
    </tr>
  )
}

// One team's XI × fixtures, then its bench. Faded zeros are matches the player's side isn't in.
export function PlayerGrid({ team, fixtures, onFixture, showBench, onBench }) {
  const players = [...team.players].sort((a, b) => roleRank(a.role) - roleRank(b.role) || b.total - a.total)
  const bench = team.bench || []
  const span = fixtures.length + 2
  return (
    <div className="rp-scroll">
      <table className="rp-table">
        <thead>
          <tr>
            <th scope="col" className="rp-first">Playing XI</th>
            {fixtures.map((f) => <FxHead key={f.id} f={f} onFixture={onFixture} />)}
            <th scope="col" className="rp-tot">Total</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p, i) => <PlayerRow key={p.playerId} p={p} fixtures={fixtures} i={i} />)}
          <tr className="rp-sumrow">
            <th scope="row" className="rp-first">XI points</th>
            {team.points.map((v, j) => <td key={fixtures[j].id} className="rp-n num">{v}</td>)}
            <td className="rp-n rp-tot num">{team.earned}</td>
          </tr>
        </tbody>
        {bench.length > 0 && (
          <tbody className="rp-bench">
            <tr>
              <td colSpan={span} className="rp-bench-h">
                <button type="button" aria-expanded={showBench} onClick={onBench}>
                  <span>Bench <small>({bench.length})</small></span>
                  <b className="num">{team.benched} pts</b>
                  <i className="rp-chev" aria-hidden="true" />
                </button>
              </td>
            </tr>
            {showBench && bench.map((p, i) => <PlayerRow key={p.playerId} p={p} fixtures={fixtures} i={i} bench />)}
          </tbody>
        )}
      </table>
    </div>
  )
}
