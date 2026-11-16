import { Suspense, lazy, startTransition, useEffect, useState } from 'react'
import Sky from '../components/atmosphere/Sky'
import Ball from '../components/atmosphere/Ball'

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

  return <Suspense fallback={<ColdFallback />}>{mode === 'splash' ? <Splash /> : <App />}</Suspense>
}
