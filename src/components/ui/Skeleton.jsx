import './ui.css'
export default function Skeleton({ w = '100%', h = 16, r = 8 }) {
  return <span className="skeleton" aria-hidden="true" style={{ width: w, height: h, borderRadius: r }} />
}
