import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { uploadImage } from '../../lib/cloudinary'
import { useAuth, ME_KEY } from '../auth/auth-context'
import { useToast } from '../../components/ui/toast-context'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import Field from '../../components/ui/Field'
import Icon from '../../components/ui/Icon'
import Segmented from '../../components/ui/Segmented'
import CardPreview from './CardPreview'
import { BOWLING, HANDS, ORDERS, ROLES } from './options'
import './profile.css'

const MOBILE_RE = /^[0-9+ -]{7,16}$/
const FIELD_KEYS = { 'profile.role': 'role', 'profile.battingHand': 'battingHand', 'profile.battingOrder': 'battingOrder', 'profile.bowlingType': 'bowlingType' }

function fromUser(u) {
  const p = u?.profile || {}
  return {
    name: u?.name || '',
    mobile: u?.mobile || '',
    photoUrl: u?.photoUrl || '',
    role: p.role || '',
    battingHand: p.battingHand || '',
    battingOrder: p.battingOrder || '',
    bowlingType: p.bowlingType || '',
  }
}

function validate(f) {
  const e = {}
  const name = f.name.trim()
  if (!name) e.name = 'Enter your name.'
  else if (name.length > 80) e.name = 'Keep it under 80 characters.'
  if (!f.role) e.role = 'Pick your playing role.'
  if (f.mobile.trim() && !MOBILE_RE.test(f.mobile.trim())) e.mobile = 'Use 7 to 16 digits, spaces, + or -.'
  return e
}

// Shared by onboarding (/onboarding) and the profile page (/me).
export default function CardEditor({ title, badge, submitLabel = 'Save card', onSaved, children }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const { show } = useToast()
  const [form, setForm] = useState(() => fromUser(user))
  const [errors, setErrors] = useState({})
  const [flip, setFlip] = useState(0)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  const save = useMutation({
    mutationFn: (body) => api('/me', { method: 'PATCH', body }),
    meta: { silent: true },
  })

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    setErrors((x) => ({ ...x, photoUrl: undefined }))
    try {
      set('photoUrl')(await uploadImage(file))
    } catch (err) {
      setErrors((x) => ({ ...x, photoUrl: err.message }))
    } finally {
      setUploading(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    const errs = validate(form)
    setErrors(errs)
    if (Object.keys(errs).length) {
      const el = document.querySelector(`[data-field="${Object.keys(errs)[0]}"]`)
      ;(el?.matches('input,button') ? el : el?.querySelector('input,button'))?.focus()
      return
    }
    const body = {
      name: form.name.trim(),
      photoUrl: form.photoUrl,
      profile: {
        role: form.role,
        battingHand: form.battingHand,
        battingOrder: form.battingOrder,
        bowlingType: form.bowlingType,
      },
    }
    // The server rejects an empty mobile, so only send one that was entered.
    if (form.mobile.trim()) body.mobile = form.mobile.trim()
    save.mutate(body, {
      onSuccess: (u) => {
        qc.setQueryData(ME_KEY, u)
        setForm(fromUser(u))
        setFlip((n) => n + 1)
        onSaved?.(u)
      },
      onError: (err) => {
        const flat = err.fieldsFlat?.() || {}
        const mapped = {}
        for (const [k, v] of Object.entries(flat)) mapped[FIELD_KEYS[k] || k] = v.charAt(0).toUpperCase() + v.slice(1) + '.'
        if (Object.keys(mapped).length) setErrors(mapped)
        else show({ tone: 'error', title: err.message, requestId: err.requestId })
      },
    })
  }

  return (
    <form className="prof" onSubmit={submit} noValidate>
      <div className="top-bar prof-top">
        <h1 className="tb-title scrim">{title}</h1>
        {badge && <span className="pill warn">{badge}</span>}
      </div>

      <div className="prof-grid">
        <div className="prof-card">
          <CardPreview card={form} flip={flip} />
          <div className="photo-row" data-field="photoUrl">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
            <Button variant="ghost" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
              <Icon name="camera" size={16} />{form.photoUrl ? 'Change photo' : 'Add photo'}
            </Button>
            {form.photoUrl && <button type="button" className="text-link" onClick={() => set('photoUrl')('')}>Remove</button>}
          </div>
          {errors.photoUrl && <p className="field-msg err" role="alert">{errors.photoUrl}</p>}
        </div>

        <div className="prof-form">
          <Field label="Name" name="name" autoComplete="name" value={form.name} maxLength={80}
            onChange={(e) => set('name')(e.target.value)} error={errors.name} data-field="name" />
          <Field label="Mobile (optional)" name="mobile" type="tel" autoComplete="tel" inputMode="tel" value={form.mobile}
            onChange={(e) => set('mobile')(e.target.value)} error={errors.mobile} data-field="mobile" />

          <div className="group" data-field="role">
            <span className="field-label">Playing role</span>
            <Segmented label="Playing role" options={ROLES} value={form.role} onChange={set('role')} />
            {errors.role && <p className="field-msg err">{errors.role}</p>}
          </div>
          <div className="group-pair">
            <div className="group">
              <span className="field-label">Batting hand</span>
              <Segmented label="Batting hand" options={HANDS} value={form.battingHand} onChange={set('battingHand')} />
              {errors.battingHand && <p className="field-msg err">{errors.battingHand}</p>}
            </div>
            <div className="group">
              <span className="field-label">Batting order</span>
              <Segmented label="Batting order" options={ORDERS} value={form.battingOrder} onChange={set('battingOrder')} />
              {errors.battingOrder && <p className="field-msg err">{errors.battingOrder}</p>}
            </div>
          </div>
          <div className="group" role="group" aria-label="Bowling style">
            <span className="field-label">Bowling style</span>
            <div className="chips">
              {BOWLING.map((o) => (
                <Chip key={o.value} on={form.bowlingType === o.value}
                  onClick={() => set('bowlingType')(form.bowlingType === o.value ? '' : o.value)}>{o.label}</Chip>
              ))}
            </div>
            {errors.bowlingType && <p className="field-msg err">{errors.bowlingType}</p>}
          </div>

          <Button type="submit" size="lg" block loading={save.isPending} disabled={uploading}>{submitLabel}</Button>
          {children}
        </div>
      </div>
    </form>
  )
}
