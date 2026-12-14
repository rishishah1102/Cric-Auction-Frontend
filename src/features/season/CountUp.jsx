import { useEffect, useRef } from 'react'

const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// A number that counts from its last shown value (0 on mount) to `value`.
// It writes the text node directly, so the animation causes no re-renders.
export default function CountUp({ value, ms = 900, delay = 0, className }) {
  const el = useRef(null)
  const shown = useRef(0)
  useEffect(() => {
    const node = el.current
    if (!node) return undefined
    if (still()) { shown.current = value; node.textContent = String(value); return undefined }
    const from = shown.current
    let raf = 0
    let t0 = 0
    const tick = (t) => {
      if (!t0) t0 = t + delay
      const k = Math.min(1, Math.max(0, (t - t0) / ms))
      const cur = Math.round(from + (value - from) * (1 - (1 - k) ** 3))
      shown.current = cur
      node.textContent = String(cur)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms, delay])
  return <span ref={el} className={className} aria-label={String(value)}>0</span>
}
