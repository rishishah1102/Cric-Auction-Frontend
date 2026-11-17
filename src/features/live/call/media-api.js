import { api } from '../../../lib/api'

const base = (auctionId) => `/auctions/${encodeURIComponent(auctionId)}/live`

// Tokens live 15 minutes: fetch one per connect. failedProject is sent only after a LiveKit connect failed.
export const getMediaToken = (auctionId, failedProject) =>
  api(`${base(auctionId)}/media-token`, { method: 'POST', body: failedProject ? { failedProject } : undefined })

export const muteAll = (auctionId) => api(`${base(auctionId)}/media/mute-all`, { method: 'POST' })

export const setMicsLocked = (auctionId, locked) =>
  api(`${base(auctionId)}/media/mics`, { method: 'POST', body: { locked: !!locked } })

export const setProject = (auctionId, project) =>
  api(`${base(auctionId)}/media/project`, { method: 'POST', body: { project } })

export const getUsage = (auctionId) => api(`${base(auctionId)}/media/usage`)
