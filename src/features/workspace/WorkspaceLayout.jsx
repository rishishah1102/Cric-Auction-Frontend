import { Suspense } from 'react'
import { Outlet, useParams } from 'react-router'
import RouteFallback from '../../app/shells/RouteFallback'

// Stub: the real workspace (hub, players, teams, members, settings) lands in Task 7.
export default function WorkspaceLayout() {
  const { auctionId } = useParams()
  return (
    <div className="workspace" data-auction={auctionId}>
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </div>
  )
}
