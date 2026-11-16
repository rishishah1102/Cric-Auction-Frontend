// Dev-only UI kit showcase (served only when import.meta.env.DEV).
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import Sky from '../components/atmosphere/Sky'
import Towers from '../components/atmosphere/Towers'
import Turf from '../components/atmosphere/Turf'
import Button from '../components/ui/Button'
import Pill from '../components/ui/Pill'
import Segmented from '../components/ui/Segmented'
import Sheet from '../components/ui/Sheet'
import Field from '../components/ui/Field'
import OtpInput from '../components/ui/OtpInput'
import Skeleton from '../components/ui/Skeleton'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import Avatar from '../components/ui/Avatar'
import Jersey from '../components/ui/Jersey'
import Money from '../components/ui/Money'
import Stepper from '../components/ui/Stepper'
import Slider from '../components/ui/Slider'
import Chip from '../components/ui/Chip'
import { useToast } from '../components/ui/toast-context'
import RouteError from '../app/errors/RouteError'
import NotFound from '../app/errors/NotFound'
import Offline from '../app/errors/Offline'
import { ApiError } from '../lib/api'

function Boom() { throw new ApiError({ code: 'NETWORK', message: 'x', requestId: 'req_8f3a21' }) }
const routeErrorRouter = () => createMemoryRouter([{ path: '/', element: <Boom />, errorElement: <RouteError /> }])
const notFoundRouter = () => createMemoryRouter([{ path: '*', element: <NotFound /> }], { initialEntries: ['/nope'] })

function Section({ title, children }) {
  return (
    <section className="glass stack" style={{ padding: 'var(--s4)', '--gap': 'var(--s3)' }}>
      <span className="eyebrow">{title}</span>
      {children}
    </section>
  )
}

export default function Kit() {
  const toast = useToast()
  const [seg, setSeg] = useState('live')
  const [open, setOpen] = useState(false)
  const [inner, setInner] = useState(false)
  const [gone, setGone] = useState(false)
  const [otp, setOtp] = useState('')
  const [chips, setChips] = useState(['bat'])
  const [step, setStep] = useState(1.25)
  const [slide, setSlide] = useState(40)
  const [loading, setLoading] = useState(false)
  const [holds, setHolds] = useState(0)
  const [router] = useState(() => (location.hash === '#routeerror' ? routeErrorRouter() : location.hash === '#notfound' ? notFoundRouter() : null))

  if (router) return <RouterProvider router={router} />

  const toggle = (c) => setChips((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]))
  const apiErr = (code, extra) => new ApiError({ code, message: 'Server said no.', ...extra })

  return (
    <>
      <Sky night />
      <Towers beams={false} />
      <Turf stripes />
      <Offline />
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: 'var(--s6) var(--s4) var(--s8)' }} className="stack">
        <h1 className="h-display">UI <em>Kit</em></h1>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', alignItems: 'start' }}>
          <Section title="Buttons">
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button>Volt</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="icon" aria-label="Add">+</Button>
              <Button size="sm">Small</Button>
              <Button disabled>Disabled</Button>
            </div>
            <Button block loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500) }}>Submit (loading)</Button>
            <Button block hold onClick={() => setHolds((n) => n + 1)}>Hold to bid</Button>
            <span id="hold-count" className="num" style={{ color: 'var(--dim)' }}>holds fired: {holds}</span>
          </Section>

          <Section title="Pills">
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Pill tone="live">Live</Pill><Pill tone="ok">Sold</Pill><Pill tone="warn">Paused</Pill><Pill tone="muted">Upcoming</Pill>
            </div>
          </Section>

          <Section title="Segmented">
            <Segmented label="Status" value={seg} onChange={setSeg} options={[{ value: 'live', label: 'Live' }, { value: 'soon', label: 'Upcoming' }, { value: 'done', label: 'Completed' }]} />
            <span className="num" style={{ color: 'var(--dim)' }}>value: {seg}</span>
          </Section>

          <Section title="Sheet">
            <Button variant="ghost" onClick={() => setOpen(true)}>Open sheet</Button>
            <Sheet open={open} onClose={() => setOpen(false)} title="Edit team">
              <div className="stack">
                <Field label="Team name" placeholder="Thunder XI" />
                <Field label="Email" type="email" placeholder="you@club.com" />
                <Button variant="ghost" onClick={() => setInner(true)}>Open nested</Button>
                <div className="row"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => setOpen(false)}>Save</Button></div>
              </div>
            </Sheet>
            <Sheet open={inner} onClose={() => setInner(false)} title="Nested"><p>Inner sheet</p><Button onClick={() => setInner(false)}>Done</Button></Sheet>
            {!gone && <Button variant="ghost" onClick={() => setGone(true)}>Open (opener unmounts)</Button>}
            <Sheet open={gone} onClose={() => setGone(false)} title="Orphan"><p>Opener removed</p></Sheet>
          </Section>

          <Section title="Fields">
            <Field label="Text" placeholder="Kabir Rao" hint="Shown on the team sheet." />
            <Field label="Email" type="email" defaultValue="bad@" error="Enter a valid email." />
            <Field label="Phone" type="tel" inputMode="tel" placeholder="98765 43210" />
            <Field label="Base price (Cr)" type="number" defaultValue="0.5" step="0.05" />
            <Field label="Notes" type="textarea" placeholder="Anything else" />
            <Field label="A very long label that should ellipsize at some point because it is sixty chars" placeholder="x" />
            <span className="ellipsis" id="long-label" style={{ width: 240, display: 'block' }}>A very long label that should ellipsize at some point because it is sixty chars</span>
          </Section>

          <Section title="OTP">
            <OtpInput value={otp} onChange={setOtp} />
            <OtpInput value="48" onChange={() => {}} error="That code did not match." />
            <span id="otp-val" className="num" style={{ color: 'var(--dim)' }}>value: {otp}</span>
          </Section>

          <Section title="Chips, stepper, slider">
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {['bat', 'bowl', 'wk', 'ar'].map((c) => <Chip key={c} on={chips.includes(c)} onClick={() => toggle(c)}>{c.toUpperCase()}</Chip>)}
            </div>
            <Stepper label="Base price" value={step} onChange={setStep} step={0.25} max={5} />
            <Slider label="Purse" value={slide} onChange={setSlide} format={(v) => `${v} Cr`} />
          </Section>

          <Section title="Avatar, jersey, money">
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Avatar name="Kabir Rao" /><Avatar name="Ana" size={48} /><Avatar name="Broken" src="/missing.png" size={56} />
              <Jersey number={7} /><Jersey number={31} color="var(--ck)" size={56} />
            </div>
            <div className="row" style={{ flexWrap: 'wrap', gap: 'var(--s5)' }}>
              <Money value={1.25} /><Money value={12} className="big" /><Money value={null} />
            </div>
          </Section>

          <Section title="Skeleton">
            <Skeleton h={20} w="60%" /><Skeleton h={80} r={14} /><div className="row"><Skeleton w={44} h={44} r={22} /><Skeleton h={14} /></div>
          </Section>

          <Section title="Empty state">
            <EmptyState title="No teams yet" body="Create the first team to start the auction." action={<Button size="sm">Add team</Button>} />
          </Section>

          <Section title="Error states">
            <ErrorState error={apiErr('NETWORK')} onRetry={() => {}} />
            <ErrorState error={apiErr('FORBIDDEN')} />
            <ErrorState error={apiErr('NOT_FOUND')} />
            <ErrorState error={apiErr('INTERNAL', { requestId: 'req_9c1d' })} onRetry={() => {}} />
          </Section>

          <Section title="Toasts and screens">
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button size="sm" variant="ghost" onClick={() => toast.show({ tone: 'ok', title: 'Bid placed', body: 'You lead at ₹1.25 Cr.' })}>OK toast</Button>
              <Button size="sm" variant="ghost" onClick={() => toast.show({ tone: 'error', title: 'Could not place bid', body: 'Purse too low.', requestId: 'req_7b2e' })}>Error toast</Button>
              <Button size="sm" variant="ghost" onClick={() => window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: 'error', message: 'Global mutation failed' } }))}>cric:toast event</Button>
            </div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <a className="btn ghost sm" href="#routeerror" onClick={() => setTimeout(() => location.reload())}>RouteError</a>
              <a className="btn ghost sm" href="#notfound" onClick={() => setTimeout(() => location.reload())}>NotFound</a>
            </div>
          </Section>
        </div>
      </main>
    </>
  )
}
