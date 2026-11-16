import { Suspense, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { useMediaQuery } from '../../lib/useMediaQuery'
import Sky from '../../components/atmosphere/Sky'
import CommandPalette from '../CommandPalette'
import RouteFallback from './RouteFallback'
import PhoneShell from './PhoneShell'
import DesktopShell from './DesktopShell'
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
  const Shell = desktop ? DesktopShell : PhoneShell

  return (
    <ShellContext.Provider value={ctx}>
      <Sky night />
      <Shell>
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </Shell>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </ShellContext.Provider>
  )
}
