import './atmosphere.css'

export default function Sky({ night = true }) {
  return (
    <div className={`atmo-layer sky${night ? ' night' : ''}`} aria-hidden="true">
      <div className="sky-haze" />
      <div className="sky-dust" />
    </div>
  )
}
