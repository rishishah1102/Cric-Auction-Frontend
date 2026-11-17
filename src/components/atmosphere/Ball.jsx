import { useId } from 'react'
import './atmosphere.css'

// A red leather ball seen seam-on: a raised centre ridge between two pairs of
// twisted cream stitch rows. Each row bows with the sphere (a quadratic curve,
// widest at the equator); each stitch is a short slanted twist placed along it.
// Computed once at module load: the ball renders static markup.
const ROWS = [
  [38.5, -4.5, 1],
  [44.5, -1.6, -1],
  [55.5, 1.6, 1],
  [61.5, 4.5, -1],
]
const STITCHES = 24
const rowPath = (x, bow) => `M${x} 3Q${x + bow} 50 ${x} 97`
const stitches = ROWS.flatMap(([x, bow, dir]) =>
  Array.from({ length: STITCHES }, (_, i) => {
    const t = (i + 0.5) / STITCHES
    const u = 1 - t
    // Quadratic Bezier from (x,3) via (x+bow,50) to (x,97).
    const cx = u * u * x + 2 * u * t * (x + bow) + t * t * x
    const cy = u * u * 3 + 2 * u * t * 50 + t * t * 97
    // Foreshortened near the poles: stitches there look shorter.
    const k = 0.55 + 0.45 * Math.sin(Math.PI * t)
    return { key: `${x}-${i}`, cx: +cx.toFixed(2), cy: +cy.toFixed(2), ry: +(2.55 * k).toFixed(2), rot: dir * 38 }
  }),
)

export default function Ball({ size = 72, spin = false, style }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (n) => `bl-${n}-${uid}`
  const url = (n) => `url(#${id(n)})`
  return (
    <span
      className={`cball${spin ? ' spin' : ''}`}
      style={{ width: size, height: size, ...style }}
      aria-hidden="true"
    >
      <svg className="cb-body" viewBox="0 0 100 100" focusable="false">
        <defs>
          <radialGradient id={id('leather')} cx="42%" cy="38%" r="68%">
            <stop offset="0" stopColor="#c42129" />
            <stop offset=".55" stopColor="#a3161d" />
            <stop offset=".85" stopColor="#7c0d12" />
            <stop offset="1" stopColor="#5a070b" />
          </radialGradient>
          <linearGradient id={id('band')} x1="0" x2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset=".2" stopColor="#3a0306" stopOpacity=".22" />
            <stop offset=".5" stopColor="#3a0306" stopOpacity=".1" />
            <stop offset=".8" stopColor="#3a0306" stopOpacity=".22" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <clipPath id={id('clip')}><circle cx="50" cy="50" r="48" /></clipPath>
          <filter id={id('grain')} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" />
            <feColorMatrix values="0 0 0 0 .2  0 0 0 0 0  0 0 0 0 0  0 0 0 .45 -.1" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
        <circle cx="50" cy="50" r="48" fill={url('leather')} />
        <circle cx="50" cy="50" r="48" fill="#000" filter={url('grain')} />
        <g clipPath={url('clip')} fill="none" strokeLinecap="round">
          {/* stitched band, slightly sunken */}
          <path d="M34 3Q29 50 34 97L66 97Q71 50 66 3Z" fill={url('band')} />
          {/* centre ridge: a raised, darker fold with a lit edge */}
          <path d="M50 2V98" stroke="#4e0509" strokeWidth="5.2" />
          <path d="M50 2V98" stroke="#8e1118" strokeWidth="2.4" />
          <path d="M49.2 4V96" stroke="#d2464c" strokeWidth=".5" opacity=".55" />
          {ROWS.map(([x, bow]) => (
            <path key={x} d={rowPath(x, bow)} stroke="#4a0408" strokeWidth="3.8" opacity=".5" />
          ))}
          {stitches.map((st) => (
            <g key={st.key} transform={`translate(${st.cx} ${st.cy}) rotate(${st.rot})`}>
              <ellipse rx="1.3" ry={st.ry} fill="#c99a76" />
              <ellipse rx=".8" ry={st.ry * 0.78} cx="-.3" fill="#f6e2c8" />
            </g>
          ))}
        </g>
      </svg>
      <svg viewBox="0 0 100 100" focusable="false">
        <defs>
          <radialGradient id={id('shade')} cx="38%" cy="32%" r="76%">
            <stop offset="0" stopColor="#fff" stopOpacity=".1" />
            <stop offset=".45" stopColor="#000" stopOpacity="0" />
            <stop offset=".82" stopColor="#1a0000" stopOpacity=".38" />
            <stop offset="1" stopColor="#0d0000" stopOpacity=".72" />
          </radialGradient>
          <radialGradient id={id('spec')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff" stopOpacity=".42" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".12" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill={url('shade')} />
        <ellipse cx="33" cy="30" rx="18" ry="12" fill={url('spec')} transform="rotate(-30 33 30)" />
        <circle cx="50" cy="50" r="47.6" fill="none" stroke="#ffb3a3" strokeOpacity=".14" strokeWidth="1" />
      </svg>
    </span>
  )
}
