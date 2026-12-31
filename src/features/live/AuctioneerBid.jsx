import Stepper from '../../components/ui/Stepper'
import TeamStrip from './TeamStrip'
import { useAuctioneerBid } from './useAuctioneerBid'

export function BidStepper({ ab }) {
  return <Stepper label="Bid amount" value={ab.amount} onChange={ab.onStep} min={ab.min} max={ab.max} step={ab.step} />
}

export function BidMsg({ ab }) {
  const { msg, hint } = ab
  // Always mounted: a live region inserted with its text is often not announced.
  return (
    <p className={`ob-why${msg ? ` ${msg.tone}` : ''}`} role="status">
      {msg ? <><strong>{msg.title}</strong>{msg.body ? ` ${msg.body}` : ''}</> : hint}
    </p>
  )
}

// Phone dock in auctioneer mode: the amount, then one chip per team to bid for it.
export default function AuctioneerBid() {
  const ab = useAuctioneerBid()
  if (!ab) return null
  return (
    <section className="ab" aria-label="Record a bid">
      <BidStepper ab={ab} />
      <TeamStrip variant="dock" ab={ab} />
      <BidMsg ab={ab} />
    </section>
  )
}
