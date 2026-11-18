import { createContext, useContext } from 'react'

export const WorkspaceContext = createContext(null)

// {auction, role, isAdmin, base, teamId, isFantasy}
export function useAuction() {
  return useContext(WorkspaceContext)
}

// Only IPL auctions have overseas players; local ones never show them.
export function useHasOverseas() {
  return useContext(WorkspaceContext)?.auction?.kind !== 'local'
}

export const roleLabel = (r) => (r === 'admin' ? 'Admin' : r === 'owner' ? 'Owner' : 'Viewer')
export const ROLE_TONE = { admin: 'warn', owner: 'ok', viewer: 'muted' }
// status -> [label, pill tone]
export const AUCTION_STATUS = { draft: ['Draft', 'muted'], ready: ['Ready', 'ok'], live: ['Live', 'live'], paused: ['Paused', 'warn'], completed: ['Completed', 'muted'] }

export const auctionKey = (id) => ['auctions', id]
export const hubKey = (id) => ['auctions', id, 'hub']
export const membersKey = (id) => ['auctions', id, 'members']

// Players and teams lists live under these prefixes; the command palette reads them.
export const playersKey = (id) => ['auctions', id, 'players']
export const teamsKey = (id) => ['auctions', id, 'teams']

export const liveKey = (id) => ['auctions', id, 'live']
export const seasonKey = (id) => ['auctions', id, 'season']
