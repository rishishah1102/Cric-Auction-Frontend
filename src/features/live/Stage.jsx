import { memo, useState } from 'react'
import Ball from '../../components/atmosphere/Ball'
import Icon from '../../components/ui/Icon'
import Money from '../../components/ui/Money'
import Pill from '../../components/ui/Pill'
import Jersey from '../../components/ui/Jersey'
import { imgUrl, rotStyle } from '../../lib/cloudinary'
import { ROLES, labelOf } from '../profile/options'
import Crest from '../teams/Crest'
import { useLive } from './live-context'
import { useHasOverseas } from '../workspace/workspace-context'
import { teamVars } from '../../lib/color'

const PHOTO = 112

// Static for the whole lot: it takes the player object, which a bid never replaces.
const PlayerCard = memo(function PlayerCard({ player: p }) {
  const os = useHasOverseas()
  const [broken, setBroken] = useState(false)
  const role = labelOf(ROLES, p.role) || p.role
  const styles = [p.battingStyle && `Bats ${p.battingStyle}`, p.bowlingStyle && p.bowlingStyle !== 'none' && `Bowls ${p.bowlingStyle}`].filter(Boolean)
  const st = p.stats || {}
  // Local players usually have no stats; four zero boxes only push the price down.
  const hasStats = Boolean(st.matches || st.runs || st.strikeRate || st.wickets)
  return (
    <article className="pc">
      <div className="pc-id">
        {p.photoUrl && !broken ? (
          <img className="pc-photo" src={imgUrl(p.photoUrl, PHOTO * 2)} style={rotStyle(p.photoUrl)} width={PHOTO} height={PHOTO} alt="" decoding="async" onError={() => setBroken(true)} />
        ) : (
          <Jersey number={p.number} size={PHOTO * 0.8} color="var(--ck)" />
        )}
        {p.number !== undefined && p.number !== null && <span className="pc-no num">#{p.number}</span>}
      </div>
      <h2 className="pc-name h-display" title={p.name}>{p.name}</h2>
      <p className="pc-meta">
        <span>{role}</span>
        {p.country && <span>{p.country}</span>}
        {os && p.overseas && <Pill tone="warn"><Icon name="plane" size={13} /> Overseas</Pill>}
      </p>
      {(styles.length > 0 || p.set || p.realTeam) && (
        <p className="pc-meta dim">
          {styles.map((s) => <span key={s}>{s}</span>)}
          {p.set && <span>{p.set}</span>}
          {p.realTeam && <span className="ellipsis">{p.realTeam}</span>}
        </p>
      )}
      {hasStats && <dl className="pc-stats">
        <div><dt>Matches</dt><dd className="num">{st.matches ?? 0}</dd></div>
        <div><dt>Runs</dt><dd className="num">{st.runs ?? 0}</dd></div>
        <div><dt>SR</dt><dd className="num">{Number(st.strikeRate || 0).toFixed(1)}</dd></div>
        <div><dt>Wkts</dt><dd className="num">{st.wickets ?? 0}</dd></div>
      </dl>}
    </article>
  )
})

function Leader() {
  const team = useLive((s) => (s.lot?.top ? s.teams[s.lot.top.teamId] ?? null : null))
  const has = useLive((s) => Boolean(s.lot?.top))
  const nextMin = useLive((s) => s.lot?.nextMin ?? null)
  return (
    <div className="lv-leader" aria-live="polite">
      {has ? (
        <p className="lv-lead" style={teamVars(team?.color)}>
          {team && <Crest team={team} size={26} />}
          <span className="ellipsis">{team?.name || 'A team'} lead</span>
        </p>
      ) : (
        <p className="lv-lead open">Opening bid · base price</p>
      )}
      {nextMin !== null && <p className="lv-next num">Next bid <Money value={nextMin} /></p>}
    </div>
  )
}

function Price() {
  const amount = useLive((s) => s.lot?.top?.amount ?? s.lot?.player?.basePrice ?? null)
  const paused = useLive((s) => s.auction?.status === 'paused')
  return (
    <div className="lv-price" data-paused={paused || undefined}>
      <div className="led-board">
        <span key={amount} className="led-amt"><Money value={amount} /></span>
      </div>
      {paused && <div className="lv-scrim"><span>Bidding paused</span></div>}
    </div>
  )
}

function NextUp() {
  const last = useLive((s) => s.lastClosed)
  const paused = useLive((s) => s.auction?.status === 'paused')
  const team = useLive((s) => (s.lastClosed?.teamId ? s.teams[s.lastClosed.teamId] ?? null : null))
  return (
    <div className="stage idle">
      <Ball size={72} spin />
      <h2 className="h-display">{paused ? 'Bidding paused' : 'Next player coming up'}</h2>
      <p className="dim">{paused ? 'An admin will resume shortly.' : 'An admin is choosing the next player.'}</p>
      {last && (
        <p className="lv-last">
          <span className="label">Last lot</span>
          <strong className="ellipsis">{last.playerName}</strong>
          {last.status === 'sold' ? <span>sold to <b>{team?.name || 'a team'}</b> for <Money value={last.price} /></span> : <span>went unsold</span>}
        </p>
      )}
    </div>
  )
}

export default function Stage() {
  const hasLot = useLive((s) => s.lot !== null)
  const player = useLive((s) => s.lot?.player ?? null)
  if (!hasLot || !player) return <NextUp />
  return (
    <div className="stage">
      <div className="pc-wrap">
        <PlayerCard player={player} />
      </div>
      <Price />
      <Leader />
    </div>
  )
}
