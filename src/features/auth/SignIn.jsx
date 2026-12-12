import { useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { requestCode } from './auth-api'
import { safeNext } from '../../app/nav'
import Ball from '../../components/atmosphere/Ball'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import { useAuth } from './auth-context'
import AuthScene from './AuthScene'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function SignIn() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [email, setEmail] = useState(params.get('email') || '')
  const [error, setError] = useState(null)
  const inputRef = useRef(null)
  const request = useMutation({ mutationFn: requestCode, meta: { silent: true } })

  if (session && !request.isPending) return <Navigate to={next || '/home'} replace />

  const verifyUrl = (addr) => {
    const q = new URLSearchParams({ email: addr })
    if (next) q.set('next', next)
    return `/signin/verify?${q}`
  }

  const submit = (e) => {
    e.preventDefault()
    const addr = email.trim().toLowerCase()
    if (!EMAIL_RE.test(addr)) {
      setError({ message: 'Enter a valid email address.' })
      inputRef.current?.focus()
      return
    }
    setError(null)
    request.mutate(addr, {
      onSuccess: () => navigate(verifyUrl(addr)),
      onError: (err) => {
        setError({
          code: err.code,
          message: err.code === 'VALIDATION_FAILED' ? 'Enter a valid email address.' : err.message,
        })
      },
    })
  }

  const joinFirst = () => {
    const q = new URLSearchParams(params)
    q.set('next', '/join')
    setParams(q, { replace: true })
    inputRef.current?.focus()
  }

  return (
    <AuthScene className="signin">
      <div className="brand scrim"><Ball size={28} />Cric Auction</div>
      <form className="si-mid" onSubmit={submit} noValidate>
        <h1 className="h-display auth-title">Walk out<br /><em>under the lights</em></h1>
        <p className="sub">Enter your email. We'll send a 6-digit code.</p>
        <Field
          ref={inputRef}
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@club.in"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (error) setError(null) }}
          error={error?.message}
        />
        {error?.code === 'RATE_LIMITED' && EMAIL_RE.test(email.trim()) && (
          <Link className="text-link" to={verifyUrl(email.trim().toLowerCase())}>I already have a code</Link>
        )}
        <Button type="submit" size="lg" block loading={request.isPending}>Send code</Button>
        <div className="or">or</div>
        {next === '/join' ? (
          <p className="join-code on" role="status"><span>Sign in first. We'll take you to <b>Join</b> next.</span></p>
        ) : (
          <button type="button" className="join-code" onClick={joinFirst}>
            <span>Got an auction code?</span><b>Join</b>
          </button>
        )}
      </form>
    </AuthScene>
  )
}
