import { useMemo } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { playersKey } from '../workspace/workspace-context'
import { roleRank } from './xi-rules'

const EMPTY = []

// A team's sold players. Lives under playersKey, so player/sale changes refresh it.
export function useSquad(auctionId, teamId) {
  const q = useQuery({
    queryKey: [...playersKey(auctionId), 'squad', teamId],
    enabled: Boolean(teamId),
    queryFn: async ({ signal }) => {
      const r = await api(`/auctions/${encodeURIComponent(auctionId)}/players`, { query: { teamId, limit: 100 }, signal })
      return Array.isArray(r) ? r : r?.data || []
    },
  })
  const list = useMemo(
    () => [...(q.data || EMPTY)].sort((a, b) => roleRank(a.role) - roleRank(b.role) || (a.number ?? 0) - (b.number ?? 0)),
    [q.data],
  )
  const byId = useMemo(() => new Map(list.map((p) => [p.id, p])), [list])
  return { byId, list, isPending: Boolean(teamId) && q.isPending, isError: q.isError, error: q.error, refetch: q.refetch }
}

// id -> {id, name, role, overseas, number}: the squad first, then GET /players/:id for
// released or dropped players that are no longer in it.
export function usePlayerNames(auctionId, ids, squadById, squadReady = true) {
  const extra = useMemo(() => [...new Set(ids)].filter((id) => !squadById?.has(id)), [ids, squadById])
  const datas = useQueries({
    queries: extra.map((pid) => ({
      queryKey: [...playersKey(auctionId), 'one', pid],
      staleTime: 5 * 60_000,
      enabled: squadReady,
      queryFn: ({ signal }) => api(`/auctions/${encodeURIComponent(auctionId)}/players/${encodeURIComponent(pid)}`, { signal }),
    })),
    combine: (rs) => rs.map((r) => r.data), // structurally shared, so stable between renders
  })
  return useMemo(() => {
    const m = new Map(squadById || [])
    for (const p of datas) if (p?.id) m.set(p.id, { id: p.id, name: p.name, role: p.role, overseas: Boolean(p.overseas), number: p.number })
    return m
  }, [squadById, datas])
}
