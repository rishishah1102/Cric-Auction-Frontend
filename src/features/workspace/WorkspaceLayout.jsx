import { useEffect, useMemo, useRef } from 'react'
import { Link, Outlet, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import ErrorState from '../../components/ui/ErrorState'
import Skeleton from '../../components/ui/Skeleton'
import { useMyAuctions } from '../lobby/useMyAuctions'
import LiveProvider from '../live/LiveProvider'
import { WorkspaceContext, auctionKey } from './workspace-context'
import './workspace.css'
import { setMoneyUnit } from '../../lib/format'

function Loading() {
  return (
    <section className="ws-page" aria-busy="true" aria-label="Loading auction">
      <div className="ws-head"><Skeleton w="40%" h={12} /><Skeleton w="70%" h={36} r={10} /></div>
      <Skeleton h={160} r={14} />
      <Skeleton h={160} r={14} />
    </section>
  )
}

export default function WorkspaceLayout() {
  const { auctionId } = useParams()
  const id = encodeURIComponent(auctionId)
  const q = useQuery({
    queryKey: auctionKey(auctionId),
    queryFn: ({ signal }) => api(`/auctions/${id}`, { signal }),
    // Draft/ready pages have no socket yet: poll (visible tab only) so a go-live shows up. Focus refetch is the default.
    refetchInterval: (query) => (['draft', 'ready'].includes(query.state.data?.status) ? 20000 : false),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: (query) => ['draft', 'ready'].includes(query.state.data?.status) && 'always',
    retry: (n, e) => n < 2 && (e?.code === 'NETWORK' || e?.code === 'TIMEOUT' || e?.status >= 500),
  })
  // Before children render, so every amount on the page reads in this auction's unit.
  setMoneyUnit(q.data?.rules?.unit)
  const mine = useMyAuctions()
  const row = mine.data?.find((a) => a.id === auctionId)

  // The caller may have joined since the cached list was fetched; look again once.
  const retried = useRef(false)
  useEffect(() => {
    if (mine.isSuccess && !row && q.isSuccess && !mine.isFetching && !retried.current) {
      retried.current = true
      mine.refetch()
    }
  }, [mine, row, q.isSuccess])

  const auction = q.data
  const role = row?.role || 'viewer'
  const ctx = useMemo(
    () => (auction
      ? { auction, role, isAdmin: role === 'admin', base: `/a/${id}`, teamId: row?.teamId ?? null, isFantasy: auction.kind === 'fantasy' }
      : null),
    [auction, role, id, row?.teamId],
  )

  if (q.isError) {
    return (
      <section className="ws-page">
        <ErrorState error={q.error} onRetry={q.error?.code === 'NOT_FOUND' ? undefined : () => q.refetch()}>
          <Link to="/home" className="btn ghost">Back home</Link>
        </ErrorState>
      </section>
    )
  }
  if (mine.isError && !mine.data) {
    return <section className="ws-page"><ErrorState error={mine.error} onRetry={() => mine.refetch()} /></section>
  }
  if (!ctx || mine.isPending) return <Loading />

  return (
    <WorkspaceContext.Provider value={ctx}>
      <LiveProvider>
        <Outlet />
      </LiveProvider>
    </WorkspaceContext.Provider>
  )
}
