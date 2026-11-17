import { Link, Outlet } from 'react-router'
import EmptyState from '../../components/ui/EmptyState'
import { useAuction } from '../workspace/workspace-context'

export default function FantasyOnly() {
  const { isFantasy, base } = useAuction()
  if (isFantasy) return <Outlet />
  return (
    <EmptyState
      title="Season points are for fantasy auctions only."
      action={<Link to={base} className="btn ghost md"><span className="btn-label">Back to Hub</span></Link>}
    />
  )
}
