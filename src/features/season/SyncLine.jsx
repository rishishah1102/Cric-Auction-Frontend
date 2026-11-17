import { useEffect, useState } from 'react'
import { formatRelative } from '../../lib/format'

export default function SyncLine({ sync }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  if (!sync) return null
  const text = sync.running ? 'Syncing points…' : sync.lastSyncAt ? `Last synced ${formatRelative(sync.lastSyncAt, now)}` : 'Not synced yet'
  return <p className="mini pt-sync" role="status" aria-live="polite">{text}</p>
}
