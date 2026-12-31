import { useState } from 'react'
import Jersey from '../../components/ui/Jersey'
import { imgUrl, rotStyle } from '../../lib/cloudinary'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useScene } from './scene'

const TOTAL_MS = 2000

// The reveal for a new lot: spotlight drops, the player's photo rises, the name types onto
// the LED board. CSS only (no per-frame React work). It never blocks input and has no countdown.
export default function WalkOut() {
  const scene = useScene(['walkout'], TOTAL_MS)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [broken, setBroken] = useState(null)
  if (!scene || reduced || !scene.data) return null
  const p = scene.data
  const name = String(p.name || '')
  const photo = p.photoUrl && broken !== p.photoUrl
  return (
    <div className="wo" key={scene.key} aria-hidden="true">
      <span className="wo-spot" />
      <span className="wo-photo">
        {photo ? (
          <img src={imgUrl(p.photoUrl, 240)} style={rotStyle(p.photoUrl)} width={120} height={120} alt="" decoding="async" onError={() => setBroken(p.photoUrl)} />
        ) : (
          <Jersey number={p.number} size={72} color="var(--ck)" />
        )}
      </span>
      <div className="wo-board">
        <span className="wo-name led-text" style={{ '--k': Math.max(1, Math.min(name.length, 28)) }}>{name}</span>
      </div>
    </div>
  )
}
