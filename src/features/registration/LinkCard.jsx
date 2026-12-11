import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { formatDate, formatTime, toLocalInput } from '../../lib/format'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Pill from '../../components/ui/Pill'
import Sheet from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toast-context'
import { LINK_STATUS, regKey, registerUrl } from './registration-model'

const inAWeek = () => toLocalInput(new Date(Date.now() + 7 * 864e5))

export default function LinkCard({ auctionId, auctionName, link }) {
  const qc = useQueryClient()
  const { show } = useToast()
  const base = `/auctions/${encodeURIComponent(auctionId)}/registration/link`
  const [when, setWhen] = useState(() => (link?.expiresAt ? toLocalInput(link.expiresAt) : inAWeek()))
  const [cap, setCap] = useState(() => String(link?.cap || 200))
  const [errors, setErrors] = useState({})
  const [rotating, setRotating] = useState(false)

  const done = (title) => (v) => {
    qc.setQueryData(regKey(auctionId), (old) => ({ ...old, link: v }))
    setErrors({})
    show({ tone: 'ok', title })
  }
  const fail = (e) => {
    const f = e.fieldsFlat?.() || {}
    setErrors(Object.keys(f).length ? f : { form: e.message })
  }
  const put = useMutation({
    mutationFn: (body) => api(base, { method: 'PUT', body }),
    meta: { silent: true },
    onError: fail,
  })
  const rotate = useMutation({
    mutationFn: () => api(`${base}/rotate`, { method: 'POST' }),
    meta: { silent: true },
    onSuccess: (v) => { setRotating(false); done('New link made. The old one no longer works.')(v) },
    onError: (e) => { setRotating(false); fail(e) },
  })

  const send = (enabled, title) => {
    const errs = {}
    const d = new Date(when)
    if (!when || Number.isNaN(d.getTime())) errs.expiresAt = 'Pick when registration closes.'
    else if (enabled && d.getTime() <= Date.now()) errs.expiresAt = 'Pick a time in the future.'
    const n = Number(cap)
    if (!Number.isInteger(n) || n < 1 || n > 1000) errs.cap = 'Between 1 and 1000.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    put.mutate({ enabled, expiresAt: d.toISOString(), cap: n }, { onSuccess: done(title) })
  }

  const fields = (
    <div className="ps-grid">
      <Field label="Closes on" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} error={errors.expiresAt} />
      <Field label="Max registrations" inputMode="numeric" value={cap} onChange={(e) => setCap(e.target.value)} error={errors.cap} />
    </div>
  )

  if (!link?.token) {
    return (
      <section className="ws-block rq-link">
        <h2 className="card-h">Registration link</h2>
        <p className="mini">Share one link, for example in your WhatsApp group. Anyone with it can register until it closes.</p>
        {errors.form && <p className="field-msg err" role="alert">{errors.form}</p>}
        {fields}
        <Button loading={put.isPending} onClick={() => send(true, 'Registration link is live.')}>Create link</Button>
      </section>
    )
  }

  const url = registerUrl(link.token)
  const [label, tone] = LINK_STATUS[link.status] || LINK_STATUS.none
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      show({ tone: 'ok', title: 'Link copied.' })
    } catch {
      show({ tone: 'warn', title: 'Could not copy. Select the link and copy it.' })
    }
  }
  const wa = `https://wa.me/?text=${encodeURIComponent(`Register for ${auctionName}: ${url}`)}`
  const savedWhen = link.expiresAt ? toLocalInput(link.expiresAt) : ''
  const changed = when !== savedWhen || cap !== String(link.cap)
  return (
    <section className="ws-block rq-link">
      <div className="rq-bar">
        <h2 className="card-h">Registration link</h2>
        <Pill tone={tone}>{label}</Pill>
      </div>
      <p className="mini num">{link.count} of {link.cap} registered{link.expiresAt && ` · closes ${formatDate(link.expiresAt)}, ${formatTime(link.expiresAt)}`}</p>
      <div className="rq-url">
        <input className="field-input" readOnly value={url} aria-label="Registration link" onFocus={(e) => e.target.select()} />
        <Button variant="ghost" size="sm" onClick={copy}>Copy</Button>
      </div>
      <div className="rq-actions">
        <a className="btn ghost sm" href={wa} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        {link.enabled
          ? <Button variant="ghost" size="sm" loading={put.isPending} onClick={() => send(false, 'Registration link turned off.')}>Turn off</Button>
          : <Button size="sm" loading={put.isPending} onClick={() => send(true, 'Registration link turned on.')}>Turn on</Button>}
        <button type="button" className="text-link" onClick={() => setRotating(true)}>Make a new link</button>
      </div>
      {errors.form && <p className="field-msg err" role="alert">{errors.form}</p>}
      {fields}
      {changed && <Button size="sm" loading={put.isPending} onClick={() => send(link.enabled, 'Link settings saved.')}>Save link settings</Button>}
      <Sheet open={rotating} onClose={() => setRotating(false)} title="Make a new link?">
        <div className="ws-form">
          <p>The current link stops working straight away. Anyone who has it will need the new one.</p>
          <div className="ws-form-foot">
            <Button variant="ghost" data-autofocus onClick={() => setRotating(false)}>Keep current link</Button>
            <Button variant="danger" loading={rotate.isPending} onClick={() => rotate.mutate()}>Make new link</Button>
          </div>
        </div>
      </Sheet>
    </section>
  )
}
