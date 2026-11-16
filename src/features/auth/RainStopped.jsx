import ErrorState from '../../components/ui/ErrorState'

// Shown by the splash when the server has not answered /healthz in time.
export default function RainStopped({ onRetry }) {
  return (
    <main className="error-screen">
      <ErrorState error={{ code: 'NETWORK' }} onRetry={onRetry} />
    </main>
  )
}
