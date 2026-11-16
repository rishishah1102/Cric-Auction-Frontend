import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'

export const MINE_KEY = ['auctions', 'mine']

async function fetchMine({ signal }) {
  // Lists come back as {data, next}; this one is not paged.
  const r = await api('/me/auctions', { signal })
  return Array.isArray(r) ? r : r?.data || []
}

export function useMyAuctions() {
  return useQuery({ queryKey: MINE_KEY, queryFn: fetchMine })
}
