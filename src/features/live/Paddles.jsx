import { useState } from 'react'
import Money from '../../components/ui/Money'
import Crest from '../teams/Crest'
import { useLive } from './live-context'
import TeamSquadSheet from './TeamSquadSheet'

// One paddle per team: crest, short code, purse left, squad, and how high it can bid.
// Tapping a paddle opens the team's squad.
export default function Paddles() {
  const teams = useLive((s) => s.teams)
  const order = useLive((s) => s.teamOrder)
  const leader = useLive((s) => s.lot?.top?.teamId ?? null)
  const nextMin = useLive((s) => s.lot?.nextMin ?? null)
  const squadMax = useLive((s) => s.auction?.rules?.squadMax ?? 0)
  const myTeam = useLive((s) => s.me?.teamId ?? null)
  const [open, setOpen] = useState(null)

  if (order.length === 0) return <p className="lv-empty">No teams yet.</p>
  return (
    <>
    <ul className="lv-paddles" aria-label="Teams">
      {order.map((id) => {
        const t = teams[id]
        if (!t) return null
        const full = squadMax > 0 && t.squad.count >= squadMax
        const out = nextMin !== null && t.maxBid < nextMin
        return (
          <li key={id}>
            <button type="button" className={`pd${leader === id ? ' lead' : ''}${full || out ? ' dim' : ''}${myTeam === id ? ' mine' : ''}`}
              onClick={() => setOpen(id)} aria-haspopup="dialog" aria-label={`${t.name}: see bought players`}>
            <Crest team={t} size={34} />
            <strong className="ellipsis" title={t.name}>{t.name}</strong>
            <small className="num">{squadMax ? `${t.squad.count}/${squadMax}` : t.squad.count} · <Money value={t.purse.left} /> left</small>
            <small className="pd-max num">{full ? 'Squad full' : t.maxBid > 0 ? <>can bid <Money value={t.maxBid} /></> : 'cannot bid'}</small>
            </button>
          </li>
        )
      })}
    </ul>
    {open && <TeamSquadSheet teamId={open} onClose={() => setOpen(null)} />}
    </>
  )
}
