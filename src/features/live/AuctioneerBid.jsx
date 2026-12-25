import { useState } from 'react'
import Money from '../../components/ui/Money'
import Stepper from '../../components/ui/Stepper'
import { formatCr } from '../../lib/format'
import Crest from '../teams/Crest'
import { teamVars } from '../../lib/color'
import { useLive, useLiveActions } from './live-context'
import { fromCents, stepFor, toCents } from './money'
import { useLiveOp } from './useLiveOp'
import { useHasOverseas } from '../workspace/workspace-context'

// The ladder of valid amounts from nextMin upwards (cents), k steps up.
function climb(increments, fromC, k) {
  let c = fromC
  for (let i = 0; i < k; i++) c += stepFor(increments, c)
  return c
}

// Auctioneer mode: an admin bids for a team in the room by tapping it.
export default function AuctioneerBid() {
  const os = useHasOverseas()
  const lot = useLive((s) => s.lot)
  const teams = useLive((s) => s.teams)
  const order = useLive((s) => s.teamOrder)
  const rules = useLive((s) => s.auction?.rules ?? null)
  const paused = useLive((s) => s.auction?.status === 'paused')
  const open = useLive((s) => s.conn.state === 'open')
  const { bid } = useLiveActions()
  const op = useLiveOp({ hideMs: 4000 })
  // Steps above nextMin; it resets to nextMin whenever nextMin moves (a new bid or an undo).
  const [steps, setSteps] = useState({ base: null, k: 0 })

  if (!lot || !rules) return null

  const incs = rules.increments
  const nextC = toCents(lot.nextMin)
  const p = lot.player || {}
  const top = lot.top
  const busy = op.isBusy('bid')

  // Why a team can't take any bid on this lot (amount aside).
  const structural = (t) => {
    if (top && top.teamId === t.id) return 'top bid'
    if ((t.squad?.count ?? 0) >= rules.squadMax) return 'squad full'
    if (os && p.overseas && (t.squad?.overseas ?? 0) >= rules.overseasMax) return 'overseas full'
    return null
  }
  // Highest ladder amount any team can still pay: the stepper stops there.
  const bestC = Math.max(0, ...order.map((id) => teams[id]).filter((t) => t && !structural(t)).map((t) => toCents(t.maxBid)))
  let maxC = nextC
  let maxK = 0
  for (let n = climb(incs, maxC, 1); n > maxC && n <= bestC; n = climb(incs, maxC, 1)) {
    maxC = n
    maxK++
  }
  const k = steps.base === nextC ? Math.min(steps.k, maxK) : 0
  const amountC = climb(incs, nextC, k)
  const blockedWhy = (t) => structural(t) || (toCents(t.maxBid) < amountC ? 'over max' : null)

  const onStep = (v) => {
    const up = toCents(v) > amountC
    setSteps({ base: nextC, k: up ? Math.min(maxK, k + 1) : Math.max(0, k - 1) })
  }

  // Sent once, for the lot and amount on screen. The store is checked at press
  // time so a bid never lands on a different lot or below the new minimum.
  const lotId = lot.id
  const press = (teamId) => {
    const s = op.getState()
    if (s.lot?.id !== lotId) return op.say('bid', { title: 'That lot just closed.' })
    if (toCents(s.lot.nextMin) > amountC) {
      return op.say('bid', { title: 'A new bid just came in.', body: `Minimum is now ${formatCr(s.lot.nextMin)}.` })
    }
    if (s.lot.top?.teamId === teamId) return op.say('bid', { title: `${s.teams[teamId]?.name || 'That team'} already has the top bid.` })
    op.run('bid', 'bid', () => bid(fromCents(amountC), teamId))
  }

  const off = !open || paused || busy
  const msg = op.msg
  return (
    <section className="ab" aria-label="Record a bid">
      <div className="ab-head">
        <span className="lv-h ab-title">Bid for a team</span>
        <Stepper label="Bid amount" value={fromCents(amountC)} onChange={onStep} min={lot.nextMin} max={fromCents(maxC)} step={fromCents(stepFor(incs, amountC))} />
      </div>
      <ul className="ab-teams">
        {order.map((id) => {
          const t = teams[id]
          if (!t) return null
          const why = blockedWhy(t)
          return (
            <li key={id}>
              <button
                type="button"
                className={`ab-team${top?.teamId === id ? ' lead' : ''}`}
                style={teamVars(t.color)}
                disabled={off || why !== null}
                aria-busy={busy || undefined}
                aria-label={`Bid ${formatCr(fromCents(amountC))} for ${t.name}${why ? ` (${why})` : ''}`}
                onClick={() => press(id)}
              >
                <Crest team={t} size={30} />
                <span className="ab-code">{t.shortCode}</span>
                <small className="num">{why || <>max <Money value={t.maxBid} /></>}</small>
              </button>
            </li>
          )
        })}
      </ul>
      <p className={`ob-why${msg ? ` ${msg.tone}` : !busy && open && !paused ? ' hint' : ''}`} role="status">
        {msg ? <><strong>{msg.title}</strong>{msg.body ? ` ${msg.body}` : ''}</>
          : busy ? 'Placing the bid…' : !open ? 'Not connected.' : paused ? 'Bidding is paused.' : 'Tap a team to bid for it.'}
      </p>
    </section>
  )
}
