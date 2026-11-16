import { auctionKey, hubKey, teamsKey } from '../workspace/workspace-context'

// Team colour choices come from the design tokens (--tx ... --ml in tokens.css).
const TOKENS = ['--tx', '--rs', '--ck', '--dh', '--no', '--ml']
const FALLBACK = ['#f4e76a', '#ff4b3e', '#3dc5ff', '#ff9f3d', '#b48cff', '#3ddc97']

export function paletteColors() {
  const cs = getComputedStyle(document.documentElement)
  return TOKENS.map((t, i) => {
    const v = cs.getPropertyValue(t).trim()
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : FALLBACK[i]
  })
}

// Squad slots: [key on team.squad, label]. The rules have no per-role minimums.
export const SLOTS = [['bat', 'BAT'], ['bowl', 'BOWL'], ['ar', 'AR'], ['wk', 'WK']]
export const SQUAD_ROLE_ORDER = [['keeper', 'Wicket-keepers'], ['batter', 'Batters'], ['allrounder', 'All-rounders'], ['bowler', 'Bowlers']]

export const share = (t) => (t.purse.total > 0 ? Math.max(0, Math.min(1, t.purse.left / t.purse.total)) : 0)

export function refreshTeams(qc, auctionId) {
  qc.invalidateQueries({ queryKey: teamsKey(auctionId) })
  qc.invalidateQueries({ queryKey: auctionKey(auctionId), exact: true })
  qc.invalidateQueries({ queryKey: hubKey(auctionId) })
}
