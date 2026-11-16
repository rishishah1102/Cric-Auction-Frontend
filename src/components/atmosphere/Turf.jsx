import './atmosphere.css'

export default function Turf({ stripes = true }) {
  return (
    <div className="atmo-layer turf-wrap" aria-hidden="true">
      <div className="turf-glow" />
      <div className={`turf${stripes ? ' stripes' : ''}`} />
    </div>
  )
}
