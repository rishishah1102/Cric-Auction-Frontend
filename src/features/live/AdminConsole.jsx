import { lazy, Suspense, useRef, useState } from 'react'
import Button from '../../components/ui/Button'
import Money from '../../components/ui/Money'
import { formatCr } from '../../lib/format'
import { useAuction } from '../workspace/workspace-context'
import ConfirmSheet from './ConfirmSheet'
import { useLive, useLiveActions } from './live-context'
// Admin-only and rarely opened: loaded on first use (it brings the query hooks).
const PickPlayerSheet = lazy(() => import('./PickPlayerSheet'))
import { useLiveOp } from './useLiveOp'

const NEW_BID = 'A new bid just came in.'
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Admin controls by auction state. Buttons are hints: the server decides, and
// every rejection shows its message here. Each op is sent once (never resent);
// each control is busy from press to ack and ignores presses meanwhile.
export default function AdminConsole() {
  const { auction } = useAuction()
  const status = useLive((s) => s.auction?.status ?? null)
  const lot = useLive((s) => s.lot)
  const lastClosed = useLive((s) => s.lastClosed)
  const teams = useLive((s) => s.teams)
  const open = useLive((s) => s.conn.state === 'open')
  const { admin } = useLiveActions()
  const root = useRef(null)
  const [confirm, setConfirm] = useState(null) // {kind, lc?}
  const [picking, setPicking] = useState(false)

  const op = useLiveOp({
    onError: (m) => {
      const el = root.current
      // Phone: the console may be folded away; surface the answer anyway.
      // (Via the ToastProvider window event: importing useToast here would pull the router chunk into the room.)
      if (el && el.offsetParent === null) {
        window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: m.tone, message: m.body ? `${m.title} ${m.body}` : m.title } }))
      }
      if (m.key === 'sold' && m.title === NEW_BID && el && !reducedMotion()) {
        el.querySelector('[data-op="sold"]')?.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
          { duration: 450, easing: 'ease-out' },
        )
      }
    },
  })

  if (!status || status === 'completed') return null

  const send = (key, name, args, ctx) => op.run(key, name, () => admin(name, args), ctx)
  const top = lot?.top ?? null
  const topTeam = top ? teams[top.teamId] : null
  const pre = status === 'draft' || status === 'ready'
  const live = status === 'live'
  const paused = status === 'paused'
  const lastSale = lastClosed?.status === 'sold' ? lastClosed : null

  // Sold: the lot and top bid on screen when pressed. Never re-read later.
  const sell = () => {
    if (!lot || !top) return
    send('sold', 'sold', { lotId: lot.id, bidId: top.bidId }, { bidId: top.bidId })
  }
  // Undo removes the lot's latest bid, whichever it is: only send it while the
  // latest bid is still the one on screen.
  const undoBid = () => {
    const s = op.getState()
    if (!lot || s.lot?.id !== lot.id || s.lot.top?.bidId !== top?.bidId) {
      return op.say('undo', { title: 'The bids just changed.', body: 'Check the board, then press Undo bid again.' })
    }
    // bidId: the top bid on screen. Today's backend decodes and ignores it on undo;
    // a follow-up makes undo CONFLICT when it is no longer the latest bid.
    send('undo', 'undo', { lotId: lot.id, bidId: top?.bidId })
  }
  // skip carries no lot id: only send it for the lot on screen.
  const skip = () => {
    const s = op.getState()
    if (!lot || s.lot?.id !== lot.id) return op.say('skip', { title: 'That lot just closed.' })
    send('skip', 'skip')
  }
  const unsold = () => lot && send('unsold', 'unsold', { lotId: lot.id })

  const onConfirm = () => {
    const c = confirm
    setConfirm(null)
    if (!c) return
    if (c.kind === 'end') send('end', 'end')
    else if (c.kind === 'unsoldRound') send('unsoldRound', 'unsoldRound')
    else if (c.kind === 'undoSale') send('undoSale', 'undoSale', { lotId: c.lc.lotId })
  }
  const onPick = (p) => {
    setPicking(false)
    send('pick', 'next', { playerId: p.id })
  }

  // A plain function, not a component: the buttons keep identity (and focus) across bids.
  const btn = (k, children, onPress, variant = 'ghost', wide = false) => (
    <Button
      key={k}
      data-op={k}
      variant={variant}
      className={`ac-btn${wide ? ' wide' : ''}`}
      loading={op.isBusy(k)}
      disabled={!open}
      onClick={onPress}
    >
      {children}
    </Button>
  )

  const controls = []
  if (pre) {
    controls.push(btn('goLive', 'Go live', () => send('goLive', 'goLive'), 'volt', true))
  } else {
    if (paused) controls.push(btn('resume', 'Resume', () => send('resume', 'resume'), 'volt', true))
    if (lot) {
      if (top) {
        controls.push(
          btn('sold', <>Sold · <Money value={top.amount} /><span className="ac-more"> to {topTeam?.shortCode || 'top bidder'}</span></>, sell, 'volt', true),
        )
        controls.push(btn('undo', <>Undo bid<span className="ac-more"> · {topTeam?.shortCode || '?'} {formatCr(top.amount)}</span></>, undoBid, 'ghost', true))
      } else {
        controls.push(btn('unsold', 'Unsold', unsold))
        if (live) controls.push(btn('skip', 'Skip', skip))
      }
    } else {
      if (live) {
        controls.push(btn('next', 'Next player', () => send('next', 'next'), 'volt', true))
        controls.push(btn('random', 'Random', () => send('random', 'random')))
        controls.push(btn('pick', 'Pick player…', () => setPicking(true)))
      }
      if (lastSale) {
        controls.push(btn('undoSale', 'Undo last sale', () => setConfirm({ kind: 'undoSale', lc: lastSale })))
      }
      if (live) controls.push(btn('unsoldRound', 'Unsold round', () => setConfirm({ kind: 'unsoldRound' })))
    }
    if (live) controls.push(btn('pause', 'Pause', () => send('pause', 'pause')))
    if (live && !lot) controls.push(btn('end', 'End auction', () => setConfirm({ kind: 'end' }), 'danger'))
  }

  const msg = op.msg
  const lcTeam = confirm?.lc?.teamId ? teams[confirm.lc.teamId] : null
  return (
    <section className="ac" ref={root} aria-label="Auction controls">
      <h2 className="lv-h">Admin controls</h2>
      <div className="ac-grid">{controls}</div>
      <div className={`ac-msg${msg ? ` ${msg.tone}` : ''}`} role="status">
        {msg ? (
          <>
            <p><strong>{msg.title}</strong>{msg.body ? ` ${msg.body}` : ''}</p>
            <button type="button" className="btn ghost icon ac-x" aria-label="Dismiss message" onClick={op.clear}>&#215;</button>
          </>
        ) : !open ? <p className="dim">Not connected. Controls return when the room reconnects.</p> : null}
      </div>

      <ConfirmSheet
        open={confirm?.kind === 'end'}
        title="End the auction?"
        confirmLabel="End auction"
        danger
        onConfirm={onConfirm}
        onClose={() => setConfirm(null)}
      >
        <p>The auction closes for everyone and no more lots can open. This can't be undone here.</p>
      </ConfirmSheet>
      <ConfirmSheet
        open={confirm?.kind === 'unsoldRound'}
        title="Start the unsold round?"
        confirmLabel="Start unsold round"
        onConfirm={onConfirm}
        onClose={() => setConfirm(null)}
      >
        <p>Every unsold player goes back into the queue for another pass.</p>
      </ConfirmSheet>
      <ConfirmSheet
        open={confirm?.kind === 'undoSale'}
        title="Undo the last sale?"
        confirmLabel="Undo sale"
        danger
        onConfirm={onConfirm}
        onClose={() => setConfirm(null)}
      >
        {confirm?.lc && (
          <p>
            <strong>{confirm.lc.playerName}</strong> to {lcTeam?.name || 'the team'} for <Money value={confirm.lc.price} />.
            The lot opens again with its bids, and the team gets the money and the squad slot back.
          </p>
        )}
      </ConfirmSheet>
      {picking && (
        <Suspense fallback={null}>
          <PickPlayerSheet open auctionId={auction.id} onClose={() => setPicking(false)} onPick={onPick} />
        </Suspense>
      )}
    </section>
  )
}
