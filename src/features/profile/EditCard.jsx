import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Sky from '../../components/atmosphere/Sky'
import Towers from '../../components/atmosphere/Towers'
import { safeNext } from '../../app/nav'
import CardEditor from './CardEditor'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Onboarding: build your card, then head into the app.
export default function EditCard() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const onSaved = (u) => {
    if (!u.onboarded) return
    // Let the flip and shine play before leaving.
    timer.current = setTimeout(() => navigate(next || '/home', { replace: true }), reducedMotion() ? 0 : 950)
  }

  return (
    <>
      <Sky night />
      <Towers beams />
      <main className="prof-page">
        <CardEditor title="Your card" badge="Step 1 of 1" onSaved={onSaved} />
      </main>
    </>
  )
}
