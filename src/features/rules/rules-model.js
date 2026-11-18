import { formatCr } from '../../lib/format'

export const KINDS = [{ value: 'fantasy', label: 'IPL' }, { value: 'local', label: 'Local' }]
export const KIND_LABEL = { fantasy: 'IPL', local: 'Local' }
// Only IPL auctions have overseas players; local auctions have no overseas cap.
export const hasOverseas = (kind) => kind !== 'local'
export const MODES = [{ value: 'owners', label: 'Owners live' }, { value: 'auctioneer', label: 'Admin records' }, { value: 'both', label: 'Both' }]
export const MODE_LABEL = { owners: 'Owners live', auctioneer: 'Admin records', both: 'Both' }
export const MODE_HINT = {
  owners: 'Team owners place bids themselves from their phones.',
  auctioneer: 'Only admins record bids, tapping the team that bid. For in-room auctions.',
  both: 'Owners bid from their phones and admins can record bids too.',
}

// Matches DefaultRules() in the backend, in crore. upTo "" on the last tier = no limit.
export const DEFAULT_TIERS = [
  { upTo: '1', step: '0.05' },
  { upTo: '2', step: '0.1' },
  { upTo: '5', step: '0.2' },
  { upTo: '', step: '0.25' },
]

export const RULE_DEFAULTS = {
  purse: 120, basePrice: 0.2, squadMin: 18, squadMax: 25, overseasMax: 8,
  bidMode: 'owners', tiers: DEFAULT_TIERS,
}

export const CR_RE = /^\d{1,12}(\.\d{1,2})?$/
export const round2 = (n) => Math.round(n * 100) / 100

// Summary text for a tier value typed with either decimal separator.
export const crText = (v) => formatCr(typeof v === 'string' ? v.replace(',', '.') : v)

export const purseCopy = (need) => `Purse must cover ${formatCr(need)}: base price × minimum squad.`

// Accepts a comma as the decimal separator.
export function toCr(s, key, errs) {
  const t = String(s).trim().replace(',', '.')
  if (!CR_RE.test(t)) {
    errs[key] = 'Enter an amount in Cr with up to 2 decimals.'
    return null
  }
  return round2(Number(t))
}

// Form state from a server rules object (the last band has no limit).
export function rulesToForm(r) {
  const inc = r.increments?.length ? r.increments : null
  return {
    purse: Number(r.purse), basePrice: Number(r.basePrice),
    squadMin: r.squadMin, squadMax: r.squadMax, overseasMax: r.overseasMax,
    bidMode: r.bidMode,
    tiers: inc
      ? inc.map((t, i) => ({ upTo: i === inc.length - 1 ? '' : String(Number(t.upTo)), step: String(Number(t.step)) }))
      : DEFAULT_TIERS,
  }
}

// Parses the rule fields of a form into the request body shape; problems go into errs.
export function buildRules(f, errs) {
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
  return {
    purse: round2(f.purse), basePrice: round2(f.basePrice),
    squadMin: f.squadMin, squadMax: f.squadMax, overseasMax: f.overseasMax,
    bidMode: f.bidMode, increments,
  }
}

// Server field errors, with the purse message rewritten in friendly terms.
export function friendlyRuleErrors(flat, f) {
  if (/basePrice x squadMin/.test(flat['rules.purse'] || '')) {
    flat['rules.purse'] = purseCopy(round2(f.basePrice * f.squadMin))
  }
  return flat
}
