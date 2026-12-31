import { BidMsg, BidStepper } from './AuctioneerBid'
import { useLive } from './live-context'
import TeamStrip from './TeamStrip'
import { useAuctioneerBid } from './useAuctioneerBid'

const AUCTIONEER_MODES = new Set(['auctioneer', 'both'])

// One tree in both states, so an open squad sheet survives a lot opening or closing.
function Row({ ab }) {
  return (
    <>
      <div className="ts-bar">
        <h2 className="lv-h">{ab ? 'Teams · tap a team to bid for it' : 'Teams · tap a team to see its squad'}</h2>
        {ab ? <BidStepper ab={ab} /> : <span className="ts-note">Can bid up to</span>}
      </div>
      <TeamStrip ab={ab} />
      {ab && <BidMsg ab={ab} />}
    </>
  )
}

function Bid() {
  // null between lots: the strip shows the teams for browsing.
  return <Row ab={useAuctioneerBid()} />
}

// The laptop team row: bid buttons for an auctioneer admin, squad links for everyone else.
export default function DeskTeams() {
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))
  const mode = useLive((s) => s.auction?.rules?.bidMode ?? null)
  return <section className="lv-strip" aria-label="Teams">{canAdmin && AUCTIONEER_MODES.has(mode) ? <Bid /> : <Row ab={null} />}</section>
}
