// Bid arithmetic in integer hundredths of a crore (the backend's money.Cr).

// 0.25 -> 25. Rounds away float noise (0.1 + 0.2 -> 30).
export function toCents(n) {
  const v = Number(n)
  return Number.isFinite(v) ? Math.round(v * 100) : 0
}

// 25 -> 0.25: a number with at most 2 decimals, safe to send as a bid amount.
export function fromCents(c) {
  return Math.round(c) / 100
}

// Step for the next bid above topCents: the first band with upTo 0 (no limit)
// or top < upTo, strictly; past every band, the last band's step. Mirrors
// backend live.StepFor (fallback 0.05 Cr when no bands are set).
export function stepFor(increments, topCents) {
  const incs = increments || []
  for (const b of incs) {
    const upTo = toCents(b.upTo)
    if (upTo === 0 || topCents < upTo) return toCents(b.step)
  }
  return incs.length ? toCents(incs[incs.length - 1].step) : 5
}

// Quick-bid chips in crore: nextMin, then +1, +2 and +5 steps (each step taken
// from stepFor at the running amount), keeping only amounts <= maxBid.
export function bidChips({ nextMin, increments, maxBid }) {
  const max = toCents(maxBid)
  const out = []
  let cur = toCents(nextMin)
  let taken = 0
  for (const n of [0, 1, 2, 5]) {
    while (taken < n) {
      cur += stepFor(increments, cur)
      taken++
    }
    if (cur <= max) out.push(fromCents(cur))
  }
  return out
}
