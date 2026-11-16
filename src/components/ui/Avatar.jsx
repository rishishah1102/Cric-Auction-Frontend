import './ui.css'
import { useState } from 'react'
import { initials } from '../../lib/format'

export default function Avatar({ name, src, size = 34 }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className="av" style={{ width: size, height: size, fontSize: Math.max(10, size * 0.35) }} role="img" aria-label={name || 'Avatar'}>
      {src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : initials(name)}
    </span>
  )
}
