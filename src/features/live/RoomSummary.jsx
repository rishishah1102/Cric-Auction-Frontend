import { Link } from 'react-router'
import Money from '../../components/ui/Money'
import Crest from '../teams/Crest'
import { useAuction } from '../workspace/workspace-context'
import { useLive } from './live-context'

// status completed: the final table. Divs with table roles, so phones can restack the cells.
export default function RoomSummary() {
  const { base, isFantasy } = useAuction()
  const teams = useLive((s) => s.teams)
  const order = useLive((s) => s.teamOrder)
  const counts = useLive((s) => s.auction?.counts)
  const squadMax = useLive((s) => s.auction?.rules?.squadMax ?? 0)

  const rows = order.map((id) => teams[id]).filter(Boolean)
  const sum = (f) => rows.reduce((a, t) => a + Math.round(f(t) * 100), 0) / 100
  return (
    <div className="lv-sum">
      <div className="lv-pre-head">
        <h2 className="h-display">The auction is <em>over</em></h2>
        <p className="dim">
          {counts ? `${counts.sold} sold, ${counts.unsold} unsold of ${counts.players} players.` : 'Final squads below.'}
        </p>
      </div>
      <div className="lv-table" role="table" aria-label="Final squads">
        <div className="lv-tr head" role="row">
          <span role="columnheader">Team</span>
          <span role="columnheader">Spent</span>
          <span role="columnheader">Left</span>
          <span role="columnheader">Squad</span>
        </div>
        {rows.map((t) => (
          <div key={t.id} className="lv-tr" role="row">
            <span className="lv-td team" role="cell"><Crest team={t} size={30} /><strong className="ellipsis" title={t.name}>{t.name}</strong></span>
            <span className="lv-td" role="cell" data-label="Spent"><Money value={t.purse.spent} /></span>
            <span className="lv-td" role="cell" data-label="Left"><Money value={t.purse.left} /></span>
            <span className="lv-td num" role="cell" data-label="Squad">{t.squad.count}{squadMax ? `/${squadMax}` : ''}</span>
          </div>
        ))}
        <div className="lv-tr foot" role="row">
          <span className="lv-td" role="cell"><strong>Total</strong></span>
          <span className="lv-td" role="cell" data-label="Spent"><Money value={sum((t) => t.purse.spent)} /></span>
          <span className="lv-td" role="cell" data-label="Left"><Money value={sum((t) => t.purse.left)} /></span>
          <span className="lv-td num" role="cell" data-label="Squad">{rows.reduce((a, t) => a + t.squad.count, 0)}</span>
        </div>
      </div>
      <nav className="lv-sum-links" aria-label="Next">
        <Link to={`${base}/teams`} className="btn volt">Teams</Link>
        {isFantasy && <Link to={`${base}/xi`} className="btn ghost">Pick your XI</Link>}
        {isFantasy && <Link to={`${base}/points`} className="btn ghost">Points</Link>}
        <Link to={base} className="btn ghost">Back to hub</Link>
      </nav>
    </div>
  )
}
