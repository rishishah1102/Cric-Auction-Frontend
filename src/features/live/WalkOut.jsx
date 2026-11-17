import Jersey from '../../components/ui/Jersey'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useScene } from './scene'

const TOTAL_MS = 1600

// The reveal for a new lot: spotlight, jersey, name typed on the LED board, stats counting up.
// CSS only (no per-frame React work). It never blocks input and has no countdown.
export default function WalkOut() {
  const scene = useScene(['walkout'], TOTAL_MS)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  if (!scene || reduced || !scene.data) return null
  const p = scene.data
  const st = p.stats || {}
  const name = String(p.name || '')
  return (
    <div className="wo" key={scene.key} aria-hidden="true">
      <span className="wo-spot" />
      <span className="wo-jersey"><Jersey number={p.number} size={72} color="var(--ck)" /></span>
      <div className="wo-board">
        <span className="wo-name led-text ellipsis" style={{ '--k': Math.max(1, Math.min(name.length, 28)) }}>{name}</span>
      </div>
      <div className="wo-stats">
        <span style={{ '--to': st.matches || 0 }}><b className="num wo-count" />Matches</span>
        <span style={{ '--to': st.runs || 0 }}><b className="num wo-count" />Runs</span>
        <span style={{ '--to': Math.round(st.strikeRate || 0) }}><b className="num wo-count" />SR</span>
        <span style={{ '--to': st.wickets || 0 }}><b className="num wo-count" />Wkts</span>
      </div>
    </div>
  )
}
