import './ui.css'
import Ball from '../atmosphere/Ball'
import Button from './Button'

function errorCopy(error) {
  switch (error?.code) {
    case 'NETWORK':
    case 'TIMEOUT':
    case 'UNAVAILABLE':
      return { title: 'Rain stopped play', body: "We can't reach the ground right now." }
    case 'FORBIDDEN':
      return { title: "You're not on the team sheet", body: error.message }
    case 'NOT_FOUND':
      return { title: 'Lost ball', body: "We couldn't find that." }
    default:
      return { title: 'Something went wrong', body: error?.message || '' }
  }
}

export default function ErrorState({ error, onRetry, children }) {
  const { title, body } = errorCopy(error)
  return (
    <div className="empty error-state" role="alert">
      <div className="empty-art"><Ball size={56} /></div>
      <h2 className="h-display empty-title">{title}</h2>
      {body && <p className="empty-body">{body}</p>}
      {error?.requestId && <p className="req-id num">Ref {error.requestId}</p>}
      <div className="error-actions">
        {onRetry && <Button onClick={onRetry}>Retry</Button>}
        {children}
      </div>
    </div>
  )
}
