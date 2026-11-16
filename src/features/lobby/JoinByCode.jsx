import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import { MINE_KEY } from './useMyAuctions'
import './lobby.css'

// Codes look like WPL-7K3Q9M: a 1-3 char prefix, a dash, 6 Crockford base32 chars.
const clean = (s) => s.toUpperCase().replace(/[^A-Z0-9-]/g, '').replace(/-{2,}/g, '-').slice(0, 20)

// Backend codes: 1-3 char prefix, dash, 6 Crockford base32 chars (no I, L, O, U).
const CODE_RE = /^[A-Z0-9]{1,3}-[0-9A-HJKMNP-TV-Z]{6}$/

// Undashed input that looks like prefix + 6 chars: the last 6 are the suffix.
function withDash(s) {
  return !s.includes('-') && s.length >= 7 && s.length <= 9 ? `${s.slice(0, -6)}-${s.slice(-6)}` : s
}

export default function JoinByCode() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  const join = useMutation({
    mutationFn: (c) => api('/auctions/join', { method: 'POST', body: { code: c } }),
    meta: { silent: true },
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: MINE_KEY })
      navigate(`/a/${encodeURIComponent(a.id)}`, { replace: true })
    },
    onError: (e) => setError(e.code === 'NOT_FOUND' ? 'No auction with that code.' : e.message),
  })

  const onChange = (e) => {
    const next = clean(e.target.value)
    // Only a multi-character jump (paste, autofill) gets the dash placed for it; typing never moves the caret.
    setCode(Math.abs(next.length - code.length) > 1 ? withDash(next) : next)
    if (error) setError('')
  }

  const submit = (e) => {
    e.preventDefault()
    const c = withDash(code)
    setCode(c)
    if (!CODE_RE.test(c)) return
    join.mutate(c)
  }

  return (
    <section className="lobby-page narrow">
      <p className="eyebrow scrim">Join</p>
      <h1 className="h-display page-title scrim">Join an auction</h1>
      <p className="dim scrim">Enter the code the admin shared with you.</p>
      <form className="join-form" onSubmit={submit} noValidate>
        <Field
          label="Auction code"
          value={code}
          onChange={onChange}
          onBlur={() => setCode(withDash(code))}
          error={error}
          placeholder="WPL-7K3Q9M"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="go"
          className="code-field"
          autoFocus
        />
        <Button type="submit" size="lg" block loading={join.isPending} disabled={!CODE_RE.test(withDash(code))}>Join auction</Button>
      </form>
      <p className="dim join-alt">Running your own? <Link to="/auctions/new" className="text-link">Create an auction</Link></p>
    </section>
  )
}
