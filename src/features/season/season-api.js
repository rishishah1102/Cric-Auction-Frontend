import { api } from '../../lib/api'
import { hubKey, seasonKey } from '../workspace/workspace-context'

export { seasonKey }

// Every key sits under seasonKey(id), so one invalidation refreshes the whole season.
export const roundsKey = (id) => [...seasonKey(id), 'rounds']
export const fixturesKey = (id, roundId = 'all') => [...seasonKey(id), 'fixtures', roundId]
export const lineupsKey = (id, roundId) => [...seasonKey(id), 'lineups', roundId]
export const roundPointsKey = (id, roundId) => [...seasonKey(id), 'round-points', roundId]
export const roundScoreboardKey = (id, roundId) => [...seasonKey(id), 'round-scoreboard', roundId]
export const standingsKey = (id) => [...seasonKey(id), 'standings']
export const playerStandingsKey = (id, teamId = 'all') => [...seasonKey(id), 'standings', 'players', teamId]
export const fixturePointsKey = (id, fixtureId) => [...seasonKey(id), 'points', fixtureId]
export const seasonStatusKey = (id) => [...seasonKey(id), 'status']
export const cbMatchesKey = (id, q) => [...seasonKey(id), 'cb', 'matches', q || '']
export const cbUsageKey = (id) => [...seasonKey(id), 'cb', 'usage']

// Also refreshes the Hub (activity feed, next-lock card).
export const invalidateSeason = (qc, id) => Promise.all([qc.invalidateQueries({ queryKey: seasonKey(id) }), qc.invalidateQueries({ queryKey: hubKey(id) })])

const base = (id) => `/auctions/${encodeURIComponent(id)}`
// Lists arrive as the array, or as {data, next} when the envelope carries a cursor.
const list = (r) => (Array.isArray(r) ? r : r?.data || [])

export async function listRounds(id, signal) {
  return list(await api(`${base(id)}/rounds`, { signal }))
}
export const createRound = (id, { name, opensAt, locksAt }) => api(`${base(id)}/rounds`, { method: 'POST', body: { name, locksAt, ...(opensAt ? { opensAt } : {}) } })
export const updateRound = (id, roundId, patch) => api(`${base(id)}/rounds/${encodeURIComponent(roundId)}`, { method: 'PATCH', body: patch })
export const deleteRound = (id, roundId) => api(`${base(id)}/rounds/${encodeURIComponent(roundId)}`, { method: 'DELETE' })

export async function listFixtures(id, roundId, signal) {
  return list(await api(`${base(id)}/fixtures`, { query: { roundId }, signal }))
}
export const createFixture = (id, body) => api(`${base(id)}/fixtures`, { method: 'POST', body })
export const updateFixture = (id, fixtureId, patch) => api(`${base(id)}/fixtures/${encodeURIComponent(fixtureId)}`, { method: 'PATCH', body: patch })
export const deleteFixture = (id, fixtureId) => api(`${base(id)}/fixtures/${encodeURIComponent(fixtureId)}`, { method: 'DELETE' })

// Assumed contracts (backend season tasks 4 to 7 not merged when this was written).
export async function getLineups(id, roundId, signal) {
  return list(await api(`${base(id)}/rounds/${encodeURIComponent(roundId)}/lineups`, { signal }))
}
export const saveLineup = (id, roundId, teamId, playerIds) =>
  api(`${base(id)}/rounds/${encodeURIComponent(roundId)}/lineups/${encodeURIComponent(teamId)}`, { method: 'PUT', body: { playerIds } })

export const getRoundPoints = (id, roundId, signal) => api(`${base(id)}/rounds/${encodeURIComponent(roundId)}/points`, { signal })
export const getRoundScoreboard = (id, roundId, signal) => api(`${base(id)}/rounds/${encodeURIComponent(roundId)}/scoreboard`, { signal })
export const getStandings = (id, signal) => api(`${base(id)}/standings`, { signal })
export async function getPlayerStandings(id, { teamId, limit } = {}, signal) {
  return list(await api(`${base(id)}/standings/players`, { query: { teamId, limit }, signal }))
}

export const getFixturePoints = (id, fixtureId, signal) => api(`${base(id)}/fixtures/${encodeURIComponent(fixtureId)}/points`, { signal })
export const putFixturePoints = (id, fixtureId, points) =>
  api(`${base(id)}/fixtures/${encodeURIComponent(fixtureId)}/points`, { method: 'PUT', body: { points } })
// apply must send the previewed `hash`; a changed scorecard is 409 PREVIEW_STALE.
export const cricbuzzPoints = (id, fixtureId, { apply, refresh, overwriteManual, hash } = {}) =>
  api(`${base(id)}/fixtures/${encodeURIComponent(fixtureId)}/points/cricbuzz`, {
    method: 'POST',
    query: { apply: apply ? 'true' : undefined, refresh: refresh ? 'true' : undefined, overwriteManual: overwriteManual ? 'true' : undefined, hash: apply ? hash : undefined },
  })
export const putMappings = (id, mappings) => api(`${base(id)}/cricbuzz/mappings`, { method: 'PUT', body: { mappings } })

// Both are 404 until the backend sync endpoints ship; the UI hides Sync now then.
export const syncNow = (id) => api(`${base(id)}/season/sync`, { method: 'POST' })
export const getSeasonStatus = (id, signal) => api(`${base(id)}/season/status`, { signal })

// {matches, fetchedAt, cached}
export const getCbMatches = (id, { q, refresh } = {}, signal) =>
  api(`${base(id)}/cricbuzz/matches`, { query: { q, refresh: refresh ? 'true' : undefined }, signal })
// {month, calls, quota, upstreamRemaining, exhausted, resetsAt}
export const getCbUsage = (id, signal) => api(`${base(id)}/cricbuzz/usage`, { signal })

// Local player search for mapping and manual entry (name + role).
export async function searchPlayers(id, q, signal) {
  return list(await api(`${base(id)}/players`, { query: { q, limit: 20 }, signal }))
}
export const playerSearchKey = (id, q) => [...seasonKey(id), 'player-search', q]
