import { useEffect, useState } from 'react'
import '../../lib/visibility'

const pad = (n) => String(n).padStart(2, '0')

// Ticks once a second; the shared lib/visibility flag (<html data-hidden>) pauses it
// while the tab is hidden, and the first tick after returning resyncs.
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!document.documentElement.hasAttribute('data-hidden')) setNow(Date.now())
    }, 1000)
    return () => window.clearInterval(t)
  }, [])
  return now
}

function parts(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return { d: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 }
}

// LED-dot digits counting down to `at`. Past `at`, `whenDone` (if given)
// replaces the frozen 00:00:00.
export default function Countdown({ at, whenDone = null }) {
  const now = useNow()
  const target = new Date(at).getTime()
  const left = target - now
  if (left <= 0 && whenDone) return whenDone
  const { d, h, m, s } = parts(left)
  const text = `${d > 0 ? `${d}d ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`
  const spoken = left <= 0 ? 'The scheduled time has arrived.'
    : `Starts in ${d ? `${d} ${d === 1 ? 'day' : 'days'}, ` : ''}${h} hours and ${m} minutes.`
  return (
    <div className="cd">
      <div className="glow-v"><div className="cd-time led num" aria-hidden="true">{text}</div></div>
      <span className="sr-only">{spoken}</span>
    </div>
  )
}
