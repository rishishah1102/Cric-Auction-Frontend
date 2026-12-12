import { Suspense, useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import RouteFallback from '../../app/shells/RouteFallback'
import Icon from '../../components/ui/Icon'
import Pill from '../../components/ui/Pill'
import { useToast } from '../../components/ui/toast-context'
import { AUCTION_STATUS, ROLE_TONE, useAuction } from './workspace-context'

function CodeChip({ code }) {
  const { show } = useToast()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      show({ tone: 'ok', title: `Join code ${code} copied.` })
    } catch {
      show({ tone: 'info', title: `Join code: ${code}` })
    }
  }
  return (
    <button type="button" className="ws-code" onClick={copy} aria-label={`Copy join code ${code}`}>
      <span className="label">Code</span><b className="num">{code}</b><Icon name="file" size={14} />
    </button>
  )
}

// Header and tab strip around the workspace pages; the live room renders outside it.
export default function WorkspaceChrome() {
  const { auction, role, isAdmin, base, isFantasy } = useAuction()
  const canRegister = isAdmin && auction.kind === 'local'
  const { pathname } = useLocation()
  const tabs = useRef(null)
  // Keep the current tab in view when the strip scrolls sideways on phones.
  useEffect(() => {
    tabs.current?.querySelector('a.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [pathname])
  const [statusLabel, tone] = AUCTION_STATUS[auction.status] || [auction.status, 'muted']
  const inRoom = auction.status === 'live' || auction.status === 'paused'
  return (
    <div className="workspace" data-auction={auction.id}>
      <header className="ws-head">
        <div className="ws-eyebrow">
          <Pill tone={tone}>{statusLabel}</Pill>
          <Pill tone={ROLE_TONE[role]}>{role}</Pill>
        </div>
        <h1 className="h-display ws-title scrim">{auction.name}</h1>
        <div className="ws-meta">
          <CodeChip code={auction.code} />
          {isAdmin && (
            <Link to={`${base}/setup`} className="ws-cog"><Icon name="cog" size={16} />Auction setup</Link>
          )}
        </div>
      </header>
      <nav className="ws-tabs" aria-label="Auction sections" ref={tabs}>
        <NavLink to={base} end>Hub</NavLink>
        <NavLink to={`${base}/players`}>Players</NavLink>
        <NavLink to={`${base}/teams`}>Teams</NavLink>
        <NavLink to={`${base}/members`}>Members</NavLink>
        {canRegister && <NavLink to={`${base}/registration`}>Registration</NavLink>}
        {inRoom && <NavLink to={`${base}/live`}>Live<i className="ws-dot" aria-hidden="true" /></NavLink>}
        {isFantasy && (
          <>
            <NavLink to={`${base}/xi`}>XI</NavLink>
            <NavLink to={`${base}/points`}>Points</NavLink>
            <NavLink to={`${base}/season`}>Fixtures</NavLink>
          </>
        )}
      </nav>
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </div>
  )
}
