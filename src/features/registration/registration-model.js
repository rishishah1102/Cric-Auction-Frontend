// Registration form model shared by the builder, the public page and the player drawer.

export const QTYPES = [
  { value: 'text', label: 'Short text' },
  { value: 'longtext', label: 'Paragraph' },
  { value: 'number', label: 'Number' },
  { value: 'choice', label: 'Single choice' },
  { value: 'multi', label: 'Multiple choice' },
  { value: 'date', label: 'Date' },
  { value: 'phone', label: 'Phone' },
  // Built in (always third, required); never offered as a new question.
  { value: 'role', label: 'Playing role', once: true, hidden: true },
  { value: 'photo', label: 'Photo', once: true },
]
export const BUILTIN = new Set(['name', 'email', 'role', 'photo'])
// Always asked, in this order, at the top of every form.
export const LOCKED = new Set(['name', 'email', 'role'])
export const typeLabel = (t) => ({ name: 'Name', email: 'Email' }[t] || QTYPES.find((q) => q.value === t)?.label || t)
export const hasOptions = (t) => t === 'choice' || t === 'multi'
export const ROLE_OPTIONS = ['Wicket-keeper', 'Batter', 'All-rounder', 'Bowler']

export const LIMITS = { questions: 30, label: 120, help: 200, options: [2, 20], option: 60 }

let seq = 0
export function newQuestion(type) {
  seq += 1
  const label = { role: 'Playing role', photo: 'Photo' }[type] || ''
  return {
    id: '', key: `new-${Date.now()}-${seq}`, type, label, help: '', required: false,
    options: type === 'role' ? ROLE_OPTIONS : hasOptions(type) ? ['', ''] : undefined,
  }
}

// Client-side checks mirroring the server; returns { "<index>.<field>": msg }.
export function formErrors(qs) {
  const errs = {}
  qs.forEach((q, i) => {
    const label = q.label.trim()
    if (!label) errs[`${i}.label`] = 'Give this question a label.'
    else if (label.length > LIMITS.label) errs[`${i}.label`] = `Keep it to ${LIMITS.label} characters.`
    if ((q.help || '').length > LIMITS.help) errs[`${i}.help`] = `Keep help to ${LIMITS.help} characters.`
    if (hasOptions(q.type)) {
      const opts = (q.options || []).map((o) => o.trim())
      const [lo, hi] = LIMITS.options
      const lower = opts.map((o) => o.toLowerCase())
      if (opts.length < lo || opts.length > hi) errs[`${i}.options`] = `Add ${lo} to ${hi} options.`
      else if (opts.some((o) => !o)) errs[`${i}.options`] = 'Fill in every option, or remove the empty ones.'
      else if (opts.some((o) => o.length > LIMITS.option)) errs[`${i}.options`] = `Keep options to ${LIMITS.option} characters.`
      else if (new Set(lower).size !== lower.length) errs[`${i}.options`] = 'Options must be different.'
    }
  })
  return errs
}

// Server field keys questions.<i>.<field> -> builder keys <i>.<field>.
export function mapFormServerErrors(flat) {
  const out = {}
  for (const [k, v] of Object.entries(flat)) out[k.replace(/^questions\./, '')] = v
  return out
}

export const registerUrl = (token) => `${window.location.origin}/r/${token}`
export const regKey = (auctionId) => ['auction', auctionId, 'registration']

export const LINK_STATUS = {
  open: ['Open', 'ok'],
  off: ['Off', 'muted'],
  expired: ['Expired', 'warn'],
  full: ['Full', 'warn'],
  started: ['Closed: auction started', 'muted'],
  none: ['No link yet', 'muted'],
}

// An answer that counts as given.
export const answered = (v) => !(v == null || v === '' || (Array.isArray(v) && v.length === 0))

// The answer to send for q, from the input's raw value.
export function toAnswer(q, v) {
  if (q.type === 'number') {
    const s = String(v ?? '').trim()
    return s === '' ? null : Number.isFinite(Number(s)) ? Number(s) : s
  }
  if (q.type === 'multi') return Array.isArray(v) ? v : []
  return typeof v === 'string' ? v.trim() : v ?? null
}
