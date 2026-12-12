import './ui.css'
import { luminance } from '../../lib/color'
export default function Jersey({ number, color, size = 40 }) {
  return (
    <span className="jersey" style={{ width: size, height: size * 1.08, ...(color ? { '--c': color, ...(luminance(color) > 0.6 || luminance(color) < 0.06 ? { '--jn': luminance(color) > 0.6 ? '#0b1622' : '#f5f7fa' } : null) } : null) }}>
      <svg viewBox="0 0 48 52" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M16 4 5 10l4 10 6-3v31h18V17l6 3 4-10L32 4c-1.5 4-4.5 6-8 6s-6.5-2-8-6z" />
        <path fill="rgba(0,0,0,.18)" d="M15 17h18v4H15z" />
      </svg>
      {number !== undefined && number !== null && <b style={{ fontSize: Math.max(9, size * 0.3) }}>{number}</b>}
    </span>
  )
}
