import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { uploadImage } from '../../lib/cloudinary'
import { formatCr } from '../../lib/format'
import Button from '../../components/ui/Button'
import Field from '../../components/ui/Field'
import Icon from '../../components/ui/Icon'
import Segmented from '../../components/ui/Segmented'
import Slider from '../../components/ui/Slider'
import Stepper from '../../components/ui/Stepper'
import { MINE_KEY } from './useMyAuctions'
import './lobby.css'

const STEPS = ['Basics', 'Budget & squad', 'Bidding', 'Review']
const KINDS = [{ value: 'fantasy', label: 'Fantasy' }, { value: 'local', label: 'Local' }]
const MODES = [{ value: 'owners', label: 'Owners live' }, { value: 'auctioneer', label: 'Auctioneer' }, { value: 'both', label: 'Both' }]
const MODE_LABEL = { owners: 'Owners live', auctioneer: 'Auctioneer', both: 'Both' }
const MODE_HINT = {
  owners: 'Team owners place bids themselves from their phones.',
  auctioneer: 'Only the auctioneer records bids, for in-room auctions.',
  both: 'Owners can bid live and the auctioneer can record bids too.',
}

// Matches DefaultRules() in the backend, in crore. upTo "" on the last tier = no limit.
const DEFAULT_TIERS = [
  { upTo: '1', step: '0.05' },
  { upTo: '2', step: '0.1' },
  { upTo: '5', step: '0.2' },
  { upTo: '', step: '0.25' },
]

const CR_RE = /^\d{1,12}(\.\d{1,2})?$/
const round2 = (n) => Math.round(n * 100) / 100

function stepOfField(key) {
  if (/^rules\.(increments|bidMode)/.test(key)) return 2
  if (key.startsWith('rules.')) return 1
  return 0
}

// Accepts a comma as the decimal separator.
// Summary text for a tier value typed with either decimal separator.
const crText = (v) => formatCr(typeof v === 'string' ? v.replace(',', '.') : v)

function toCr(s, key, errs) {
  const t = String(s).trim().replace(',', '.')
  if (!CR_RE.test(t)) {
    errs[key] = 'Enter an amount in Cr with up to 2 decimals.'
    return null
  }
  return round2(Number(t))
}

const purseCopy = (need) => `Purse must cover ${formatCr(need)}: base price × minimum squad.`

export default function CreateAuction() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const fileRef = useRef(null)
  const [step, setStep] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [errors, setErrors] = useState({})
  const [f, setF] = useState({
    name: '', imageUrl: '', kind: 'fantasy', when: '',
    purse: 120, basePrice: 0.2, squadMin: 18, squadMax: 25, overseasMax: 8,
    bidMode: 'owners', tiers: DEFAULT_TIERS,
  })

  const set = (patch, ...clear) => {
    setF((p) => ({ ...p, ...patch }))
    setErrors((e) => {
      const keys = clear.length ? clear : Object.keys(patch)
      if (!keys.some((k) => e[k])) return e
      const n = { ...e }
      keys.forEach((k) => delete n[k])
      return n
    })
  }
  const setTier = (i, patch) => {
    set({ tiers: f.tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)) }, 'tiers', ...Object.keys(errors).filter((k) => k.startsWith('rules.increments')))
  }

  const create = useMutation({
    mutationFn: (body) => api('/auctions', { method: 'POST', body }),
    meta: { silent: true },
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: MINE_KEY })
      navigate(`/a/${encodeURIComponent(a.id)}`, { replace: true })
    },
    onError: (e) => {
      const flat = e.fieldsFlat()
      if (/basePrice x squadMin/.test(flat['rules.purse'] || '')) {
        flat['rules.purse'] = purseCopy(round2(f.basePrice * f.squadMin))
      }
      const keys = Object.keys(flat)
      if (keys.length) {
        setErrors(flat)
        setStep(Math.min(...keys.map(stepOfField)))
      } else {
        setErrors({ form: e.message })
      }
    },
  })

  const pickImage = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    setErrors((x) => ({ ...x, imageUrl: undefined }))
    try {
      set({ imageUrl: await uploadImage(file) })
    } catch (err) {
      setErrors((x) => ({ ...x, imageUrl: err.message }))
    } finally {
      setUploading(false)
    }
  }

  // Parses the form into the request body; errs collects client-side problems.
  const build = () => {
    const errs = {}
    const name = f.name.trim()
    if (name.length < 2) errs.name = 'Give your auction a name of at least 2 characters.'
    else if (name.length > 60) errs.name = 'Keep it to 60 characters or fewer.'
    let prev = 0
    const increments = f.tiers.map((t, i) => {
      const k = `rules.increments[${i}]`
      const last = i === f.tiers.length - 1
      const stepV = toCr(t.step, `${k}.step`, errs)
      if (stepV !== null && stepV <= 0) errs[`${k}.step`] = 'Step must be greater than 0.'
      let upTo = 0
      if (!last) {
        const v = toCr(t.upTo, `${k}.upTo`, errs)
        if (v !== null) {
          if (v <= prev) errs[`${k}.upTo`] = 'Must be greater than the previous band.'
          else prev = v
          upTo = v
        }
      }
      return { upTo, step: stepV ?? 0 }
    })
    if (f.basePrice * f.squadMin > f.purse + 1e-9) errs['rules.purse'] = purseCopy(round2(f.basePrice * f.squadMin))
    let scheduledAt = null
    if (f.when) {
      const d = new Date(f.when)
      if (Number.isNaN(d.getTime())) errs.scheduledAt = 'Pick a valid date and time.'
      else scheduledAt = d.toISOString()
    }
    const body = {
      name, imageUrl: f.imageUrl, kind: f.kind, scheduledAt,
      rules: {
        purse: round2(f.purse), basePrice: round2(f.basePrice),
        squadMin: f.squadMin, squadMax: f.squadMax, overseasMax: f.overseasMax,
        bidMode: f.bidMode, increments,
      },
    }
    return { body, errs }
  }

  const next = () => {
    const { errs } = build()
    const mine = Object.fromEntries(Object.entries(errs).filter(([k]) => stepOfField(k) === step))
    // Keep errors that belong to other steps; replace this step's.
    setErrors((e) => ({ ...Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'form' && stepOfField(k) !== step)), ...mine }))
    if (Object.keys(mine).length) return
    setStep((s) => s + 1)
  }

  const submit = () => {
    const { body, errs } = build()
    const keys = Object.keys(errs)
    if (keys.length) {
      setErrors(errs)
      setStep(Math.min(...keys.map(stepOfField)))
      return
    }
    setErrors({})
    create.mutate(body)
  }

  const err = (k) => (stepOfField(k) === step ? errors[k] : undefined)
  const addTier = () => {
    const tiers = f.tiers.slice()
    const prev = Number(tiers[tiers.length - 2]?.upTo) || 0
    tiers.splice(tiers.length - 1, 0, { upTo: String(round2(prev + 1)), step: tiers[tiers.length - 1].step })
    set({ tiers })
  }
  const removeTier = (i) => set({ tiers: f.tiers.filter((_, j) => j !== i) })
  const incErrs = Object.keys(errors).filter((k) => k.startsWith('rules.increments') && errors[k])

  return (
    <section className="lobby-page narrow wiz">
      <p className="eyebrow scrim">Step {step + 1} of 4</p>
      <div className="wz-prog" role="progressbar" aria-label="Wizard progress" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}>
        {STEPS.map((s, i) => <i key={s} className={i < step ? 'done' : i === step ? 'cur' : ''} />)}
      </div>
      <h1 className="h-display wz-title scrim">{STEPS[step]}</h1>

      <form className="wz-form" noValidate onSubmit={(e) => { e.preventDefault(); if (step < 3) next(); else submit() }}>
      {errors.form && <p className="field-msg err wz-form-err" role="alert">{errors.form}</p>}

      {step === 0 && (
        <div className="wz-body">
          <Field label="Auction name" value={f.name} maxLength={60} placeholder="Weekend Premier League" onChange={(e) => set({ name: e.target.value })} error={err('name')} autoFocus />
          <div className="group">
            <span className="field-label">Kind</span>
            <Segmented label="Kind" options={KINDS} value={f.kind} onChange={(kind) => set({ kind })} />
            {err('kind') && <p className="field-msg err">{err('kind')}</p>}
            <p className="field-msg">{f.kind === 'fantasy' ? 'Fantasy: a pool of players, teams built by owners.' : 'Local: your own club or friends, players and teams you set up.'}</p>
          </div>
          <Field label="Date and time (optional)" type="datetime-local" value={f.when} onChange={(e) => set({ when: e.target.value }, 'scheduledAt', 'when')} error={err('scheduledAt')} />
          <div className="group">
            <span className="field-label">Cover image (optional)</span>
            <div className="photo-row">
              {f.imageUrl ? <img className="wz-img" src={f.imageUrl} alt="" /> : <span className="wz-img blank" aria-hidden="true"><Icon name="camera" /></span>}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickImage} />
              <Button variant="ghost" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} />{f.imageUrl ? 'Change' : 'Upload'}</Button>
              {f.imageUrl && <button type="button" className="text-link" onClick={() => set({ imageUrl: '' })}>Remove</button>}
            </div>
            {err('imageUrl') && <p className="field-msg err">{err('imageUrl')}</p>}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="wz-body">
          <div className={`glass rule${err('rules.purse') ? ' bad' : ''}`}>
            <div className="r-top"><span>Team purse</span><b className="num">{formatCr(f.purse)}</b></div>
            <Slider label="Team purse" min={50} max={200} step={0.5} value={f.purse} onChange={(purse) => set({ purse }, 'rules.purse')} format={formatCr} />
            <div className="r-ticks num"><span>₹50</span><span>₹125</span><span>₹200 Cr</span></div>
            {err('rules.purse') && <p className="field-msg err" role="alert">{err('rules.purse')}</p>}
          </div>
          <div className={`glass rule${err('rules.basePrice') ? ' bad' : ''}`}>
            <span className="r-l">Base price</span>
            <Stepper label="Base price" value={f.basePrice} min={0.05} max={25} step={0.05} onChange={(basePrice) => set({ basePrice }, 'rules.basePrice', 'rules.purse')} />
            {err('rules.basePrice') && <p className="field-msg err" role="alert">{err('rules.basePrice')}</p>}
          </div>
          <div className="rule-row">
            <div className={`glass rule${err('rules.squadMin') ? ' bad' : ''}`}>
              <span className="r-l">Squad min</span>
              <Stepper label="Squad minimum" value={f.squadMin} min={1} max={50} format={String}
                onChange={(squadMin) => set({ squadMin, squadMax: Math.max(f.squadMax, squadMin) }, 'rules.squadMin', 'rules.squadMax', 'rules.purse')} />
              {err('rules.squadMin') && <p className="field-msg err" role="alert">{err('rules.squadMin')}</p>}
            </div>
            <div className={`glass rule${err('rules.squadMax') ? ' bad' : ''}`}>
              <span className="r-l">Squad max</span>
              <Stepper label="Squad maximum" value={f.squadMax} min={f.squadMin} max={50} format={String}
                onChange={(squadMax) => set({ squadMax, overseasMax: Math.min(f.overseasMax, squadMax) }, 'rules.squadMax', 'rules.overseasMax')} />
              {err('rules.squadMax') && <p className="field-msg err" role="alert">{err('rules.squadMax')}</p>}
            </div>
          </div>
          <div className={`glass rule${err('rules.overseasMax') ? ' bad' : ''}`}>
            <span className="r-l">Overseas players per squad (max)</span>
            <Stepper label="Overseas cap" value={f.overseasMax} min={0} max={f.squadMax} format={String} onChange={(overseasMax) => set({ overseasMax }, 'rules.overseasMax')} />
            {err('rules.overseasMax') && <p className="field-msg err" role="alert">{err('rules.overseasMax')}</p>}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="wz-body">
          <div className="group">
            <span className="field-label">Who bids</span>
            <Segmented label="Bid mode" options={MODES} value={f.bidMode} onChange={(bidMode) => set({ bidMode }, 'rules.bidMode')} />
            <p className={err('rules.bidMode') ? 'field-msg err' : 'field-msg'}>{err('rules.bidMode') || MODE_HINT[f.bidMode]}</p>
          </div>
          <div className="group">
            <span className="field-label">Bid increments</span>
            <p className="field-msg">Each bid moves up by the step of the band the current price is in.</p>
            <ul className="tiers">
              {f.tiers.map((t, i) => {
                const last = i === f.tiers.length - 1
                return (
                  <li key={i} className="tier">
                    {last
                      ? <Field label={`Band ${i + 1} up to`} value="No limit" disabled readOnly />
                      : <Field label={`Band ${i + 1} up to (Cr)`} inputMode="decimal" value={t.upTo} onChange={(e) => setTier(i, { upTo: e.target.value })} error={err(`rules.increments[${i}].upTo`)} />}
                    <Field label="Step (Cr)" inputMode="decimal" value={t.step} onChange={(e) => setTier(i, { step: e.target.value })} error={err(`rules.increments[${i}].step`)} />
                    {f.tiers.length > 1 && !last
                      ? <button type="button" className="step-btn tier-rm" aria-label={`Remove band ${i + 1}`} onClick={() => removeTier(i)}>&#215;</button>
                      : <span className="tier-rm" aria-hidden="true" />}
                  </li>
                )
              })}
            </ul>
            {err('rules.increments') && <p className="field-msg err" role="alert">{err('rules.increments')}</p>}
            {incErrs.length > 0 && <p className="field-msg err" role="alert">Fix the highlighted bands.</p>}
            <Button variant="ghost" size="sm" onClick={addTier} disabled={f.tiers.length >= 8}><Icon name="plus" size={16} />Add band</Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="wz-body">
          <dl className="glass review">
            <div><dt>Name</dt><dd className="ellipsis" title={f.name}>{f.name.trim()}</dd></div>
            <div><dt>Kind</dt><dd>{f.kind === 'fantasy' ? 'Fantasy' : 'Local'}</dd></div>
            <div><dt>When</dt><dd>{f.when ? new Date(f.when).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not scheduled'}</dd></div>
            <div><dt>Purse</dt><dd className="num">{formatCr(f.purse)}</dd></div>
            <div><dt>Base price</dt><dd className="num">{formatCr(f.basePrice)}</dd></div>
            <div><dt>Squad</dt><dd className="num">{f.squadMin} to {f.squadMax}</dd></div>
            <div><dt>Overseas cap</dt><dd className="num">{f.overseasMax}</dd></div>
            <div><dt>Bid mode</dt><dd>{MODE_LABEL[f.bidMode]}</dd></div>
            <div><dt>Increments</dt><dd className="num">{f.tiers.map((t, i) => `${i === f.tiers.length - 1 ? `Above ${crText(f.tiers[i - 1]?.upTo || 0)}` : `Up to ${crText(t.upTo)}`}: ${crText(t.step)}`).join(' · ')}</dd></div>
          </dl>
        </div>
      )}

      <div className="wz-foot">
        {step > 0
          ? <Button variant="ghost" onClick={() => setStep(step - 1)}>Back</Button>
          : <Button variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>}
        {step < 3
          ? <Button type="submit">Next</Button>
          : <Button type="submit" loading={create.isPending}>Create auction</Button>}
      </div>
      </form>
    </section>
  )
}
