import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { membersKey, teamsKey } from '../workspace/workspace-context'

// Teams come back as {data, next}; the cache holds the plain array under
// ['auctions', id, 'teams'] (the command palette reads it).
export function useTeams(auctionId) {
  return useQuery({
    queryKey: teamsKey(auctionId),
    queryFn: async ({ signal }) => {
      const r = await api(`/auctions/${encodeURIComponent(auctionId)}/teams`, { signal })
      return Array.isArray(r) ? r : r?.data || []
    },
  })
}

// Same query as the Members page, so the list is shared.
export function useMemberList(auctionId) {
  return useQuery({
    queryKey: membersKey(auctionId),
    queryFn: async ({ signal }) => {
      const r = await api(`/auctions/${encodeURIComponent(auctionId)}/members`, { signal })
      return Array.isArray(r) ? r : r?.data || []
    },
  })
}
