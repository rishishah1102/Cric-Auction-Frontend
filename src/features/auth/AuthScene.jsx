import Sky from '../../components/atmosphere/Sky'
import Towers from '../../components/atmosphere/Towers'
import Turf from '../../components/atmosphere/Turf'
import './auth.css'

// Night-ground backdrop plus a centred column for the sign-in screens.
export default function AuthScene({ children, className = '', turf = true }) {
  return (
    <>
      <Sky night />
      <Towers beams />
      {turf && <Turf stripes />}
      <main className={`auth ${className}`.trim()}>{children}</main>
    </>
  )
}
