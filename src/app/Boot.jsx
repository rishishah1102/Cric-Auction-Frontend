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
// once per session to pick up the new build; a second failure shows the boundary.
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (sessionStorage.getItem('cric.reloaded')) return
    sessionStorage.setItem('cric.reloaded', '1')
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
