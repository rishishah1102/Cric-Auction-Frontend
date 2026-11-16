import './ui.css'
export default function Slider({ value, onChange, min = 0, max = 100, step = 1, label, format }) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0
  return (
    <div className="slider">
      <input
        type="range" min={min} max={max} step={step} value={value} aria-label={label}
        aria-valuetext={format ? format(value) : undefined}
        style={{ '--pct': `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}
