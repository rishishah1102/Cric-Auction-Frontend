import { useRef, useState } from 'react'
import './ui.css'
import { formatCr, moneyUnit, unitSuffix } from '../../lib/format'

// − value + control. The number is also a text box: type an amount, Enter or
// leave the box to apply it (clamped to min..max), Escape to drop the edit.
// Money keeps its ₹ and unit beside the box while you type.
// onChange gets the new value and how it changed: 'dec', 'inc' or 'type'.
export default function Stepper({ value, onChange, min = 0, max = Infinity, step = 1, label, format = formatCr }) {
  const money = format === formatCr
  const whole = Number.isInteger(step) && Number.isInteger(min)
  const clamp = (v) => Math.min(max, Math.max(min, whole ? Math.round(v) : Math.round(v * 100) / 100))
  const set = (v, how) => onChange(clamp(v), how)
  const [draft, setDraft] = useState(null)
  const done = useRef(false)

  const shown = money ? (Number.isFinite(Number(value)) ? (Math.round(Number(value) * 100) / 100).toFixed(2) : '') : format(value)
  const commit = (d) => {
    setDraft(null)
    if (d === null || d.trim() === '') return
    const n = Number(d.replace(/[^0-9.]/g, ''))
    if (Number.isFinite(n) && clamp(n) !== value) set(n, 'type')
  }

  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" className="step-btn" aria-label="Decrease" disabled={value <= min} onClick={() => set(value - step, 'dec')}>&#8722;</button>
      <label className="num step-val step-box">
        {money && <span className="step-aff" aria-hidden="true">₹</span>}
        <input
          className="step-in"
          inputMode="decimal"
          enterKeyHint="done"
          aria-label={money ? `${label} in ${unitSuffix(moneyUnit())}` : label}
          style={{ width: `${Math.max(2, (draft ?? shown).length)}ch` }}
          value={draft ?? shown}
          onFocus={(e) => { done.current = false; setDraft(shown); const el = e.currentTarget; requestAnimationFrame(() => el.select()) }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => { if (!done.current) commit(draft); done.current = false }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { done.current = true; commit(draft); e.currentTarget.blur() }
            else if (e.key === 'Escape') { done.current = true; setDraft(null); e.currentTarget.blur() }
          }}
        />
        {money && <span className="step-aff" aria-hidden="true">{unitSuffix(moneyUnit())}</span>}
      </label>
      <button type="button" className="step-btn" aria-label="Increase" disabled={value >= max} onClick={() => set(value + step, 'inc')}>+</button>
    </div>
  )
}
