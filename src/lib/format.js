// Money units an auction can count in. IPL auctions are always in crore.
export const UNITS = [
  { value: 'cr', label: 'Cr', name: 'Crore' },
  { value: 'l', label: 'L', name: 'Lakh' },
  { value: 'k', label: 'K', name: 'Thousand' },
]
export const unitSuffix = (u) => UNITS.find((x) => x.value === u)?.label || 'Cr'

// The open auction's unit. The workspace sets it as the auction loads, so every
// amount on its pages reads in that unit without threading it through props.
let currentUnit = 'cr'
export function setMoneyUnit(u) { currentUnit = u || 'cr' }
export const moneyUnit = () => currentUnit

export function formatCr(n, unit = currentUnit) {
  if (n === null || n === undefined || n === '' || !Number.isFinite(Number(n))) return '—'
  return '₹' + (Math.round(Number(n) * 100) / 100).toFixed(2) + ' ' + unitSuffix(unit)
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })

function toDate(d) {
  if (!d) return null
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? null : dt
}

export function formatDate(d) {
  const dt = toDate(d)
  if (!dt) return '—'
  // en-GB gives "Sat 22 Nov" (some engines add a comma)
  return dateFmt.format(dt).replace(',', '')
}

export function formatTime(d) {
  const dt = toDate(d)
  if (!dt) return '—'
  return timeFmt.format(dt).replace(/\s?(am|pm)/i, (_, m) => ' ' + m.toUpperCase())
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  const a = parts[0][0]
  const b = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (a + b).toUpperCase()
}

// "just now", "5 min ago", "2 hr ago", "3 days ago", then a short date.
export function formatRelative(d, now = Date.now()) {
  const dt = toDate(d)
  if (!dt) return ''
  const sec = Math.round((now - dt.getTime()) / 1000)
  if (sec < 45) return 'just now'
  const min = Math.round(sec / 60)
  if (min < 60) return `${min} min ago`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr} hr ago`
  const day = Math.round(hr / 24)
  if (day < 7) return `${day} ${day === 1 ? 'day' : 'days'} ago`
  return formatDate(dt)
}

// Value for <input type="datetime-local"> in the viewer's time zone.
export function toLocalInput(d) {
  const dt = toDate(d)
  if (!dt) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}T${p(dt.getHours())}:${p(dt.getMinutes())}`
}
