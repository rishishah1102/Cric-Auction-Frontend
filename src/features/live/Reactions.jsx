import { useState } from 'react'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useLive, useLiveActions } from './live-context'

const EMOJI = ['🔥', '👏', '😮', '😂', '💸', '🏏']
const THROTTLE_MS = 500

let lastSent = 0
// True at most once per THROTTLE_MS (client side; the server throttles too).
function throttled() {
  const now = Date.now()
  if (now - lastSent < THROTTLE_MS) return false
  lastSent = now
  return true
}

function drift(id) {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return (Math.abs(h) % 90) - 45
}

function Floater({ r }) {
  const [gone, setGone] = useState(false)
  if (gone) return null
  return (
    <span className="rx" style={{ '--dx': `${drift(r.id)}px` }} onAnimationEnd={() => setGone(true)}>
      {r.emoji}
    </span>
  )
}

// Floating emoji over the stage. The store keeps the newest 12; ones present at mount do not replay.
export function ReactionFloat() {
  const reactions = useLive((s) => s.reactions)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [initial] = useState(() => new Set(reactions.map((r) => r.id)))
  if (reduced) return null
  return (
    <div className="rx-layer" aria-hidden="true">
      {reactions.filter((r) => !initial.has(r.id)).map((r) => <Floater key={r.id} r={r} />)}
    </div>
  )
}

// Reduced motion: a static tally of the recent reactions instead of floating emoji.
function Tally() {
  const reactions = useLive((s) => s.reactions)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  if (!reduced || reactions.length === 0) return null
  const counts = {}
  for (const r of reactions) counts[r.emoji] = (counts[r.emoji] || 0) + 1
  return (
    <p className="rx-tally num" role="status">
      {EMOJI.filter((e) => counts[e]).map((e) => <span key={e}>{e} {counts[e]}</span>)}
    </p>
  )
}

export default function Reactions() {
  const { react } = useLiveActions()
  const open = useLive((s) => s.conn.state === 'open')
  const send = (emoji) => { if (throttled()) react(emoji) }
  return (
    <div className="rx-bar">
      <div className="rx-btns" role="group" aria-label="Send a reaction">
        {EMOJI.map((e) => (
          <button key={e} type="button" className="rx-btn" disabled={!open} aria-label={`React ${e}`} onClick={() => send(e)}>{e}</button>
        ))}
      </div>
      <Tally />
    </div>
  )
}
