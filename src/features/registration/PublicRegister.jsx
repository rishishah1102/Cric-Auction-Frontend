import { useState } from 'react'
import { useParams } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { formatDate, formatTime } from '../../lib/format'
import { imgUrl } from '../../lib/cloudinary'
import Ball from '../../components/atmosphere/Ball'
import Button from '../../components/ui/Button'
import AuthScene from '../auth/AuthScene'
import QuestionInput from './QuestionInput'
import { answered, toAnswer } from './registration-model'
import './registration.css'

const doneKey = (t) => `reg:${t}`
const readDone = (t) => { try { return sessionStorage.getItem(doneKey(t)) } catch { return null } }
const writeDone = (t, name) => { try { sessionStorage.setItem(doneKey(t), name) } catch { /* private mode */ } }

function closedCopy(status, expiresAt) {
  switch (status) {
    case 'expired':
      return expiresAt ? `Registration closed on ${formatDate(expiresAt)}, ${formatTime(expiresAt)}.` : 'Registration has closed.'
    case 'full': return 'Registration is full.'
    case 'started': return 'The auction has already started.'
    default: return 'This link is no longer active.'
  }
}

function Shell({ title, children, cover }) {
  return (
    <AuthScene turf={false}>
      <div className="rq-public">
        <div className="rq-hero">
          {cover ? <img className="rq-cover" src={imgUrl(cover, 176)} alt="" /> : <Ball size={56} spin />}
          {title && <h1 className="h-display">{title}</h1>}
        </div>
        {children}
      </div>
    </AuthScene>
  )
}

// Register needs the form; split out so its state starts from the loaded questions.
function RegisterForm({ token, info, onDone, onClosed }) {
  const [vals, setVals] = useState({})
  const [errors, setErrors] = useState({})
  const submit = useMutation({
    mutationFn: (answers) => api(`/register/${encodeURIComponent(token)}`, { method: 'POST', body: { answers }, auth: false }),
    meta: { silent: true },
    onSuccess: (r) => { writeDone(token, r.name); onDone(r.name) },
    onError: (e) => {
      if (e.status === 410) { onClosed(e.fields?.reason || 'invalid'); return }
      // Keys that match a question go under it; anything else becomes the banner.
      const ids = new Set(info.questions.map((q) => q.id))
      const out = {}
      const stray = []
      for (const [k, v] of Object.entries(e.fieldsFlat?.() || {})) {
        const id = k.replace(/^answers\./, '')
        if (ids.has(id)) out[id] = v
        else stray.push(v)
      }
      if (stray.length || !Object.keys(out).length) out.form = stray.length ? stray.join(' ') : e.message
      setErrors(out)
    },
  })
  const set = (id, v) => {
    setVals((s) => ({ ...s, [id]: v }))
    setErrors((e) => { const n = { ...e }; delete n[id]; delete n.form; return n })
  }
  const send = (e) => {
    e.preventDefault()
    const errs = {}
    const answers = {}
    for (const q of info.questions) {
      const a = toAnswer(q, vals[q.id])
      if (answered(a)) answers[q.id] = a
      else if (q.required) errs[q.id] = 'Please answer this.'
    }
    setErrors(errs)
    if (Object.keys(errs).length) {
      document.getElementById(`rq-${Object.keys(errs)[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    submit.mutate(answers)
  }
  return (
    <form noValidate onSubmit={send}>
      {info.expiresAt && <p className="mini">Closes {formatDate(info.expiresAt)}, {formatTime(info.expiresAt)}</p>}
      {info.questions.map((q, i) => (
        <div key={q.id} id={`rq-${q.id}`} style={{ '--st': Math.min(i, 9) }}>
          <QuestionInput q={q} value={vals[q.id]} onChange={(v) => set(q.id, v)} error={errors[q.id]} disabled={submit.isPending} />
        </div>
      ))}
      {errors.form && <p className="field-msg err" role="alert">{errors.form}</p>}
      <Button type="submit" block loading={submit.isPending}>Register</Button>
    </form>
  )
}

export default function PublicRegister() {
  const { token } = useParams()
  const [done, setDone] = useState(() => readDone(token))
  const [closed, setClosed] = useState('')
  const q = useQuery({
    queryKey: ['register', token],
    queryFn: ({ signal }) => api(`/register/${encodeURIComponent(token)}`, { signal, auth: false }),
    retry: (n, e) => e?.status !== 404 && n < 2,
    enabled: !done,
  })

  if (done) {
    return (
      <Shell title="You're in">
        <div className="rq-done">
          <p className="sub">{q.data?.auctionName ? <>You're registered for <b>{q.data.auctionName}</b>.</> : <>You're registered, <b>{done}</b>.</>}</p>
          <p className="mini">The organiser has your details. See you at the auction.</p>
        </div>
      </Shell>
    )
  }
  if (q.isPending) return <Shell title="Loading…" />
  if (q.isError) {
    const gone = q.error?.status === 404
    return (
      <Shell title={gone ? 'Link not found' : 'Something went wrong'}>
        <div className="rq-done">
          <p className="sub">{gone ? 'This link is no longer active. Ask the organiser for a new one.' : q.error.message}</p>
          {!gone && <Button variant="ghost" onClick={() => q.refetch()}>Try again</Button>}
        </div>
      </Shell>
    )
  }
  const info = q.data
  const status = closed || info.status
  return (
    <Shell title={info.auctionName} cover={info.imageUrl}>
      {status === 'open' ? (
        <>
          <p className="sub" style={{ textAlign: 'center' }}>Register as a player for this auction.</p>
          <RegisterForm token={token} info={info} onDone={setDone} onClosed={setClosed} />
        </>
      ) : (
        <div className="rq-done">
          <p className="sub">{closedCopy(status, info.expiresAt)}</p>
          <p className="mini">Contact the organiser if you still want to play.</p>
        </div>
      )}
    </Shell>
  )
}
