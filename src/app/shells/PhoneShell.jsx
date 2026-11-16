import { NavLink } from 'react-router'
import Icon from '../../components/ui/Icon'
import { useToast } from '../../components/ui/toast-context'
import { useShell } from './shell-context'

// < 1024 px: page content plus a bottom dock.
export default function PhoneShell({ children }) {
  const { openPalette } = useShell()
  const { show } = useToast()
  return (
    <div className="pshell">
      <main className="pshell-main">{children}</main>
      <nav className="dock" aria-label="Main">
        <NavLink to="/home" className="dock-i"><Icon name="home" />Home</NavLink>
        <button type="button" className="dock-i" onClick={openPalette}><Icon name="search" />Search</button>
        <NavLink to="/auctions/new" className="dock-plus" aria-label="New auction"><Icon name="plus" size={24} /></NavLink>
        <button type="button" className="dock-i" onClick={() => show({ tone: 'info', title: 'No alerts yet.' })}><Icon name="bell" />Alerts</button>
        <NavLink to="/me" className="dock-i"><Icon name="user" />Me</NavLink>
      </nav>
    </div>
  )
}
