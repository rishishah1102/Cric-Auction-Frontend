import { useId, useState } from 'react'
import Button from '../../components/ui/Button'
import Money from '../../components/ui/Money'
import { formatCr } from '../../lib/format'
import { useLive, useLiveActions } from './live-context'
import { bidChips, fromCents, toCents } from './money'
import { useLiveOp } from './useLiveOp'
import { useHasOverseas } from '../workspace/workspace-context'

const MSG_MS = 4000

// Purse, squad and how high this owner can go; shown with or without a lot.
function MyMeta({ team, rules }) {
  const os = useHasOverseas()
  if (!team) return null
  return (
    <dl className="ob-meta">
      <div><dt>Purse</dt><dd><Money value={team.purse?.left} /></dd></div>
      <div><dt>Squad</dt><dd className="num">{team.squad?.count ?? 0}/{rules?.squadMax ?? '–'}</dd></div>
      {os && <div><dt>Overseas</dt><dd className="num">{team.squad?.overseas ?? 0}/{rules?.overseasMax ?? '–'}</dd></div>}
      <div><dt>Max bid</dt><dd><Money value={team.maxBid} /></dd></div>
    </dl>
  )
}

function Won({ scene, team }) {
  const d = scene.data || {}
  return (
    <div className="ob-won" role="status">
      <strong className="ob-won-word">Won!</strong>
      <p>
        <b>{d.playerName}</b> joins {team?.name || 'your team'} for <Money value={d.price} />
      </p>
    </div>
  )
}

// Screen 12: an owner bids for their own team by holding the big button.
export default function OwnerBid() {
  const os = useHasOverseas()
  const myTeamId = useLive((s) => s.me?.teamId ?? null)
  const team = useLive((s) => (s.me?.teamId ? s.teams[s.me.teamId] ?? null : null))
  const lot = useLive((s) => s.lot)
  const rules = useLive((s) => s.auction?.rules ?? null)
  const paused = useLive((s) => s.auction?.status === 'paused')
  const open = useLive((s) => s.conn.state === 'open')
  const scene = useLive((s) => s.scene)
  const { bid } = useLiveActions()
  const op = useLiveOp({ hideMs: MSG_MS })
  const [pick, setPick] = useState(null) // chosen amount in cents
  // Outbid: this team held the top bid on this lot and another team just bid higher.
  // An undo (the top falls back to a lower bid) is not an outbid. `n` counts outbids
  // so the shake plays once per outbid. (State adjusted while rendering.)
  const lotKey = lot?.id ?? null
  const topNow = lot?.top ?? null
  const topKey = topNow?.bidId ?? null
  const [lead, setLead] = useState({ lot: null, top: null, amount: 0, mine: false, outbid: false, n: 0 })
  if (lead.lot !== lotKey || lead.top !== topKey) {
    const mine = Boolean(topNow && topNow.teamId === myTeamId)
    const amount = topNow ? toCents(topNow.amount) : 0
    const same = lead.lot === lotKey
    const taken = same && lead.mine && topNow && !mine && amount > lead.amount
    const outbid = !topNow || mine || !same ? false : taken || lead.outbid
    setLead({ lot: lotKey, top: topKey, amount, mine, outbid, n: lead.n + (taken ? 1 : 0) })
  }
  const whyId = useId()

  if (!lot) {
    const won = scene.kind === 'sold' && myTeamId && scene.data?.teamId === myTeamId
    return (
      <section className="ob idle" aria-label="Your bidding">
        <h2 className="lv-h ob-title">Your bid{team ? ` · ${team.name}` : ''}</h2>
        {won ? <Won scene={scene} team={team} /> : <p className="ob-wait">Waiting for the next player.</p>}
        <MyMeta team={team} rules={rules} />
      </section>
    )
  }

  const p = lot.player || {}
  const top = lot.top
  const mineTop = Boolean(top && top.teamId === myTeamId)
  const chips = team ? bidChips({ nextMin: lot.nextMin, increments: rules?.increments, maxBid: team.maxBid }) : []
  const chipCents = chips.map(toCents)
  // A pick that fell below nextMin (or off the list) moves to the first chip.
  const amountC = chipCents.includes(pick) ? pick : chipCents[0] ?? null
  const busy = op.isBusy('bid')
  const full = Boolean(team && rules && (team.squad?.count ?? 0) >= rules.squadMax)
  const overseasFull = Boolean(os && team && rules && p.overseas && (team.squad?.overseas ?? 0) >= rules.overseasMax)

  let reason = null
  if (!team) reason = 'Your team is not in this auction.'
  else if (!open) reason = 'Not connected. Bidding resumes when the room reconnects.'
  else if (paused) reason = 'Bidding is paused.'
  else if (full) reason = 'Your squad is full.'
  else if (overseasFull) reason = 'Your overseas slots are full.'
  else if (amountC === null) reason = `Out of purse for this lot (max ${formatCr(team.maxBid)}).`
  const disabled = reason !== null || mineTop

  // Runs 300 ms after the hold started, with the lot and amount on screen then.
  // The store is checked at that moment: the bid goes out only for the same lot
  // and only if the amount is still valid. Sent once; never resent.
  const lotId = lot.id
  const press = () => {
    if (amountC === null) return
    const s = op.getState()
    if (s.lot?.id !== lotId) return op.say('bid', { title: 'That lot just closed.' })
    if (toCents(s.lot.nextMin) > amountC) {
      return op.say('bid', { title: 'A new bid just came in.', body: `Minimum is now ${formatCr(s.lot.nextMin)}. Hold again.` })
    }
    if (s.lot.top?.teamId === myTeamId) return op.say('bid', { title: "You're already top bidder." })
    op.run('bid', 'bid', () => bid(fromCents(amountC)))
  }

  const msg = op.msg
  // One status line, most important first.
  let stat
  let tone = ''
  if (msg) { stat = <><strong>{msg.title}</strong>{msg.body ? ` ${msg.body}` : ''}</>; tone = msg.tone }
  else if (busy) stat = 'Placing your bid…'
  else if (reason) { stat = reason; tone = 'warn' }
  else if (lead.outbid) { stat = 'Outbid · raise to win it back'; tone = 'out' }
  else if (mineTop) { stat = "You're leading"; tone = 'you' }
  else stat = top ? 'Bid to take the lead' : 'Waiting for the first bid'
  return (
    <section className={`ob${mineTop ? ' mine' : ''}`} aria-label="Your bidding">
      <h2 className="lv-h ob-title">Your bid{team ? ` · ${team.name}` : ''}</h2>
      <p id={whyId} className={`ob-stat${tone ? ` ${tone}` : ''}`} role="status"><span key={tone === 'out' ? `out${lead.n}` : 'stat'} className="ob-stat-in">{stat}</span></p>
      <MyMeta team={team} rules={rules} />
      {chips.length > 0 && !disabled && (
        <div className="ob-chips" role="radiogroup" aria-label="Bid amount">
          {chipCents.slice(0, 4).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={c === amountC} className={`ob-chip num${c === amountC ? ' on' : ''}`} onClick={() => setPick(c)}>
              {formatCr(fromCents(c))}
            </button>
          ))}
        </div>
      )}
      <Button
        hold
        block
        size="lg"
        className={`ob-raise${mineTop ? ' rest' : ''}`}
        disabled={disabled}
        loading={busy}
        onClick={press}
        aria-describedby={whyId}
      >
        {mineTop ? 'You hold the bid' : amountC !== null ? <>Raise to <Money value={fromCents(amountC)} /></> : 'Cannot bid'}
      </Button>
      {!disabled && <p className="ob-hold">Hold to bid</p>}
    </section>
  )
}
