import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/motion.css'

// Temporary atmosphere demo, dev only (removed in a later task)
const AtmosphereDemo = import.meta.env.DEV ? lazy(() => import('./dev/AtmosphereDemo')) : null

// Temporary token sample (removed in Task 5)
const hello = (
  <main className="stack" style={{ padding: 'var(--s6)' }}>
    <span className="eyebrow">Token sample</span>
    <h1 className="h-display">Cric <em>Auction</em></h1>
    <div className="glass" style={{ padding: 'var(--s4)' }}>
      <p>Inter body text, glass panel.</p>
      <p className="num" style={{ fontSize: 28, fontWeight: 700, color: 'var(--volt)' }}>&#8377;1.25 Cr</p>
    </div>
    <div className="row" style={{ flexWrap: 'wrap' }}>
      {['volt', 'led', 'ball', 'ck', 'dh', 'no'].map((c) => (
        <span key={c} style={{ width: 44, height: 44, borderRadius: 'var(--r1)', background: `var(--${c})` }} />
      ))}
    </div>
  </main>
)

const DevApiDemo = import.meta.env.DEV ? lazy(() => import('./dev/ApiDemo.jsx')) : null

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* dev demos: #api shows the API demo, otherwise the atmosphere demo (both removed in Task 5) */}
    {DevApiDemo && location.hash === '#api'
      ? <Suspense fallback={null}><DevApiDemo /></Suspense>
      : AtmosphereDemo ? <Suspense fallback={null}><AtmosphereDemo /></Suspense> : hello}
  </StrictMode>,
)
