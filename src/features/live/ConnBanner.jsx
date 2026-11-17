import Button from '../../components/ui/Button'
import { useLive, useLiveActions, useLiveReady } from './live-context'

// Connection notices above the board. Inputs in BidSlot/AdminSlot disable themselves while not open.
export default function ConnBanner() {
  const state = useLive((s) => s.conn.state)
  const reason = useLive((s) => s.conn.reason)
  const attempt = useLive((s) => s.conn.attempt)
  const ready = useLiveReady()
  const { retry } = useLiveActions()

  if (state === 'stopped') return null
  let text = null
  let canRetry = false
  if (reason === 'restarting') text = 'Server restarting…'
  else if (state === 'open' || state === 'idle') text = null
  else if (reason === 'full') { text = 'Room is full. Trying again shortly.'; canRetry = true }
  else if (reason === 'offline') text = "You're offline. Waiting for a connection…"
  else if (state === 'reconnecting') { text = attempt > 0 ? `Reconnecting… attempt ${attempt}` : 'Reconnecting…'; canRetry = true }
  // The first connect shows the skeleton instead: a banner that vanishes would push the board up.
  else if (state === 'connecting') text = ready ? 'Connecting…' : null
  if (!text) return null
  return (
    <div className="lv-banner" role="status" data-state={state}>
      <span className="lv-banner-dot" aria-hidden="true" />
      <span className="lv-banner-text">{text}</span>
      {canRetry && retry && <Button variant="ghost" size="sm" onClick={retry}>Retry now</Button>}
    </div>
  )
}
