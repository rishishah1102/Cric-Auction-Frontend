import Ball from '../../components/atmosphere/Ball'
import Money from '../../components/ui/Money'
import Crest from '../teams/Crest'
import { useLive } from './live-context'
import { AdminSlot } from './slots'

// draft | ready: the room is open to admins only; everyone else is redirected by the /live guard.
export default function PreLive() {
  const teams = useLive((s) => s.teams)
  const order = useLive((s) => s.teamOrder)
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))
  const players = useLive((s) => s.auction?.counts?.players ?? 0)
  return (
    <div className="lv-pre">
      <div className="lv-pre-head">
        <Ball size={64} spin />
        <h2 className="h-display">Waiting for the auctioneer</h2>
        <p className="dim">The auction has not gone live yet. {players} {players === 1 ? 'player is' : 'players are'} in the pool.</p>
      </div>
      {canAdmin && <div className="lv-pre-admin"><AdminSlot /></div>}
      <section aria-label="Teams">
        <h3 className="lv-h">Teams and purses</h3>
        {order.length === 0 ? (
          <p className="lv-empty">No teams yet.</p>
        ) : (
          <ul className="lv-pre-teams">
            {order.map((id) => {
              const t = teams[id]
              if (!t) return null
              return (
                <li key={id} className="pd">
                  <Crest team={t} size={34} />
                  <strong className="ellipsis" title={t.name}>{t.name}</strong>
                  <small className="num">{t.shortCode} · purse <Money value={t.purse.left} /></small>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
