import Ball from '../../components/atmosphere/Ball'
import './shell.css'

// Shown while a route chunk or the signed-in user loads.
export default function RouteFallback() {
  return (
    <div className="route-fallback" role="status" aria-live="polite">
      <Ball size={44} spin />
      <span className="sr-only">Loading</span>
    </div>
  )
}
