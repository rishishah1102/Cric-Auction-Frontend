import { useEffect } from 'react'
import Button from '../../../components/ui/Button'
import Icon from '../../../components/ui/Icon'
import { useLive } from '../live-context'
import { useRoomCall } from './call-context'
import './call.css'

// Compact call controls for the room header on phones and tablets: one
// "Join call" button, then icon toggles once in. Notes and errors go to a toast,
// since the header has no room for a line of text.
function CallBar({ call, inCall, open }) {
  const { state, unavailable, error } = call
  useEffect(() => {
    if (state === 'error' && error) {
      window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: 'warn', message: error } }))
    }
  }, [state, error])
  useEffect(() => {
    if (state === 'left-hidden') {
      window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: 'info', message: 'You left the call after 5 minutes away.' } }))
    }
  }, [state])
  if (unavailable && state !== 'in') return null
  const count = inCall > 0 && <span className="cb-count num" aria-label={`${inCall} in call`}>{inCall}</span>

  if (state === 'in') {
    const micTitle = !call.micAllowed ? 'Mics locked by an admin' : call.mic ? 'Turn mic off' : 'Turn mic on'
    return (
      <div className="cb" role="group" aria-label="Voice and video call">
        <button type="button" className={`cb-i${call.mic ? ' on' : ''}`} aria-pressed={call.mic} aria-label={micTitle} title={micTitle}
          disabled={!call.micAllowed} onClick={call.toggleMic}>
          <Icon name={call.mic ? 'mic' : 'mic-off'} size={18} />
        </button>
        <button type="button" className={`cb-i${call.cam ? ' on' : ''}`} aria-pressed={call.cam}
          aria-label={call.cam ? 'Turn camera off' : 'Turn camera on'} title={call.cam ? 'Turn camera off' : 'Turn camera on'} onClick={call.toggleCam}>
          <Icon name={call.cam ? 'video' : 'video-off'} size={18} />
        </button>
        <button type="button" className="cb-i leave" aria-label="Leave call" title="Leave call" onClick={call.leave}>
          <Icon name="phone-off" size={18} />
        </button>
        {count}
      </div>
    )
  }
  const label = state === 'left-hidden' ? 'Rejoin' : state === 'error' ? 'Try again' : 'Join call'
  return (
    <div className="cb" role="group" aria-label="Voice and video call">
      <Button size="sm" variant="ghost" className="cb-join" loading={state === 'joining'} disabled={!open} onClick={call.join}>
        <Icon name="phone" size={16} /><span className="cb-txt">{label}</span>
      </Button>
      {count}
    </div>
  )
}

// Join/leave and the self controls. `bar` is the compact header form.
export default function CallDock({ strip = false, bar = false }) {
  const call = useRoomCall()
  const inCall = useLive((s) => s.presence?.inCall ?? 0)
  const open = useLive((s) => s.conn.state === 'open')
  if (!call) return null
  if (bar) return <CallBar call={call} inCall={inCall} open={open} />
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
