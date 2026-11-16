import { Link, useNavigate, useRouteError } from 'react-router'
import ErrorState from '../../components/ui/ErrorState'
import ErrorScreen from './ErrorScreen'
import '../../components/ui/ui.css'

export default function RouteError() {
  const err = useRouteError()
  const navigate = useNavigate()
  const error = err && typeof err === 'object' && 'code' in err
    ? err
    : { code: err?.status === 404 ? 'NOT_FOUND' : 'UNKNOWN', message: err?.statusText || err?.message || 'Something went wrong' }
  return (
    <ErrorScreen>
      <ErrorState error={error} onRetry={() => navigate(0)}>
        <Link to="/" className="btn ghost md">Home</Link>
      </ErrorState>
    </ErrorScreen>
  )
}
