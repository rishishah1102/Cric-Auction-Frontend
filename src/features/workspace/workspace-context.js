import { createContext, useContext } from 'react'

export const WorkspaceContext = createContext(null)

// {auction, role, isAdmin, base}
export function useAuction() {
  return useContext(WorkspaceContext)
}

export const roleLabel = (r) => (r === 'admin' ? 'Admin' : r === 'owner' ? 'Owner' : 'Viewer')
export const ROLE_TONE = { admin: 'warn', owner: 'ok', viewer: 'muted' }

export const auctionKey = (id) => ['auctions', id]
export const hubKey = (id) => ['auctions', id, 'hub']
export const membersKey = (id) => ['auctions', id, 'members']
