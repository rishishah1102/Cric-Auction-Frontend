import './ui.css'
import { formatCr } from '../../lib/format'

export default function Stepper({ value, onChange, min = 0, max = Infinity, step = 1, label, format = formatCr }) {
  const set = (v) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)))
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" className="step-btn" aria-label="Decrease" disabled={value <= min} onClick={() => set(value - step)}>&#8722;</button>
      <output className="num step-val" aria-live="polite">{format(value)}</output>
      <button type="button" className="step-btn" aria-label="Increase" disabled={value >= max} onClick={() => set(value + step)}>+</button>
    </div>
  )
}
