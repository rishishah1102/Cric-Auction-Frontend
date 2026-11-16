import { useEffect, useState } from 'react'

const pad = (n) => String(n).padStart(2, '0')

// Ticks once a second while the tab is visible; resyncs the moment it returns.
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let t = 0
    const start = () => {
      setNow(Date.now())
      t = window.setInterval(() => setNow(Date.now()), 1000)
    }
    const onVis = () => {
      window.clearInterval(t)
      if (!document.hidden) start()
    }
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  return now
}

function parts(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return { d: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 }
}

// LED-dot digits counting down to `at`.
export default function Countdown({ at }) {
  const now = useNow()
  const target = new Date(at).getTime()
  const left = target - now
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
