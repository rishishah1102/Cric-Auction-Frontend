import './ui.css'
import { useId } from 'react'

export default function Field({ label, error, hint, type = 'text', id, className = '', ...rest }) {
  const uid = useId()
  const fid = id || uid
  const descId = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined
  const common = {
    id: fid,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': descId,
    className: 'field-input',
    ...rest,
  }
  return (
    <div className={`field${error ? ' has-error' : ''} ${className}`.trim()}>
      {label && <label htmlFor={fid} className="field-label">{label}</label>}
      {type === 'textarea' ? <textarea rows={3} {...common} /> : <input type={type} {...common} />}
      {error ? <p id={`${fid}-err`} className="field-msg err">{error}</p>
        : hint ? <p id={`${fid}-hint`} className="field-msg">{hint}</p> : null}
    </div>
  )
}
