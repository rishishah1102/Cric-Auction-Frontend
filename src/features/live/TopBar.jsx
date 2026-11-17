import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import Pill from '../../components/ui/Pill'
import { useAuction } from '../workspace/workspace-context'
import { useLive } from './live-context'

function StatusPill() {
  const status = useLive((s) => s.auction?.status)
  const round = useLive((s) => s.auction?.round)
  if (status === 'paused') return <Pill tone="warn">Paused</Pill>
  if (status === 'live') return round === 'unsold' ? <Pill tone="warn">Unsold round</Pill> : <Pill tone="live">Live</Pill>
  if (status === 'completed') return <Pill tone="ok">Finished</Pill>
  return <Pill>Not started</Pill>
}

// Counts and watchers change on their own; the name and back link never re-render with them.
function Counts() {
  const lotNo = useLive((s) => s.lot?.lotNo ?? null)
  const sold = useLive((s) => s.auction?.counts?.sold ?? 0)
  const unsold = useLive((s) => s.auction?.counts?.unsold ?? 0)
  const players = useLive((s) => s.auction?.counts?.players ?? 0)
  const watching = useLive((s) => (s.presence ? s.presence.admins + s.presence.owners + s.presence.viewers : 0))
  const left = Math.max(0, players - sold - unsold)
  return (
    <p className="lv-counts num">
      {lotNo !== null && <span className="lv-lotno">Lot {lotNo}</span>}
      <span><b>{sold}</b> sold</span>
      <span><b>{unsold}</b> unsold</span>
      <span><b>{left}</b> left</span>
      <span className="lv-watch" aria-label={`${watching} watching`}><Icon name="users" size={14} /> <b>{watching}</b></span>
    </p>
  )
}

export default function TopBar({ children }) {
  const { base } = useAuction()
  const name = useLive((s) => s.auction?.name || '')
  return (
    <header className="lv-top">
      <Link to={base} className="btn icon lv-back" aria-label="Back to hub"><Icon name="back" size={22} /></Link>
      <div className="lv-title">
        <div className="lv-name">
          <h1 className="ellipsis" title={name}>{name}</h1>
          <StatusPill />
        </div>
        <Counts />
      </div>
      {children}
    </header>
  )
}
