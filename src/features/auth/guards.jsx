import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './auth-context'
import RouteFallback from '../../app/shells/RouteFallback'
import ErrorState from '../../components/ui/ErrorState'
import ErrorScreen from '../../app/errors/ErrorScreen'

export function RequireSession() {
  const { session, signedOut, me } = useAuth()
  const loc = useLocation()
  if (!session) {
    if (signedOut) return <Navigate to="/signin" replace />
    return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  }
  if (me.data) return <Outlet />
  if (me.isError) {
    // 401s normally end in the cric:signed-out redirect; this is the backstop.
    if (me.error?.status === 401) return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
    return (
      <ErrorScreen>
        <ErrorState error={me.error} onRetry={() => me.refetch()} />
      </ErrorScreen>
    )
  }
  return <RouteFallback />
}

export function RequireOnboarded() {
  const { user } = useAuth()
  const loc = useLocation()
  if (!user.onboarded) {
    return <Navigate to={`/onboarding?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  }
  return <Outlet />
}
