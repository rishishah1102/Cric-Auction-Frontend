import { useId, useState } from 'react'
import Button from '../../components/ui/Button'
import Jersey from '../../components/ui/Jersey'
import Money from '../../components/ui/Money'
import Segmented from '../../components/ui/Segmented'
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
        <span className="ellipsis">{d.playerName}</span> joins {team?.name || 'your team'} for <Money value={d.price} />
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
  const leaderName = useLive((s) => (s.lot?.top ? s.teams[s.lot.top.teamId]?.name ?? 'A team' : null))
  const { bid } = useLiveActions()
  const op = useLiveOp({ hideMs: MSG_MS })
  const [pick, setPick] = useState(null) // chosen amount in cents
  const whyId = useId()

  if (!lot) {
    const won = scene.kind === 'sold' && myTeamId && scene.data?.teamId === myTeamId
    return (
      <section className="ob idle" aria-label="Your bidding">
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
  else if (mineTop) reason = "You're top bidder."
  else if (full) reason = 'Your squad is full.'
  else if (overseasFull) reason = 'Your overseas slots are full.'
  else if (amountC === null) reason = `Out of purse for this lot (max ${formatCr(team.maxBid)}).`
  const disabled = reason !== null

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
  return (
    <section className={`ob${mineTop ? ' mine' : ''}`} aria-label="Your bidding">
      <div className="ob-head">
        <div className="ob-ring" aria-live="off">
          <small>{top ? 'Current bid' : 'Base price'}</small>
          <b className="ob-amt"><Money value={top ? top.amount : p.basePrice} /></b>
          <span className={`ob-lead${mineTop ? ' you' : ''}`}>
            {mineTop ? 'You lead' : top ? <span className="ellipsis">{leaderName} lead</span> : 'No bids yet'}
          </span>
        </div>
        <div className="ob-side">
          <div className="ob-pl">
            <Jersey number={p.number} size={30} color="var(--ck)" />
            <div className="ob-pl-text">
              <strong className="ellipsis" title={p.name}>{p.name}</strong>
              <small>Lot {lot.lotNo} · base <Money value={p.basePrice} /></small>
            </div>
          </div>
          <MyMeta team={team} rules={rules} />
        </div>
      </div>
      {chips.length > 1 && !disabled && (
        <Segmented
          label="Bid amount"
          value={amountC}
          onChange={setPick}
          options={chipCents.map((c) => ({ value: c, label: formatCr(fromCents(c)) }))}
        />
      )}
      <Button
        hold
        block
        size="lg"
        className="ob-raise"
        disabled={disabled}
        loading={busy}
        onClick={press}
        aria-describedby={whyId}
      >
        {amountC !== null ? <>Raise to <Money value={fromCents(amountC)} /></> : 'Cannot bid'}
      </Button>
      <p id={whyId} className={`ob-why${msg ? ` ${msg.tone}` : ''}`} role="status">
        {msg ? (
          <><strong>{msg.title}</strong>{msg.body ? ` ${msg.body}` : ''}</>
        ) : busy ? 'Placing your bid…' : reason || 'Hold to bid'}
      </p>
    </section>
  )
}
