import { useAuth } from '../../features/auth/auth-context'
import { usePullToSearch, useShell } from './shell-context'
import './shell.css'

const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.userAgentData?.platform || navigator.platform || '')

// Stand-in for screens that land in later tasks.
export default function Placeholder({ title, pullSearch = false }) {
  const { user } = useAuth()
  const { openPalette } = useShell()
  usePullToSearch(pullSearch)
  return (
    <section className="page">
      <p className="eyebrow">{pullSearch && user?.name ? `Hi, ${user.name.split(' ')[0]}` : 'Coming up'}</p>
      <h1 className="h-display page-title">{title}</h1>
      <p className="dim">This screen arrives in the next build.</p>
      <button type="button" className="search-hint" onClick={openPalette}>
        Search players, teams, actions <kbd>{IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      {pullSearch && <p className="pull-hint">Pull down to search</p>}
    </section>
  )
}
