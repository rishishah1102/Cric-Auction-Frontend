import { useId } from 'react'
import './atmosphere.css'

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
          <radialGradient id={id('leather')} cx="45%" cy="40%" r="65%">
            <stop offset="0" stopColor="#d22a1b" />
            <stop offset=".6" stopColor="#a3150c" />
            <stop offset="1" stopColor="#760d06" />
          </radialGradient>
          <clipPath id={id('clip')}><circle cx="50" cy="50" r="48" /></clipPath>
          <filter id={id('grain')} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7" />
            <feColorMatrix values="0 0 0 0 .18  0 0 0 0 0  0 0 0 0 0  0 0 0 .6 -.12" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
        <circle cx="50" cy="50" r="48" fill={url('leather')} />
        <circle cx="50" cy="50" r="48" fill="#000" filter={url('grain')} />
        <g clipPath={url('clip')} fill="none">
          <path d="M-6 38C22 66 78 66 106 38" stroke="#5e0904" strokeWidth="11" opacity=".5" />
          <path d="M-6 38C22 66 78 66 106 38" stroke="#c42417" strokeWidth="5.5" />
          <path d="M-6 38C22 66 78 66 106 38" stroke="#4d0602" strokeWidth="1" />
          <path d="M-6 33.4C22 61.4 78 61.4 106 33.4" stroke="#f6e7c8" strokeWidth="2.1" strokeDasharray="1.3 2.2" strokeLinecap="round" />
          <path d="M-6 42.6C22 70.6 78 70.6 106 42.6" stroke="#f6e7c8" strokeWidth="2.1" strokeDasharray="1.3 2.2" strokeLinecap="round" />
          <path d="M30 4C23 28 25 44 32 58" stroke="#4d0602" strokeWidth=".9" opacity=".5" />
          <path d="M74 66C79 78 77 88 70 99" stroke="#4d0602" strokeWidth=".9" opacity=".5" />
        </g>
      </svg>
      <svg viewBox="0 0 100 100" focusable="false">
        <defs>
          <radialGradient id={id('shade')} cx="36%" cy="30%" r="78%">
            <stop offset="0" stopColor="#fff" stopOpacity=".16" />
            <stop offset=".42" stopColor="#000" stopOpacity="0" />
            <stop offset=".8" stopColor="#1a0000" stopOpacity=".45" />
            <stop offset="1" stopColor="#0d0000" stopOpacity=".82" />
          </radialGradient>
          <radialGradient id={id('spec')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff" stopOpacity=".92" />
            <stop offset=".4" stopColor="#fff" stopOpacity=".32" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill={url('shade')} />
        <ellipse cx="35" cy="27" rx="15" ry="9" fill={url('spec')} transform="rotate(-32 35 27)" />
        <ellipse cx="67" cy="79" rx="11" ry="3" fill="#ff9b8a" opacity=".16" transform="rotate(-30 67 79)" />
        <circle cx="50" cy="50" r="47.6" fill="none" stroke="#ffb3a3" strokeOpacity=".2" strokeWidth="1" />
      </svg>
    </span>
  )
}
