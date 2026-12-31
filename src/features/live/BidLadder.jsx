import { memo } from 'react'
import Money from '../../components/ui/Money'
import Crest from '../teams/Crest'
import { useLive } from './live-context'
import { teamVars } from '../../lib/color'

const Row = memo(function Row({ bid, team, top }) {
  return (
    <li className={`lad${top ? ' top' : ''}`} style={team ? teamVars(team.color) : undefined}>
      {team ? <Crest team={team} size={28} /> : <span className="lad-nocrest" aria-hidden="true" />}
      <span className="lad-who">
        <strong>{team?.name || 'Team'}</strong>
        {bid.source === 'auctioneer' && <small>by admin</small>}
      </span>
      <Money value={bid.amount} className="lad-amt" />
    </li>
  )
})

// Subscribes to the bid list and the team map only; the player card is not involved.
export default function BidLadder() {
  const bids = useLive((s) => s.lot?.bids)
  const teams = useLive((s) => s.teams)
  const lotId = useLive((s) => s.lot?.id ?? null)
  return (
    <section className="lv-ladder-in" aria-label="Bid history">
      <h2 className="lv-h">Bid history</h2>
      {!bids || bids.length === 0 ? (
        <p className="lv-empty">{lotId ? 'No bids yet. The first bid opens at the base price.' : 'Bids appear here once a player is on the block.'}</p>
      ) : (
        <ol className="lv-ladder-list">
          {bids.map((b, i) => <Row key={b.id} bid={b} team={teams[b.teamId]} top={i === 0} />)}
        </ol>
      )}
    </section>
  )
}
