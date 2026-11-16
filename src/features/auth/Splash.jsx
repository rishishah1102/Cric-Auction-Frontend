import { useEffect, useRef, useState } from 'react'
import Sky from '../../components/atmosphere/Sky'
import Towers from '../../components/atmosphere/Towers'
import Turf from '../../components/atmosphere/Turf'
import Ball from '../../components/atmosphere/Ball'
import Button from '../../components/ui/Button'
import { getSession } from '../../lib/session'
import { go } from '../../app/nav'
import RainStopped from './RainStopped'
import './auth.css'

const HEALTH_URL = (() => {
  try {
    return new URL(import.meta.env.VITE_API_URL || '/', location.origin).origin + '/healthz'
  } catch {
    return '/healthz'
  }
})()
const GIVE_UP_MS = 60_000
const ATTEMPT_MS = 15_000
const GAP_MS = 2_000
const SLOW_MS = 4_000

// Dev-only override (?healthTimeout=5000) so the rain-stopped path can be checked quickly.
function giveUpAfter() {
  if (import.meta.env.DEV) {
    const n = Number(new URLSearchParams(location.search).get('healthTimeout'))
    if (n > 0) return n
  }
  return GIVE_UP_MS
}

const sleep = (ms, signal) => new Promise((resolve) => {
  const t = setTimeout(resolve, ms)
  signal.addEventListener('abort', () => { clearTimeout(t); resolve() }, { once: true })
})

async function ping(signal, ms) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  const onAbort = () => ctrl.abort()
  signal.addEventListener('abort', onAbort, { once: true })
  try {
    const res = await fetch(HEALTH_URL, { signal: ctrl.signal, cache: 'no-store' })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(t)
    signal.removeEventListener('abort', onAbort)
  }
}

export default function Splash() {
  const [status, setStatus] = useState('waiting') // waiting | up | down
  const [slow, setSlow] = useState(false)
  const [run, setRun] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const leavingRef = useRef(false)

  // Ignore extra taps while the router chunk loads after the first one.
  const enter = () => {
    if (leavingRef.current) return
    leavingRef.current = true
    setLeaving(true)
    go(getSession() ? '/home' : '/signin')
  }

  // Wake the server (free tiers sleep); give up after a minute.
  useEffect(() => {
    const ctrl = new AbortController()
    const deadline = Date.now() + giveUpAfter()
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS)
    ;(async () => {
      while (!ctrl.signal.aborted) {
        const left = deadline - Date.now()
        if (left <= 0) { setStatus('down'); return }
        if (await ping(ctrl.signal, Math.min(ATTEMPT_MS, left))) { setStatus('up'); return }
        if (ctrl.signal.aborted) return
        await sleep(Math.min(GAP_MS, Math.max(0, deadline - Date.now())), ctrl.signal)
      }
    })()
    return () => {
      ctrl.abort()
      clearTimeout(slowTimer)
    }
  }, [run])

  useEffect(() => {
    if (status === 'up' && getSession()) go('/home', { replace: true })
  }, [status])

  // Warm the router and sign-in chunks while the lights come on.
  useEffect(() => {
    const t = setTimeout(() => {
      import('../../app/router')
      import('./SignIn')
    }, 400)
    return () => clearTimeout(t)
  }, [])

  const retry = () => {
    setStatus('waiting')
    setSlow(false)
    setRun((r) => r + 1)
  }

  return (
    <>
      <Sky night />
      <Towers beams />
      <Turf stripes />
      {status === 'down' ? <RainStopped onRetry={retry} /> : (
        <main className="splash">
          <div className="sp-mid">
            <Ball size={92} spin />
            <h1 className="glow-v"><span className="sp-logo led">Cric <br />Auction</span></h1>
            <p className="sp-tag">Build your squad. Bid live. Win the season.</p>
          </div>
          <div className="sp-low">
            <Button size="lg" block loading={leaving} onClick={enter}>Enter the stadium</Button>
            <span className="sp-foot" aria-live="polite">
              {slow && status === 'waiting' ? 'Warming up the ground…' : 'Sign in with email. No password.'}
            </span>
          </div>
        </main>
      )}
    </>
  )
}
