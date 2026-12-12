import { Navigate, Outlet } from 'react-router'
import { useAuction } from './workspace-context'

// Admin-only sections (Members, Fixtures, Registration): everyone else lands on the Hub.
export default function AdminOnly() {
  const { isAdmin, base } = useAuction()
  return isAdmin ? <Outlet /> : <Navigate to={base} replace />
}
