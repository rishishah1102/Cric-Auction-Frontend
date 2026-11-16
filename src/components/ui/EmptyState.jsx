import './ui.css'
import Ball from '../atmosphere/Ball'

export default function EmptyState({ art, title, body, action }) {
  return (
    <div className="empty">
      <div className="empty-art">{art ?? <Ball size={56} />}</div>
      <h3 className="h-display empty-title">{title}</h3>
      {body && <p className="empty-body">{body}</p>}
      {action}
    </div>
  )
}
