import { teamVars } from '../../lib/color'
import { lazy, Suspense, useState } from 'react'
import Money from '../../components/ui/Money'
import Crest from '../teams/Crest'
import { useLive } from './live-context'
import { useScene } from './scene'

const FxCanvas = lazy(() => import('../../components/atmosphere/FxCanvas'))

const SHOW_MS = 3000

// SOLD / UNSOLD board over the room, with a sweep in the buyer's colour.
// pointer-events none, so taps still reach the controls underneath.
export default function SoldScene() {
  const scene = useScene(['sold', 'unsold'], SHOW_MS)
  const squadMax = useLive((s) => s.auction?.rules?.squadMax ?? 0)
  const stored = useLive((s) => s.teams)

  // Fireworks play once per lot key, even if a sale is undone and made again.
  // (State adjusted while rendering, when a new scene object first shows up.)
  const [fired, setFired] = useState([])
  const [seen, setSeen] = useState(null)
  const [fxScene, setFxScene] = useState(null)
  const sold = scene?.kind === 'sold'
  if (scene && seen !== scene) {
    setSeen(scene)
    const play = sold && !fired.includes(scene.key)
    setFxScene(play ? scene : null)
    if (play) setFired([...fired, scene.key])
  }
  if (!scene) return null
  const fx = fxScene === scene

  const d = scene.data || {}
  const team = sold ? d.team || stored[d.teamId] || null : null
  return (
    <div className={`sd ${scene.kind}`} key={scene.kind + scene.key} style={team?.color ? { '--sc': teamVars(team.color)['--ct'] } : undefined}>
      <span className="sd-sweep" aria-hidden="true" />
      {fx && <Suspense fallback={null}><FxCanvas kind="fireworks" duration={SHOW_MS + 600} /></Suspense>}
      <div className="sd-board"><div className="glow-v"><div className="sd-word led">{sold ? 'SOLD' : 'UNSOLD'}</div></div></div>
      {sold && team && <span className="sd-crest"><Crest team={team} size={64} /></span>}
      <p className="sd-to">
        <span className="sd-line">{d.playerName}</span>
        <small>{sold ? <>goes to <b style={team?.color ? { color: teamVars(team.color)['--ct'] } : undefined}>{team?.name || 'a team'}</b></> : 'goes unsold'}</small>
      </p>
      {sold && <p className="sd-price"><Money value={d.price} /></p>}
      {sold && team && (
        <p className="sd-toast num">
          <b>{team.name}</b> squad {team.squad.count}{squadMax ? `/${squadMax}` : ''} · <Money value={team.purse.left} /> left
        </p>
      )}
    </div>
  )
}
