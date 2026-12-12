import { CR_RE, toCr } from '../rules/rules-model'
import { auctionKey, hubKey, playersKey, teamsKey } from '../workspace/workspace-context'

export const ROLES = [
  { value: 'batter', label: 'Batter', short: 'BAT' },
  { value: 'bowler', label: 'Bowler', short: 'BOWL' },
  { value: 'allrounder', label: 'All-rounder', short: 'AR' },
  { value: 'keeper', label: 'Wicket-keeper', short: 'WK' },
]
export const roleLabel = (r) => ROLES.find((x) => x.value === r)?.label || r || ''

export const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'sold', label: 'Sold' },
  { value: 'unsold', label: 'Unsold' },
]
export const STATUS_PILL = { upcoming: ['Upcoming', 'muted'], onBlock: ['On block', 'live'], sold: ['Sold', 'ok'], unsold: ['Unsold', 'warn'] }

export { PAGE_SIZE } from '../../lib/paging'

// Form state (all strings) from a server player, or blanks for a new one.
export function playerToForm(p) {
  return {
    name: p?.name || '', role: p?.role || '', country: p?.country || '', overseas: Boolean(p?.overseas),
    basePrice: p ? String(Number(p.basePrice)) : '', set: p?.set || '', realTeam: p?.realTeam || '',
    cricbuzzName: p?.cricbuzzName || '',
    photoUrl: p?.photoUrl || '',
    email: p?.email || '', answers: { ...(p?.answers || {}) },
  }
}


// Request body from the form; problems go into errs (field name -> message).
export function buildPlayer(f, errs, { creating, local = false }) {
  const name = f.name.trim()
  if (name.length < 2 || name.length > 100) errs.name = 'Name must be 2 to 100 characters.'
  if (local) {
    // Local auctions: the role is optional and the email identifies the player.
    // Players added before emails existed may have none: only a new player must
    // give one, and an empty field on an edit leaves the email untouched.
    const email = f.email.trim().toLowerCase()
    if (email ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) : creating) errs.email = 'Enter a valid email address.'
    const body = { name, role: f.role, photoUrl: f.photoUrl }
    if (email) body.email = email
    addPrice(f, errs, body, creating)
    return body
  }
  if (!f.role) errs.role = 'Pick a role.'
  const body = {
    name, role: f.role, country: f.country.trim(), overseas: f.overseas, set: f.set.trim(), realTeam: f.realTeam.trim(),
    cricbuzzName: f.cricbuzzName.trim(), photoUrl: f.photoUrl,
  }
  addPrice(f, errs, body, creating)
  return body
}

function addPrice(f, errs, body, creating) {
  const price = f.basePrice.trim()
  if (price) {
    const v = toCr(price, 'basePrice', errs)
    if (v !== null) {
      if (v <= 0) errs.basePrice = 'Base price must be more than 0.'
      else body.basePrice = v
    }
  } else if (!creating) errs.basePrice = 'Enter a base price in Cr.'
}

// After any change to players: lists, the counts on the auction, the hub and team purses.
export function refreshAuctionData(qc, auctionId) {
  qc.invalidateQueries({ queryKey: playersKey(auctionId) })
  qc.invalidateQueries({ queryKey: teamsKey(auctionId) })
  qc.invalidateQueries({ queryKey: auctionKey(auctionId), exact: true })
  qc.invalidateQueries({ queryKey: hubKey(auctionId) })
}
