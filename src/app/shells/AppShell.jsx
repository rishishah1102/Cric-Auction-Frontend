import { Suspense, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { useMediaQuery } from '../../lib/useMediaQuery'
import Sky from '../../components/atmosphere/Sky'
import CommandPalette from '../CommandPalette'
import RouteFallback from './RouteFallback'
import PhoneDock from './PhoneShell'
import DesktopRail from './DesktopShell'
import useChrome from './useChrome'
import { ShellContext } from './shell-context'
import './shell.css'

export default function AppShell() {
  const desktop = useMediaQuery('(min-width: 1024px)')
  const bare = useChrome() === 'none'
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const ctx = useMemo(() => ({ openPalette: () => setPaletteOpen(true) }), [])

  return (
    <ShellContext.Provider value={ctx}>
      {!bare && <Sky night />}
      {/* One stable skeleton: only the chrome slots around <main> change (at 1024px or on full-bleed routes), so the routed page stays mounted. */}
      <div className={bare ? 'bleed-wrap' : desktop ? 'dshell' : 'pshell'}>
        {!bare && desktop && <DesktopRail />}
        <main className={bare ? 'bleed' : desktop ? 'dshell-main' : 'pshell-main'}>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
        {!bare && !desktop && <PhoneDock />}
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </ShellContext.Provider>
  )
}
