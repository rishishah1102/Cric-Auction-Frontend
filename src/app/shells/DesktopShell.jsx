import { Link, NavLink, useMatch } from 'react-router'
import { skipToken, useQuery } from '@tanstack/react-query'
import Ball from '../../components/atmosphere/Ball'
import Icon from '../../components/ui/Icon'
import { auctionKey } from '../../features/workspace/workspace-context'
import { useShell } from './shell-context'

function RailLink({ to, icon, label, end }) {
  return <NavLink to={to} end={end} className="rail-i"><Icon name={icon} />{label}</NavLink>
}

// Planned workspace sections that have no screen yet.
function RailSoon({ icon, label }) {
  return <span className="rail-i soon" aria-disabled="true" title={`${label}: coming soon`}><Icon name={icon} />{label}</span>
}

// >= 1024 px: left rail with the ball logo, content on the right.
// >= 1024 px chrome only; the routed page lives in AppShell's stable <main>.
export default function DesktopRail() {
  const { openPalette } = useShell()
  const match = useMatch('/a/:auctionId/*')
  const id = match?.params.auctionId
  // Read from the cache the workspace layout fills; never fetches here. `enabled: false` keeps
  // this observer out of invalidation refetches, which would otherwise run the skipToken fn and error the query.
  const cached = useQuery({ queryKey: auctionKey(id), queryFn: skipToken, enabled: false })
  const base = id ? `/a/${encodeURIComponent(id)}` : ''

  return (
      <nav className="rail" aria-label="Main">
        <Link to="/home" className="rail-logo" aria-label="Cric Auction home"><Ball size={36} /></Link>
        {id ? (
          <>
            <RailLink to={base} end icon="home" label="Hub" />
            <RailLink to={`${base}/players`} icon="list" label="Players" />
            <RailLink to={`${base}/teams`} icon="shield" label="Teams" />
            <RailLink to={`${base}/members`} icon="users" label="Members" />
            <RailSoon icon="file" label="Rules" />
            <RailLink to={`${base}/live`} icon="bolt" label="Live" />
            {cached.data?.kind === 'fantasy' && (
              <>
                <RailLink to={`${base}/xi`} icon="user" label="XI" />
                <RailLink to={`${base}/points`} icon="chart" label="Points" />
                <RailLink to={`${base}/season`} icon="list" label="Fixtures" />
              </>
            )}
            <RailLink to={`${base}/settings`} icon="cog" label="Settings" />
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
