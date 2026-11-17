import Button from '../../../components/ui/Button'
import { useLive } from '../live-context'
import { useRoomCall } from './call-context'
import './call.css'

// Join/leave and the self controls. `strip` is the slim phone layout above the room header.
export default function CallDock({ strip = false }) {
  const call = useRoomCall()
  const inCall = useLive((s) => s.presence?.inCall ?? 0)
  const open = useLive((s) => s.conn.state === 'open')
  if (!call) return null
  const { state, unavailable, error } = call
  const count = <span className="cd-count" aria-live="polite">{inCall} in call</span>

  let body
  if (unavailable && state !== 'in') {
    body = <span className="cd-note">Calls aren&apos;t available right now</span>
  } else if (state === 'in') {
    body = (
      <>
        <Button size="sm" variant={call.mic ? 'volt' : 'ghost'} aria-pressed={call.mic} disabled={!call.micAllowed}
          title={call.micAllowed ? undefined : 'Mics locked by an admin'} onClick={call.toggleMic}>
          {call.mic ? 'Mic on' : 'Mic off'}
        </Button>
        <Button size="sm" variant={call.cam ? 'volt' : 'ghost'} aria-pressed={call.cam} onClick={call.toggleCam}>
          {call.cam ? 'Camera on' : 'Camera off'}
        </Button>
        <Button size="sm" variant="ghost" onClick={call.leave}>Leave</Button>
        {!call.micAllowed && <span className="cd-note" role="status">Mics locked by an admin</span>}
        {count}
      </>
    )
  } else if (state === 'left-hidden') {
    body = (
      <>
        <span className="cd-note" role="status">You left the call after 5 minutes away</span>
        <Button size="sm" onClick={call.join} disabled={!open}>Rejoin</Button>
        {count}
      </>
    )
  } else {
    body = (
      <>
        <Button size="sm" loading={state === 'joining'} disabled={!open} onClick={call.join}>
          {state === 'error' ? 'Try again' : 'Join call'}
        </Button>
        {state === 'error' && error && <span className="cd-note" role="alert">{error}</span>}
        {inCall > 0 && count}
      </>
    )
  }
  return <div className={`cd${strip ? ' strip' : ''}`} role="group" aria-label="Voice and video call">{body}</div>
}
