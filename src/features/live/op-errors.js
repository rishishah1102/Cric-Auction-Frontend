import { formatCr } from '../../lib/format'

// Turns a rejected live op (LiveOpError from ws.js) into a short message.
// Nothing here ever retries: an unknown result asks the user to check the board.

// The server may have applied the op; we just never heard back.
const UNKNOWN = new Set(['INTERNAL', 'ACK_TIMEOUT', 'UNKNOWN_RESULT'])
const UNCONFIRMED = Object.freeze({
  tone: 'error',
  title: "We couldn't confirm that.",
  body: 'Check the board before trying again.',
})

export const isUnknownResult = (err) => UNKNOWN.has(err?.code)

function fieldText(fields) {
  if (!fields || typeof fields !== 'object') return ''
  return Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(', ')
}

// opMessage(err, op, ctx?) -> {tone, title, body}
// ctx.state: the live store state read when the error arrived (current top, status).
// ctx.bidId: for sold, the bidId that was sent.
export function opMessage(err, op, ctx = {}) {
  const code = err?.code || 'UNKNOWN'
  if (UNKNOWN.has(code)) return UNCONFIRMED
  const state = ctx.state
  const message = err?.message || 'Something went wrong.'

  if (code === 'CONFLICT' && op === 'sold') {
    const top = state?.lot?.top
    const moved = message === 'A new bid just came in.' || (top && ctx.bidId && top.bidId !== ctx.bidId)
    if (moved) {
      // Name the new top only once the store has it (it differs from what was sent).
      const known = top && ctx.bidId && top.bidId !== ctx.bidId
      const team = known ? state.teams?.[top.teamId] : null
      return {
        tone: 'warn',
        title: 'A new bid just came in.',
        body: known
          ? `${team?.name || 'A team'} now leads at ${formatCr(top.amount)}. Press Sold again to sell at this price.`
          : 'Check the board before pressing Sold again.',
      }
    }
  }

  if (code === 'CONFLICT' && op === 'goLive') {
    const status = state?.auction?.status
    if (status === 'paused' || /\bpaused\b/.test(message)) return { tone: 'warn', title: 'Auction is paused. Press Resume.' }
    if (status === 'completed' || /\bcompleted\b/.test(message)) return { tone: 'warn', title: 'This auction has ended.' }
  }

  if (/main list done/i.test(message)) {
    return { tone: 'warn', title: 'All players have been up once.', body: 'Start the unsold round to bring back unsold players.' }
  }

  if (code === 'VALIDATION_FAILED') {
    const f = fieldText(err.fields)
    return { tone: 'warn', title: message, body: f || undefined }
  }

  // NOT_READY, NO_PLAYERS, BID_TOO_LOW, PURSE_EXCEEDED, SQUAD_FULL, OVERSEAS_LIMIT,
  // LOT_CLOSED, ALREADY_TOP, AUCTION_PAUSED, NOT_LIVE, LOT_OPEN, NO_BIDS, FORBIDDEN,
  // BUSY, NOT_CONNECTED (never sent) and anything else: the server's own words.
  return { tone: 'warn', title: message }
}
