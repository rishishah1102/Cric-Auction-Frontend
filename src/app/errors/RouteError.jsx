import { Link, useNavigate, useRouteError } from 'react-router'
import ErrorState from '../../components/ui/ErrorState'
import ErrorScreen from './ErrorScreen'
import '../../components/ui/ui.css'

export default function RouteError() {
  const err = useRouteError()
  const navigate = useNavigate()
  let error
  if (err && typeof err === 'object' && 'code' in err) error = err
  else if (err?.status === 403) error = { code: 'FORBIDDEN', message: '' }
  else if (err?.status === 404) error = { code: 'NOT_FOUND' }
  else error = { code: 'UNKNOWN', message: import.meta.env.DEV ? (err?.statusText || err?.message || '') : 'Please try again in a moment.' }
  return (
    <ErrorScreen>
      <ErrorState error={error} onRetry={() => navigate(0)}>
        <Link to="/" className="btn ghost md">Home</Link>
      </ErrorState>
    </ErrorScreen>
  )
}
