import './ui.css'
export default function Chip({ on = false, onClick, children, ...rest }) {
  return (
    <button type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick} {...rest}>
      {children}
    </button>
  )
}
