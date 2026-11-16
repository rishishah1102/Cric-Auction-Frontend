import './ui.css'
import { useId, useRef } from 'react'

export default function Segmented({ options, value, onChange, label }) {
  const name = useId()
  const refs = useRef([])
  const n = options.length
  const found = options.findIndex((o) => o.value === value)
  const idx = Math.max(0, found)

  const move = (to) => {
    const i = (to + n) % n
    onChange(options[i].value)
    refs.current[i]?.focus()
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(idx + 1) }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(idx - 1) }
    else if (e.key === 'Home') { e.preventDefault(); move(0) }
    else if (e.key === 'End') { e.preventDefault(); move(n - 1) }
  }

  return (
    <div className="seg" role="radiogroup" aria-label={label} style={{ '--n': n, '--i': idx }} data-empty={found < 0 || undefined}>
      <span className="ind" aria-hidden="true" />
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => { refs.current[i] = el }}
          type="button"
          role="radio"
          name={name}
          aria-checked={found >= 0 && i === found}
          tabIndex={i === idx ? 0 : -1}
          className={found >= 0 && i === found ? 'on' : ''}
          onClick={() => onChange(o.value)}
          onKeyDown={onKeyDown}
        >
          <span className="ellipsis">{o.label}</span>
        </button>
      ))}
    </div>
  )
}
