import { Suspense, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { useMediaQuery } from '../../lib/useMediaQuery'
import Sky from '../../components/atmosphere/Sky'
import CommandPalette from '../CommandPalette'
import RouteFallback from './RouteFallback'
import PhoneDock from './PhoneShell'
import DesktopRail from './DesktopShell'
import { ShellContext } from './shell-context'
import './shell.css'

export default function AppShell() {
  const desktop = useMediaQuery('(min-width: 1024px)')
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
      <Sky night />
      {/* Fixed child slots: only the chrome around <main> changes at 1024px, so the routed page stays mounted. */}
      <div className={desktop ? 'dshell' : 'pshell'}>
        {desktop ? <DesktopRail /> : null}
        <main className={desktop ? 'dshell-main' : 'pshell-main'}>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
        {desktop ? null : <PhoneDock />}
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </ShellContext.Provider>
  )
}
