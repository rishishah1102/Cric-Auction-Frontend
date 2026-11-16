import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (n, e) => n < 2 && (e?.code === 'NETWORK' || e?.code === 'TIMEOUT' || e?.status >= 500),
      retryDelay: (n) => Math.min(500 * 2 ** n, 4000),
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
      onError: (error, _vars, _ctx, mutation) => {
        const meta = mutation?.meta ?? mutation?.options?.meta
        if (meta?.silent) return
        // The toast UI listens for this event.
        window.dispatchEvent(new CustomEvent('cric:toast', { detail: { type: 'error', message: error?.message || 'Something went wrong' } }))
      },
    },
  },
})
