import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/motion.css'
import ToastProvider from './components/ui/ToastProvider'
import './lib/visibility'

// Dev-only /_kit showcase; dropped from production builds by the DEV conditional.
// The router arrives in Task 6, which replaces this file's render.
const Kit = import.meta.env.DEV ? lazy(() => import('./dev/Kit')) : null

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      {Kit ? <Suspense fallback={null}><Kit /></Suspense> : <main style={{ padding: 'var(--s6)' }}><h1 className="h-display">Cric <em>Auction</em></h1></main>}
    </ToastProvider>
  </StrictMode>,
)
