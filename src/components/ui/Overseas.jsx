import Icon from './Icon'

// Overseas marker: a small plane, labelled for screen readers and on hover.
export default function Overseas({ size = 14, className = '' }) {
  return (
    <span className={`os-mark ${className}`.trim()} title="Overseas player" role="img" aria-label="Overseas">
      <Icon name="plane" size={size} />
    </span>
  )
}
