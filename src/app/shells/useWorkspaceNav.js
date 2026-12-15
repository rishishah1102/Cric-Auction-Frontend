import { useCallback, useSyncExternalStore } from 'react'
import { useMatch } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { auctionKey } from '../../features/workspace/workspace-context'
import { useMyAuctions } from '../../features/lobby/useMyAuctions'

// The sections of the auction under the current URL, shared by the phone dock
// and the desktop rail. Outside an auction `id` is undefined.
export default function useWorkspaceNav() {
  const match = useMatch('/a/:auctionId/*')
  const id = match?.params.auctionId
  // Read the auction from the cache the workspace layout fills, without an observer of our own:
  // a fetch-less observer can leave its options on the shared query and break the layout's refetches.
  const qc = useQueryClient()
  const subscribe = useCallback((cb) => qc.getQueryCache().subscribe(cb), [qc])
  const auction = useSyncExternalStore(subscribe, () => (id ? qc.getQueryData(auctionKey(id)) : undefined))
  const mine = useMyAuctions()
  const list = mine.data || []
  const isAdmin = Boolean(id) && list.find((a) => a.id === id)?.role === 'admin'
  const base = id ? `/a/${encodeURIComponent(id)}` : ''
  const live = list.filter((a) => a.status === 'live' || a.status === 'paused')

  const sections = id ? [
    { key: 'hub', to: base, end: true, icon: 'home', label: 'Hub' },
    { key: 'players', to: `${base}/players`, icon: 'jersey', label: 'Players' },
    { key: 'teams', to: `${base}/teams`, icon: 'shield', label: 'Teams' },
    ...(isAdmin ? [{ key: 'members', to: `${base}/members`, icon: 'users', label: 'Members' }] : []),
    ...(auction?.kind === 'fantasy' ? [
      { key: 'xi', to: `${base}/xi`, icon: 'user', label: 'XI' },
      { key: 'points', to: `${base}/points`, icon: 'chart', label: 'Points' },
      ...(isAdmin ? [{ key: 'season', to: `${base}/season`, icon: 'list', label: 'Fixtures' }] : []),
    ] : []),
    ...(auction?.kind === 'local' && isAdmin ? [{ key: 'registration', to: `${base}/registration`, icon: 'link', label: 'Registration' }] : []),
    { key: 'setup', to: `${base}/setup`, icon: 'cog', label: 'Setup' },
  ] : []

  const roomLive = auction?.status === 'live' || auction?.status === 'paused'
  return { id, base, auction, isAdmin, sections, roomLive, live }
}
