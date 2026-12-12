import { auctionKey, hubKey, teamsKey } from '../workspace/workspace-context'

// Team colour choices, in picker order. The backend auto-assigns from the same list.
export const PALETTE = ['#f5f7fa', '#f4e76a', '#3ddc97', '#ff9f3d', '#ff4b3e', '#9b5cff', '#16181d', '#3d8bff']
export const COLOR_NAMES = { '#f5f7fa': 'White', '#f4e76a': 'Yellow', '#3ddc97': 'Green', '#ff9f3d': 'Orange', '#ff4b3e': 'Red', '#9b5cff': 'Violet', '#16181d': 'Black', '#3d8bff': 'Blue' }
export const paletteColors = () => [...PALETTE]

// Squad slots: [key on team.squad, label]. The rules have no per-role minimums.
export const SLOTS = [['bat', 'BAT'], ['bowl', 'BOWL'], ['ar', 'AR'], ['wk', 'WK']]
export const SQUAD_ROLE_ORDER = [['keeper', 'Wicket-keepers'], ['batter', 'Batters'], ['allrounder', 'All-rounders'], ['bowler', 'Bowlers']]

export const share = (t) => (t.purse.total > 0 ? Math.max(0, Math.min(1, t.purse.left / t.purse.total)) : 0)

export function refreshTeams(qc, auctionId) {
  qc.invalidateQueries({ queryKey: teamsKey(auctionId) })
  qc.invalidateQueries({ queryKey: auctionKey(auctionId), exact: true })
  qc.invalidateQueries({ queryKey: hubKey(auctionId) })
}
