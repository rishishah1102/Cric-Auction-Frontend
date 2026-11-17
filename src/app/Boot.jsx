import { Suspense, lazy, startTransition, useEffect, useState } from 'react'
import Sky from '../components/atmosphere/Sky'
import Ball from '../components/atmosphere/Ball'
import ErrorBoundary from './ErrorBoundary'

// The splash at "/" renders on its own so the first screen ships without the
// router and query client. Everything else goes through the app router, which
// the splash prefetches and mounts as soon as it navigates (see nav.js).
const Splash = lazy(() => import('../features/auth/Splash'))
const App = lazy(() => import('./router'))

// Static night sky while the first chunks load on a cold deep link (no animation).
function ColdFallback() {
  return (
    <>
      <Sky night={false} />
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }} role="status" aria-label="Loading">
        <Ball size={40} />
      </div>
    </>
  )
}

// A deploy replaces hashed chunks, so a stale tab can fail to load one. Reload
// once per minute to pick up the new build; a repeat failure shows the boundary.
// The guard is a timestamp so a later deploy can trigger one more reload.
const RELOAD_GUARD_MS = 60_000
window.addEventListener('vite:preloadError', (e) => {
  try {
    const last = Number(sessionStorage.getItem('cric.reloaded')) || 0
    if (Date.now() - last < RELOAD_GUARD_MS) return
    sessionStorage.setItem('cric.reloaded', String(Date.now()))
  } catch {
    return
  }
  e.preventDefault()
  location.reload()
})

export default function Boot() {
  const [mode, setMode] = useState(() => (location.pathname === '/' ? 'splash' : 'app'))

  useEffect(() => {
    if (mode !== 'splash') return undefined
    const toApp = () => startTransition(() => setMode('app'))
    window.addEventListener('cric:boot', toApp)
    window.addEventListener('popstate', toApp)
    return () => {
      window.removeEventListener('cric:boot', toApp)
      window.removeEventListener('popstate', toApp)
    }
  }, [mode])

  return (
    <ErrorBoundary>
      <Suspense fallback={<ColdFallback />}>{mode === 'splash' ? <Splash /> : <App />}</Suspense>
    </ErrorBoundary>
  )
}
