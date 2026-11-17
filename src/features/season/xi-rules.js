// Mirrors the server's lineup rules (season/lineups.go). The server stays the truth:
// its LINEUP_INVALID fields use the same keys and messages.
export const XI_RULES = { size: 11, batter: 2, bowler: 3, allrounder: 1, keeper: 1, overseasMax: 4 }

// Order the ground and lists use.
export const ROLE_ORDER = [['keeper', 'WK', 'Wicket-keepers'], ['batter', 'BAT', 'Batters'], ['allrounder', 'AR', 'All-rounders'], ['bowler', 'BOWL', 'Bowlers']]
export const roleRank = (r) => {
  const i = ROLE_ORDER.findIndex((x) => x[0] === r)
  return i < 0 ? ROLE_ORDER.length : i
}

export function checkXI(ids, squadById) {
  const meters = { count: ids.length, batters: 0, bowlers: 0, allrounders: 0, keepers: 0, overseas: 0 }
  const errors = {}
  const seen = new Set()
  let dup = false
  let foreign = false
  for (const id of ids) {
    if (seen.has(id)) {
      dup = true
      continue
    }
    seen.add(id)
    const p = squadById.get(id)
    if (!p) {
      foreign = true
      continue
    }
    if (p.role === 'batter') meters.batters++
    else if (p.role === 'bowler') meters.bowlers++
    else if (p.role === 'allrounder') meters.allrounders++
    else if (p.role === 'keeper') meters.keepers++
    if (p.overseas) meters.overseas++
  }
  if (ids.length !== XI_RULES.size) errors.playerIds = `Pick exactly ${XI_RULES.size} players`
  else if (dup) errors.playerIds = 'Duplicate player'
  else if (foreign) errors.playerIds = 'A pick is not in your squad'
  if (meters.batters < XI_RULES.batter) errors.batters = `Need at least ${XI_RULES.batter} batters (have ${meters.batters})`
  if (meters.bowlers < XI_RULES.bowler) errors.bowlers = `Need at least ${XI_RULES.bowler} bowlers (have ${meters.bowlers})`
  if (meters.allrounders < XI_RULES.allrounder) errors.allrounders = `Need at least ${XI_RULES.allrounder} all-rounder (have ${meters.allrounders})`
  if (meters.keepers < XI_RULES.keeper) errors.keepers = `Need at least ${XI_RULES.keeper} keeper (have ${meters.keepers})`
  if (meters.overseas > XI_RULES.overseasMax) errors.overseas = `At most ${XI_RULES.overseasMax} overseas (have ${meters.overseas})`
  return { ok: Object.keys(errors).length === 0, meters, errors }
}
