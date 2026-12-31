import { createElement } from 'react'
import AdminConsole from './AdminConsole'
import AuctioneerBid from './AuctioneerBid'
import { useLive } from './live-context'
import OwnerBid from './OwnerBid'

// Named slots LiveRoom renders (Task 3 contract): bid controls and admin controls.

const AUCTIONEER_MODES = new Set(['auctioneer', 'both'])

// Owners bid for their team; admins bid for any team when the bid mode allows it.
export function BidSlot() {
  const role = useLive((s) => s.me?.role ?? null)
  const canBid = useLive((s) => Boolean(s.me?.canBid))
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))
  const mode = useLive((s) => s.auction?.rules?.bidMode ?? null)
  if (canBid && role === 'owner') return createElement(OwnerBid)
  if (canAdmin && AUCTIONEER_MODES.has(mode)) return createElement(AuctioneerBid)
  return null
}

export function AdminSlot() {
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))
  return canAdmin ? createElement(AdminConsole) : null
}

// Laptop right column for a team owner (the auctioneer bids from the team row there).
export function OwnerSlot() {
  const role = useLive((s) => s.me?.role ?? null)
  const canBid = useLive((s) => Boolean(s.me?.canBid))
  return canBid && role === 'owner' ? createElement(OwnerBid) : null
}
