import { Link } from 'react-router'
import Ball from '../../components/atmosphere/Ball'
import Money from '../../components/ui/Money'
import Crest from '../teams/Crest'
import { useAuction } from '../workspace/workspace-context'
import { useLive } from './live-context'
import { AdminSlot } from './slots'

// draft | ready: the room is open to admins only; everyone else is redirected by the /live guard.
export default function PreLive() {
  const teams = useLive((s) => s.teams)
  const order = useLive((s) => s.teamOrder)
  const canAdmin = useLive((s) => Boolean(s.me?.canAdmin))
  const players = useLive((s) => s.auction?.counts?.players ?? 0)
  const { base } = useAuction()
  const teamCount = order.length
  const pool = `${players} ${players === 1 ? 'player is' : 'players are'} in the pool.`
  // Any admin starts the auction: there is no separate auctioneer role.
  const needs = []
  if (teamCount < 2) needs.push(`at least 2 teams (has ${teamCount})`)
  if (players < 1) needs.push('at least 1 player')
  return (
    <div className="lv-pre">
      <div className="lv-pre-head">
        <Ball size={64} spin />
        {canAdmin ? (
          <>
            <h2 className="h-display">{needs.length ? 'Almost ready' : 'Ready when you are'}</h2>
            <p className="dim">
              {needs.length
                ? `Before going live, add ${needs.join(' and ')}.`
                : `Press Go live to open the auction for everyone. ${pool}`}
            </p>
          </>
        ) : (
          <>
            <h2 className="h-display">Waiting for an admin to start</h2>
            <p className="dim">The auction has not gone live yet. {pool}</p>
          </>
        )}
      </div>
      {canAdmin && needs.length > 0 && (
        <p className="dim">
          <Link to={`${base}/teams`} className="check-link">Teams</Link>{' · '}
          <Link to={`${base}/players`} className="check-link">Players</Link>
        </p>
      )}
      {canAdmin && !needs.length && <div className="lv-pre-admin"><AdminSlot /></div>}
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
