import { useEffect, useRef } from 'react'
import './atmosphere.css'

// Dev-only counters so hidden-tab behaviour can be checked from the console.
const dbg = import.meta.env.DEV ? (window.__fx = { frames: 0, running: 0 }) : null

const DEFAULT_DURATION = { fireworks: 4200, flash: 1200 }

export default function FxCanvas({ kind = 'fireworks', play = true, onDone, duration }) {
  const ref = useRef(null)
  const doneRef = useRef(onDone)
  useEffect(() => { doneRef.current = onDone }, [onDone])

  useEffect(() => {
    const cv = ref.current
    if (!play || !cv) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doneRef.current?.()
      return undefined
    }
    const g = cv.getContext('2d')
    const cs = getComputedStyle(document.documentElement)
    const dust = cs.getPropertyValue('--fx-dust').trim()
    const flash = cs.getPropertyValue('--fx-flash').trim() === '1'
    const cols = (cs.getPropertyValue('--fx-cols').trim() || '#fff').split(/\s+/)
    const limit = duration ?? DEFAULT_DURATION[kind] ?? Infinity

    let w = 0, h = 0, raf = 0, t = 0, started = 0, finished = false
    let parts = []
    let sparks = []

    const resize = () => {
      const r = cv.getBoundingClientRect()
      const d = Math.min(2, window.devicePixelRatio || 1)
      cv.width = Math.round(r.width * d)
      cv.height = Math.round(r.height * d)
      w = r.width; h = r.height
      g.setTransform(d, 0, 0, d, 0, 0)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    resize()

    const burst = () => {
      const x = w * (0.2 + Math.random() * 0.6)
      const y = h * (0.12 + Math.random() * 0.28)
      const c = cols[Math.floor(Math.random() * cols.length)]
      for (let i = 0; i < 46; i++) {
        const a = (Math.PI * 2 * i) / 46
        const s = 1.2 + Math.random() * 1.8
        sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c })
      }
    }

    const stop = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; if (dbg) dbg.running-- }
    }
    const clear = () => g.clearRect(0, 0, cv.width, cv.height)
    const finish = () => {
      if (finished) return
      finished = true
      stop(); clear()
      doneRef.current?.()
    }

    const frame = (now) => {
      if (!started) started = now
      if (dbg) dbg.frames++
      t++
      g.clearRect(0, 0, w, h)
      if (kind === 'fireworks') {
        if (now - started <= Math.max(0, limit - 1500) && t % 55 === 1) burst()
        for (const f of sparks) {
          f.x += f.vx; f.y += f.vy; f.vy += 0.03; f.vx *= 0.985; f.l -= 0.012
          g.globalAlpha = Math.max(0, f.l); g.fillStyle = f.c
          g.beginPath(); g.arc(f.x, f.y, 1.6, 0, 7); g.fill()
        }
        g.globalAlpha = 1
        sparks = sparks.filter((f) => f.l > 0)
        if (now - started >= limit && !sparks.length) { finish(); return }
      } else {
        if (!parts.length && dust && dust !== 'none') {
          for (let i = 0; i < 34; i++) parts.push({ x: Math.random() * w, y: Math.random() * h * 0.7, v: 0.1 + Math.random() * 0.25, a: Math.random() * 6 })
        }
        for (const p of parts) {
          p.y -= p.v; p.x += Math.sin((t + p.a * 40) / 60) * 0.15
          if (p.y < -4) { p.y = h * 0.7; p.x = Math.random() * w }
          g.fillStyle = `rgba(${dust},${0.25 + 0.25 * Math.sin(t / 20 + p.a)})`
          g.beginPath(); g.arc(p.x, p.y, 1, 0, 7); g.fill()
        }
        if (flash && Math.random() < 0.08) sparks.push({ x: Math.random() * w, y: h * (0.6 + Math.random() * 0.25), l: 1 })
        for (const f of sparks) {
          g.fillStyle = `rgba(255,255,255,${f.l})`
          g.beginPath(); g.arc(f.x, f.y, 1.6 * f.l + 0.3, 0, 7); g.fill()
          f.l -= 0.08
        }
        sparks = sparks.filter((f) => f.l > 0)
        if (now - started >= limit) { finish(); return }
      }
      raf = requestAnimationFrame(frame)
    }

    const start = () => { if (!raf && !finished) { raf = requestAnimationFrame(frame); if (dbg) dbg.running++ } }
    const onVis = () => {
      if (document.hidden) stop()
      else start()
    }
    document.addEventListener('visibilitychange', onVis)
    if (!document.hidden) start()

    return () => {
      document.removeEventListener('visibilitychange', onVis)
      ro.disconnect()
      stop(); clear()
      parts = []; sparks = []
    }
  }, [kind, play, duration])

  return <canvas ref={ref} className="fx-canvas" aria-hidden="true" />
}
