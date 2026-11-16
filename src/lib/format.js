export function formatCr(n) {
  if (n === null || n === undefined || n === '' || !Number.isFinite(Number(n))) return '—'
  return '₹' + (Math.round(Number(n) * 100) / 100).toFixed(2) + ' Cr'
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
