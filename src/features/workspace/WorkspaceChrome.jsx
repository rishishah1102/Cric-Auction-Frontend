import { Suspense } from 'react'
import { Outlet } from 'react-router'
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
  const { auction, role } = useAuction()
  const [statusLabel, tone] = AUCTION_STATUS[auction.status] || [auction.status, 'muted']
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
        </div>
      </header>
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </div>
  )
}
