import Button from '../../components/ui/Button'
import Sheet from '../../components/ui/Sheet'

// Confirmation for the admin ops that are hard to take back (End auction,
// Undo last sale, Unsold round). Confirm closes the sheet; the console button
// that opened it then shows the op as busy until the ack.
export default function ConfirmSheet({ open, title, children, confirmLabel, danger = false, onConfirm, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="cf">
        <div className="cf-body">{children}</div>
        <div className="cf-actions">
          <Button variant="ghost" onClick={onClose} data-autofocus>Cancel</Button>
          <Button variant={danger ? 'danger' : 'volt'} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </Sheet>
  )
}
