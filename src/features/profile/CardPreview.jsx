import Jersey from '../../components/ui/Jersey'
import { imgUrl } from '../../lib/cloudinary'
import { initials } from '../../lib/format'
import { BOWLING, HANDS, ORDERS, ROLES, labelOf } from './options'

// The player card: updates live from the form; `flip` replays the save animation.
export default function CardPreview({ card, flip = 0 }) {
  const stats = [
    ['Bats', labelOf(HANDS, card.battingHand)],
    ['Order', labelOf(ORDERS, card.battingOrder)],
    ['Bowls', labelOf(BOWLING, card.bowlingType)],
  ]
  return (
    <div key={flip} className={`pcard${flip ? ' flip' : ''}`}>
      <div className={`pc-shine${flip ? ' go' : ''}`} />
      <div className="pc-art">
        {card.photoUrl
          ? <img src={imgUrl(card.photoUrl, 240)} alt="" />
          : <Jersey number={card.name ? initials(card.name) : '?'} color="var(--volt)" size={76} />}
      </div>
      <span className="pc-role">{labelOf(ROLES, card.role) || 'Pick a role'}</span>
      <div className="pc-name ellipsis">{card.name.trim() || 'Your name'}</div>
      <div className="pc-stats">
        {stats.map(([k, v]) => <span key={k}>{k}<b>{v || '—'}</b></span>)}
      </div>
    </div>
  )
}
