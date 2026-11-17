import { useEffect, useState } from 'react'
import { formatRelative } from '../../lib/format'

const CAP_MS = 120000 // matches the polling cap in PointsTable

export default function SyncLine({ sync }) {
  const [now, setNow] = useState(() => Date.now())
  const [since, setSince] = useState(null)
  const running = Boolean(sync?.running)
  // Remember when the running state began (the 30 s tick is precise enough for a 2 min cap).
  if (running && since === null) setSince(now)
  if (!running && since !== null) setSince(null)
  const present = Boolean(sync)
  useEffect(() => {
    if (!present) return undefined
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [present])
  if (!sync) return null
  // After the polling cap a still-running flag falls back to the last-synced text.
  const syncing = running && !(since !== null && now - since > CAP_MS)
  const text = syncing ? 'Syncing points…' : sync.lastSyncAt ? `Last synced ${formatRelative(sync.lastSyncAt, now)}` : 'Not synced yet'
  return <p className="mini pt-sync">{text}</p>
}
