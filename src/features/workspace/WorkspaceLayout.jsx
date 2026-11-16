import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import RouteFallback from '../../app/shells/RouteFallback'
import ErrorState from '../../components/ui/ErrorState'
import Icon from '../../components/ui/Icon'
import Pill from '../../components/ui/Pill'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toast-context'
import { useMyAuctions } from '../lobby/useMyAuctions'
import { ROLE_TONE, WorkspaceContext, auctionKey } from './workspace-context'
import './workspace.css'

const STATUS = { draft: ['Draft', 'muted'], ready: ['Ready', 'ok'], live: ['Live', 'live'], paused: ['Paused', 'warn'], completed: ['Completed', 'muted'] }

function Loading() {
  return (
    <section className="ws-page" aria-busy="true" aria-label="Loading auction">
      <div className="ws-head"><Skeleton w="40%" h={12} /><Skeleton w="70%" h={36} r={10} /></div>
      <Skeleton h={160} r={14} />
      <Skeleton h={160} r={14} />
    </section>
  )
}

function CodeChip({ code }) {
  const { show } = useToast()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      show({ tone: 'ok', title: `Join code ${code} copied.` })
    } catch {
      show({ tone: 'info', title: `Join code: ${code}` })
    }
  }
  return (
    <button type="button" className="ws-code" onClick={copy} aria-label={`Copy join code ${code}`}>
      <span className="label">Code</span><b className="num">{code}</b><Icon name="file" size={14} />
    </button>
  )
}

export default function WorkspaceLayout() {
  const { auctionId } = useParams()
  const id = encodeURIComponent(auctionId)
  const q = useQuery({
    queryKey: auctionKey(auctionId),
    queryFn: ({ signal }) => api(`/auctions/${id}`, { signal }),
    retry: (n, e) => n < 2 && (e?.code === 'NETWORK' || e?.code === 'TIMEOUT' || e?.status >= 500),
  })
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
    () => (auction ? { auction, role, isAdmin: role === 'admin', base: `/a/${id}` } : null),
    [auction, role, id],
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

  const [statusLabel, tone] = STATUS[auction.status] || [auction.status, 'muted']
  return (
    <WorkspaceContext.Provider value={ctx}>
      <div className="workspace" data-auction={auctionId}>
        <header className="ws-head">
          <div className="ws-eyebrow">
            <Pill tone={tone}>{statusLabel}</Pill>
            <Pill tone={ROLE_TONE[role]}>{role}</Pill>
          </div>
          <h1 className="h-display ws-title scrim">{auction.name}</h1>
          <div className="ws-meta">
            <CodeChip code={auction.code} />
            {ctx.isAdmin && (
              <Link to={`${ctx.base}/settings`} className="ws-cog" aria-label="Settings"><Icon name="cog" /></Link>
            )}
          </div>
        </header>
        <nav className="ws-tabs" aria-label="Auction sections">
          <NavLink to={ctx.base} end>Hub</NavLink>
          <NavLink to={`${ctx.base}/players`}>Players</NavLink>
          <NavLink to={`${ctx.base}/teams`}>Teams</NavLink>
          <NavLink to={`${ctx.base}/members`}>Members</NavLink>
        </nav>
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </div>
    </WorkspaceContext.Provider>
  )
}
