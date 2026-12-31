import { useState } from 'react'
import Icon from '../../components/ui/Icon'
import { imgUrl } from '../../lib/cloudinary'
import { teamVars } from '../../lib/color'
import { formatCr } from '../../lib/format'
import Crest from '../teams/Crest'
import { useLive } from './live-context'
import TeamSquadSheet from './TeamSquadSheet'

// Every team once: crest + code, full name, how high it can go. The leader lifts
// with a LEADING tag; the owner's own team wears YOUR TEAM.
// With `ab` (auctioneer mode, from useAuctioneerBid) a tap bids for the team at the
// chosen amount and a small corner button opens the squad; without it a tap opens the squad.
// variant: 'strip' (laptop row), 'dock' (phone bid chips: code + amount), 'list' (phone Teams tab).
export default function TeamStrip({ variant = 'strip', ab = null }) {
  const teams = useLive((s) => s.teams)
  const order = useLive((s) => s.teamOrder)
  const leader = useLive((s) => s.lot?.top?.teamId ?? null)
  const nextMin = useLive((s) => s.lot?.nextMin ?? null)
  const squadMax = useLive((s) => s.auction?.rules?.squadMax ?? 0)
  const myTeam = useLive((s) => (s.me?.role === 'owner' ? s.me?.teamId ?? null : null))
  const [open, setOpen] = useState(null)

  if (order.length === 0) return <p className="lv-empty">No teams yet.</p>
  const dock = variant === 'dock'
  return (
    <>
      <ul className={`ts ts-${variant}`} aria-label={ab ? 'Bid for a team' : 'Teams'} style={{ '--n': order.length }}>
        {order.map((id) => {
          const t = teams[id]
          if (!t) return null
          let why
          let onClick
          let label
          if (ab) {
            why = ab.blockedWhy(t)
            onClick = () => ab.press(id)
            label = `Bid ${formatCr(ab.amount)} for ${t.name}${why ? ` (${why})` : ''}`
          } else {
            const full = squadMax > 0 && (t.squad?.count ?? 0) >= squadMax
            why = full ? 'squad full' : !(t.maxBid > 0) || (nextMin !== null && t.maxBid < nextMin) ? 'cannot bid' : null
            onClick = () => setOpen(id)
            label = `${t.name}: see bought players`
          }
          const amt = why || (dock ? formatCr(t.maxBid) : `max ${formatCr(t.maxBid)}`)
          const cls = `ts-tile${leader === id ? ' lead' : ''}${myTeam === id ? ' mine' : ''}${why && leader !== id ? ' dim' : ''}`
          return (
            <li key={id} className="ts-li" style={teamVars(t.color)}>
              <button
                type="button"
                className={cls}
                onClick={onClick}
                disabled={ab ? ab.off || why !== null : undefined}
                aria-busy={ab?.busy || undefined}
                aria-haspopup={ab ? undefined : 'dialog'}
                aria-label={label}
              >
                {dock ? (
                  <b className="ts-code">{t.shortCode}</b>
                ) : (
                  <>
                    {t.logoUrl && <img className="ts-logo" src={imgUrl(t.logoUrl, 160)} alt="" loading="lazy" decoding="async" />}
                    <span className="ts-head"><Crest team={t} size={24} />{t.shortCode}</span>
                    <b className="ts-name">{t.name}</b>
                  </>
                )}
                <small className="ts-amt num">{amt}</small>
              </button>
              {ab && !dock && (
                <button type="button" className="ts-sq" aria-label={`${t.name}: see bought players`} aria-haspopup="dialog" onClick={() => setOpen(id)}>
                  <Icon name="users" size={13} />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {open && <TeamSquadSheet teamId={open} onClose={() => setOpen(null)} />}
    </>
  )
}
