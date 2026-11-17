import { Link, Navigate } from 'react-router'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import { useAuction } from '../workspace/workspace-context'
import { useLive, useLiveActions, useLiveAllowed, useLiveReady } from './live-context'

const CONN_TEXT = {
  idle: 'Loading the room…',
  connecting: 'Connecting…',
  open: 'Connected',
  reconnecting: 'Reconnecting…',
  stopped: 'Disconnected',
}
const REASON_TEXT = {
  restarting: 'Server restarting…',
  full: 'The room is full right now.',
  offline: "You're offline.",
  'role-changed': 'Your role changed.',
  protocol: 'The connection kept failing.',
  auth: 'Your session ended.',
}

// Temporary debug view of the live store; Task 3 replaces it with the board.
export default function LiveRoom() {
  const { base } = useAuction()
  const allowed = useLiveAllowed()
  const ready = useLiveReady()
  const conn = useLive((s) => s.conn)
  const auction = useLive((s) => s.auction)
  const lot = useLive((s) => s.lot)
  const me = useLive((s) => s.me)
  const epoch = useLive((s) => s.epoch)
  const seq = useLive((s) => s.seq)
  const teamCount = useLive((s) => s.teamOrder.length)
  const { retry } = useLiveActions()

  if (!allowed) return <Navigate to={base} replace />
  if (conn.state === 'stopped' && conn.code === 4404) {
    return <ErrorState error={{ code: 'NOT_FOUND' }}><Link to="/home" className="btn ghost">Back home</Link></ErrorState>
  }
  const status = REASON_TEXT[conn.reason] || CONN_TEXT[conn.state]
  return (
    <section className="live-debug" data-conn={conn.state} style={{ padding: 16, overflow: 'auto', height: '100%' }}>
      <p role="status">
        {status}
        {conn.state === 'reconnecting' && conn.attempt > 0 && ` (attempt ${conn.attempt})`}
      </p>
      {conn.state === 'stopped' && retry && <button type="button" className="btn" onClick={retry}>Retry</button>}
      {!ready ? (
        <EmptyState title="Live room" />
      ) : (
        <dl className="num">
          <dt>Auction</dt><dd>{auction.name} · {auction.status} · round {auction.round}</dd>
          <dt>Me</dt><dd>{me ? `${me.role}${me.canAdmin ? ' · admin' : ''}${me.canBid ? ' · can bid' : ''}` : '—'}</dd>
          <dt>Lot</dt><dd>{lot ? `#${lot.lotNo} ${lot.player?.name} · top ${lot.top?.amount ?? '—'} · next ${lot.nextMin} · ${lot.bids.length} bids` : 'none'}</dd>
          <dt>Teams</dt><dd>{teamCount}</dd>
          <dt>Epoch / seq</dt><dd>{epoch ?? 'seed'} / {seq ?? '—'}</dd>
        </dl>
      )}
      <Link to={base} className="btn ghost">Back to hub</Link>
    </section>
  )
}
