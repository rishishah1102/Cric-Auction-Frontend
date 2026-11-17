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
    // Small deterministic jitter so the thread doesn't look machine-stamped.
    const j = Math.sin(i * 12.9898 + x * 78.233) * 43758.5453
    const n = j - Math.floor(j) - 0.5
    return {
      key: `${x}-${i}`,
      cx: +cx.toFixed(2),
      cy: +cy.toFixed(2),
      ry: +(2.55 * k * (1 + n * 0.12)).toFixed(2),
      rot: +(dir * (38 + n * 8)).toFixed(1),
    }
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
            <stop offset="0" stopColor="#d9301f" />
            <stop offset=".55" stopColor="#a8180d" />
            <stop offset=".85" stopColor="#801007" />
            <stop offset="1" stopColor="#5e0904" />
          </radialGradient>
          <linearGradient id={id('band')} x1="0" x2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset=".2" stopColor="#3a0306" stopOpacity=".22" />
            <stop offset=".5" stopColor="#3a0306" stopOpacity=".1" />
            <stop offset=".8" stopColor="#3a0306" stopOpacity=".22" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          {/* thread: lit in the middle, falling off at the sides, like a round cord */}
          <linearGradient id={id('thread')} x1="0" x2="1">
            <stop offset="0" stopColor="#b48660" />
            <stop offset=".45" stopColor="#fbead3" />
            <stop offset=".7" stopColor="#efd5b3" />
            <stop offset="1" stopColor="#a87a55" />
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
          <path d="M50 2V98" stroke="#3f0502" strokeWidth="6" opacity=".55" />
          <path d="M50 2V98" stroke="#7a0e06" strokeWidth="4.4" />
          <path d="M50 2V98" stroke="#a5190c" strokeWidth="2.6" />
          <path d="M48.9 4V96" stroke="#e2604a" strokeWidth=".6" opacity=".5" />
          <path d="M51.3 4V96" stroke="#2c0301" strokeWidth=".5" opacity=".45" />
          {ROWS.map(([x, bow]) => (
            <path key={x} d={rowPath(x, bow)} stroke="#3a0402" strokeWidth="3.9" opacity=".45" />
          ))}
          {stitches.map((st) => (
            <g key={st.key} transform={`translate(${st.cx} ${st.cy}) rotate(${st.rot})`}>
              {/* cast shadow on the leather, then the cord, its twist groove and a glint */}
              <ellipse rx="1.35" ry={st.ry} cx=".45" cy=".6" fill="#2a0300" opacity=".5" />
              <ellipse rx="1.35" ry={st.ry} fill={url('thread')} />
              <path d={`M-.9 ${-st.ry * 0.35}L.9 ${st.ry * 0.35}`} stroke="#9c7350" strokeWidth=".3" opacity=".7" />
              <ellipse rx=".32" ry={st.ry * 0.45} cx="-.35" cy={-st.ry * 0.2} fill="#fff" opacity=".45" />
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
