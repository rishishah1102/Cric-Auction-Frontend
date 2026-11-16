import Sky from '../../components/atmosphere/Sky'
import Towers from '../../components/atmosphere/Towers'
import Turf from '../../components/atmosphere/Turf'

export default function ErrorScreen({ children }) {
  return (
    <>
      <Sky night />
      <Towers beams />
      <Turf stripes />
      <main className="error-screen">{children}</main>
    </>
  )
}
