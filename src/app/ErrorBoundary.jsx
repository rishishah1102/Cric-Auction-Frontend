import { Component } from 'react'
import RainStopped from '../features/auth/RainStopped'

// Catches failures above the router (a lazy chunk that will not load, a crash in
// a provider) so the page never goes blank.
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error('App failed to render', error, info?.componentStack)
  }

  render() {
    if (this.state.failed) return <RainStopped onRetry={() => location.reload()} />
    return this.props.children
  }
}
