import { Link, NavLink, useMatch } from 'react-router'
import { useCallback, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import Ball from '../../components/atmosphere/Ball'
import Icon from '../../components/ui/Icon'
import { auctionKey } from '../../features/workspace/workspace-context'
import { useMyAuctions } from '../../features/lobby/useMyAuctions'
import { useShell } from './shell-context'

function RailLink({ to, icon, label, end }) {
  return <NavLink to={to} end={end} className="rail-i"><Icon name={icon} />{label}</NavLink>
}

// >= 1024 px: left rail with the ball logo, content on the right.
// >= 1024 px chrome only; the routed page lives in AppShell's stable <main>.
export default function DesktopRail() {
  const { openPalette } = useShell()
  const match = useMatch('/a/:auctionId/*')
  const id = match?.params.auctionId
  // Read the auction from the cache the workspace layout fills, without an observer of our own:
  // a fetch-less observer can leave its options on the shared query and break the layout's refetches.
  const qc = useQueryClient()
  const subscribe = useCallback((cb) => qc.getQueryCache().subscribe(cb), [qc])
  const data = useSyncExternalStore(subscribe, () => (id ? qc.getQueryData(auctionKey(id)) : undefined))
  const cached = { data }
  const base = id ? `/a/${encodeURIComponent(id)}` : ''
  const mine = useMyAuctions()
  const isAdmin = Boolean(id) && mine.data?.find((a) => a.id === id)?.role === 'admin'

  return (
      <nav className="rail" aria-label="Main">
        <Link to="/home" className="rail-logo" aria-label="Cric Auction home"><Ball size={36} /></Link>
        {id ? (
          <>
            <RailLink to={base} end icon="home" label="Hub" />
            <RailLink to={`${base}/players`} icon="list" label="Players" />
            <RailLink to={`${base}/teams`} icon="shield" label="Teams" />
            <RailLink to={`${base}/members`} icon="users" label="Members" />
            <RailLink to={`${base}/live`} icon="bolt" label="Live" />
            {cached.data?.kind === 'fantasy' && (
              <>
                <RailLink to={`${base}/xi`} icon="user" label="XI" />
                <RailLink to={`${base}/points`} icon="chart" label="Points" />
                <RailLink to={`${base}/season`} icon="list" label="Fixtures" />
              </>
            )}
            {cached.data?.kind === 'local' && isAdmin && <RailLink to={`${base}/registration`} icon="link" label="Registration" />}
            <RailLink to={`${base}/setup`} icon="cog" label="Auction setup" />
          </>
        ) : (
          <>
            <RailLink to="/home" icon="home" label="Home" />
            <RailLink to="/me" icon="user" label="Me" />
          </>
        )}
        <button type="button" className="rail-i rail-search" onClick={openPalette} title="Search (Ctrl K)">
          <Icon name="search" />Search
        </button>
      </nav>
  )
}
