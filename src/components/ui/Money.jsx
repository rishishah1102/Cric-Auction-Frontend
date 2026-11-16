import './ui.css'
import { formatCr } from '../../lib/format'

export default function Money({ value, className = '' }) {
  return <span className={`num money ${className}`.trim()}>{formatCr(value)}</span>
}
