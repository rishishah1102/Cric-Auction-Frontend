export const ROUND_STATUS = { open: ['Open', 'ok'], locked: ['Locked', 'warn'], scored: ['Scored', 'muted'] }
export const SOURCE_PILL = { cricbuzz: ['Cricbuzz', 'ok'], manual: ['Manual', 'muted'], mixed: ['Mixed', 'warn'] }
export const FIXTURE_STATUS = { scheduled: ['Scheduled', 'muted'], scored: ['Scored', 'ok'] }

const wd = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const hm = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

// 'Locks Sat 23:59' in the viewer's time zone.
export function lockLabel(locksAt) {
  const d = new Date(locksAt)
  if (Number.isNaN(d.getTime())) return 'Lock time not set'
  return `Locks ${wd.format(d)} ${hm.format(d)}`
}

// The round's status as the viewer sees it right now: a round whose lock passed since the
// last fetch shows as locked without waiting for the refetch.
export function liveStatus(round, now = Date.now()) {
  if (round.status === 'open' && (round.frozenAt || new Date(round.locksAt).getTime() <= now)) return 'locked'
  return round.status
}

// First round by number that is still open.
export function nextOpenRound(rounds, now = Date.now()) {
  return [...(rounds || [])].sort((a, b) => a.number - b.number).find((r) => liveStatus(r, now) === 'open') || null
}

// datetime-local value -> ISO string (the browser reads it in the viewer's zone).
export function localToIso(v) {
  const d = new Date(v)
  return v && !Number.isNaN(d.getTime()) ? d.toISOString() : ''
}
