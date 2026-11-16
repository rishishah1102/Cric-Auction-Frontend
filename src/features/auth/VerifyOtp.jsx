import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { safeNext } from '../../app/nav'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import OtpInput from '../../components/ui/OtpInput'
import { useAuth } from './auth-context'
import { requestCode, verifyCode } from './auth-api'
import AuthScene from './AuthScene'

const RESEND_S = 45
const CODE_LEN = 6

function errorText(err) {
  if (err.code === 'VALIDATION_FAILED') return 'Enter the 6-digit code from your email.'
  return err.message
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function VerifyOtp() {
  const [params] = useSearchParams()
  const email = params.get('email') || ''
  const next = safeNext(params.get('next'))
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [done, setDone] = useState(false)
  const [spent, setSpent] = useState(false) // code used up or expired: only a new one helps
  const [resendAt, setResendAt] = useState(() => Date.now() + RESEND_S * 1000)
  const [now, setNow] = useState(() => Date.now())
  const leaveTimer = useRef(0)

  const verify = useMutation({ mutationFn: (c) => verifyCode(email, c), meta: { silent: true } })
  const resend = useMutation({ mutationFn: () => requestCode(email), meta: { silent: true } })

  const left = Math.max(0, Math.ceil((resendAt - now) / 1000))
  useEffect(() => {
    if (left <= 0) return undefined
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [left])

  useEffect(() => () => clearTimeout(leaveTimer.current), [])

  if (!email) return <Navigate to="/signin" replace />

  const submit = (value) => {
    verify.mutate(value, {
      onSuccess: (res) => {
        signIn(res)
        setDone(true)
        const q = next ? `?next=${encodeURIComponent(next)}` : ''
        const dest = res.isNew || !res.user?.onboarded ? `/onboarding${q}` : next || '/home'
        leaveTimer.current = setTimeout(() => navigate(dest, { replace: true }), reducedMotion() ? 0 : 1000)
      },
      onError: (err) => {
        setError(err)
        setCode('')
        if (err.code === 'OTP_TOO_MANY_ATTEMPTS' || err.code === 'OTP_EXPIRED') setSpent(true)
      },
    })
  }

  const onChange = (value) => {
    if (done || verify.isPending) return
    setCode(value)
    if (error) setError(null)
    setNotice('')
    if (value.length === CODE_LEN) submit(value)
  }

  const sendNew = () => {
    setNotice('')
    resend.mutate(undefined, {
      onSuccess: () => {
        setError(null)
        setSpent(false)
        setCode('')
        setResendAt(Date.now() + RESEND_S * 1000)
        setNow(Date.now())
        setNotice('New code sent. Check your inbox.')
      },
      onError: (err) => setError(err),
    })
  }

  const changeEmail = `/signin?${new URLSearchParams({ email, ...(next ? { next } : {}) })}`

  return (
    <AuthScene className={`verify${done ? ' done' : ''}`} turf={false}>
      <div className="top-bar">
        <Link to={changeEmail} className="btn ghost icon icb" aria-label="Back to email"><Icon name="back" /></Link>
        <span className="label scrim">Step 2 of 2</span>
      </div>
      <div className="vf-mid">
        <h1 className="h-display auth-title">Check your<br /><em>inbox</em></h1>
        <p className="sub">Code sent to <b className="ink">{email}</b></p>
        <OtpInput
          value={code}
          onChange={onChange}
          error={error ? errorText(error) : undefined}
          readOnly={done || verify.isPending}
          autoFocus
          label="6-digit code"
        />
        {spent && <Button variant="ghost" block loading={resend.isPending} onClick={sendNew}>Send a new code</Button>}
        {notice && <p className="ok-note" role="status">{notice}</p>}
        <div className="otp-meta">
          {left > 0 ? (
            <span>Resend in <b className="num">{`0:${String(left).padStart(2, '0')}`}</b></span>
          ) : (
            <button type="button" className="text-link" onClick={sendNew} disabled={resend.isPending || done}>Resend code</button>
          )}
          <Link to={changeEmail} className="text-link">Change email</Link>
        </div>
        {verify.isPending && <p className="sub" role="status">Checking…</p>}
      </div>
      <div className="verified" aria-hidden={!done}>
        <span className="tick"><Icon name="check" size={28} /></span>
        <b>You're in</b>
        <span className="dim" role="status">{done ? 'Taking you to your auctions…' : ''}</span>
      </div>
      <div className="sweep" aria-hidden="true" />
    </AuthScene>
  )
}
