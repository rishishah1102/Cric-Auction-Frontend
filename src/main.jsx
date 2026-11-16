import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/saira-condensed/800.css'

document.body.style.margin = '0'
const hello = (
    <main style={{ margin: 0, minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#050d14', color: '#fff', fontFamily: 'Inter, sans-serif' }}>
      <h1 style={{ fontFamily: '"Saira Condensed", sans-serif', fontWeight: 800 }}>Cric Auction</h1>
    </main>
)

const DevApiDemo = import.meta.env.DEV ? lazy(() => import('./dev/ApiDemo.jsx')) : null

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {hello}
    {DevApiDemo && <Suspense><DevApiDemo /></Suspense>}
  </StrictMode>,
)
