import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '../lib/query'
import ToastProvider from '../components/ui/ToastProvider'

export default function Providers({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  )
}
