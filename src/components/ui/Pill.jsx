import './ui.css'
export default function Pill({ tone = 'muted', children }) {
  return <span className={`pill ${tone}`}>{children}</span>
}
