// Temporary demo (removed in a later task). Mirrors reference screen 01 (splash).
import { lazy, Suspense, useState } from 'react'
import Sky from '../components/atmosphere/Sky'
import Towers from '../components/atmosphere/Towers'
import Turf from '../components/atmosphere/Turf'
import Ball from '../components/atmosphere/Ball'

const FxCanvas = lazy(() => import('../components/atmosphere/FxCanvas'))

const btn = {
  height: 44, width: '100%', maxWidth: 360, border: 0, borderRadius: 12, background: 'var(--volt)', color: 'var(--on-acc)',
  font: '800 15px/1 var(--f-disp)', letterSpacing: '.1em', textTransform: 'uppercase',
  boxShadow: '0 0 26px -6px rgba(var(--acc-rgb),.8),inset 0 -3px 0 rgba(0,0,0,.15)',
}

export default function AtmosphereDemo() {
  const [boom, setBoom] = useState(false)
  return (
    <>
      <Sky night />
      <Towers beams />
      <Turf stripes />
      <Suspense fallback={null}>
        <FxCanvas kind="flash" play />
        <FxCanvas kind="fireworks" play={boom} onDone={() => setBoom(false)} />
      </Suspense>
      <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '40px 16px 16px' }}>
        <div style={{ margin: 'auto 0', display: 'grid', justifyItems: 'center', gap: 16, paddingTop: 30 }}>
          <Ball size={72} spin style={{ filter: 'drop-shadow(0 12px 14px rgba(0,0,0,.45)) drop-shadow(0 0 26px rgba(var(--hot-rgb),.3))' }} />
          <div style={{ filter: 'var(--glow-v-f)' }}>
            <div style={{ font: '800 64px/.84 var(--f-disp)', color: 'var(--volt)', letterSpacing: '.03em', textTransform: 'var(--disp-tt)', WebkitMaskImage: 'var(--led-mask)', WebkitMaskSize: '3px 3px', maskImage: 'var(--led-mask)', maskSize: '3px 3px' }}>
              Cric<br />Auction
            </div>
          </div>
          <p style={{ color: 'var(--dim)', fontSize: 13, maxWidth: 200 }}>Build your squad. Bid live. Win the season.</p>
        </div>
        <div style={{ display: 'grid', gap: 10, width: '100%', justifyItems: 'center' }}>
          <button type="button" style={btn} onClick={() => setBoom(true)}>Enter the stadium</button>
          <span style={{ color: 'var(--faint)', fontSize: 11 }}>Sign in with email. No password.</span>
        </div>
      </main>
    </>
  )
}
