import { useOnline } from '../../lib/useOnline'
import '../../components/ui/ui.css'

export default function Offline() {
  const online = useOnline()
  if (online) return null
  return <div className="offline-banner" role="status">You're offline. Reconnecting when the lights come back.</div>
}
