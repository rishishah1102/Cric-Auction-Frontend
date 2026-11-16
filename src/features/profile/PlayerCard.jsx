import { useToast } from '../../components/ui/toast-context'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import { useAuth } from '../auth/auth-context'
import CardEditor from './CardEditor'

// /me: the same card, editable any time, plus sign out.
export default function PlayerCard() {
  const { user, signOut } = useAuth()
  const { show } = useToast()
  return (
    <div className="prof-page in-shell">
      <CardEditor title="Your card" onSaved={() => show({ tone: 'ok', title: 'Card saved.' })}>
        <div className="prof-foot">
          <span className="dim ellipsis">{user.email}</span>
          <Button variant="ghost" size="sm" onClick={signOut}><Icon name="out" size={16} />Sign out</Button>
        </div>
      </CardEditor>
    </div>
  )
}
