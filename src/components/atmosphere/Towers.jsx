import './atmosphere.css'

export default function Towers({ beams = true }) {
  return (
    <div className="atmo-layer" aria-hidden="true">
      {beams && <span className="beam l" />}
      {beams && <span className="beam r" />}
      <span className="tower l"><i /></span>
      <span className="tower r"><i /></span>
    </div>
  )
}
