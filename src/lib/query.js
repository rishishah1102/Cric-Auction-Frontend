import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'

// A 403 usually means the caller's role changed. Refresh "my auctions" (which carries
// the role) so admin controls disappear; the key mirrors MINE_KEY in features/lobby.
const refreshRoleOnForbidden = (error) => {
  if (error?.code === 'FORBIDDEN') queryClient.invalidateQueries({ queryKey: ['auctions', 'mine'] })
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: refreshRoleOnForbidden }),
  // Safety net: any mutation without meta.silent still tells the user it failed.
  // Forms that render the error inline set meta.silent to avoid a duplicate toast.
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      refreshRoleOnForbidden(error)
      if (mutation.meta?.silent) return
      // The toast UI listens for this event.
      window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: 'error', message: error?.message || 'Something went wrong' } }))
    },
  }),
  defaultOptions: {
    queries: {
      retry: (n, e) => (e?.code === 'TIMEOUT' ? n < 1 : n < 2 && (e?.code === 'NETWORK' || e?.status >= 500)),
      retryDelay: (n) => Math.min(500 * 2 ** n, 4000),
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    },
    mutations: { retry: 0 },
  },
})
