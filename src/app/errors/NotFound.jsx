import { Link } from 'react-router'
import ErrorState from '../../components/ui/ErrorState'
import ErrorScreen from './ErrorScreen'
import '../../components/ui/ui.css'

export default function NotFound() {
  return (
    <ErrorScreen>
      <ErrorState error={{ code: 'NOT_FOUND' }}>
        <Link to="/" className="btn volt md">Home</Link>
      </ErrorState>
    </ErrorScreen>
  )
}
