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

export const PAGE_SIZE = 50

// Form state (all strings) from a server player, or blanks for a new one.
export function playerToForm(p) {
  return {
    name: p?.name || '', role: p?.role || '', country: p?.country || '', overseas: Boolean(p?.overseas),
    basePrice: p ? String(Number(p.basePrice)) : '', set: p?.set || '', realTeam: p?.realTeam || '',
    battingStyle: p?.battingStyle || '', bowlingStyle: p?.bowlingStyle || '', cricbuzzName: p?.cricbuzzName || '',
    photoUrl: p?.photoUrl || '',
  }
}


// Request body from the form; problems go into errs (field name -> message).
export function buildPlayer(f, errs, { creating }) {
  const name = f.name.trim()
  if (name.length < 2 || name.length > 100) errs.name = 'Name must be 2 to 100 characters.'
  if (!f.role) errs.role = 'Pick a role.'
  const body = {
    name, role: f.role, country: f.country.trim(), overseas: f.overseas, set: f.set.trim(), realTeam: f.realTeam.trim(),
    battingStyle: f.battingStyle.trim(), bowlingStyle: f.bowlingStyle.trim(), cricbuzzName: f.cricbuzzName.trim(), photoUrl: f.photoUrl,
  }
  const price = f.basePrice.trim()
  if (price) {
    const v = toCr(price, 'basePrice', errs)
    if (v !== null) {
      if (v <= 0) errs.basePrice = 'Base price must be more than 0.'
      else body.basePrice = v
    }
  } else if (!creating) errs.basePrice = 'Enter a base price in Cr.'
  return body
}

// After any change to players: lists, the counts on the auction, the hub and team purses.
export function refreshAuctionData(qc, auctionId) {
  qc.invalidateQueries({ queryKey: playersKey(auctionId) })
  qc.invalidateQueries({ queryKey: teamsKey(auctionId) })
  qc.invalidateQueries({ queryKey: auctionKey(auctionId), exact: true })
  qc.invalidateQueries({ queryKey: hubKey(auctionId) })
}
