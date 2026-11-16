import './ui.css'
import { useId, useRef, useState } from 'react'

export default function OtpInput({ value = '', onChange, length = 6, error, label = 'One-time code', ...rest }) {
  const [focused, setFocused] = useState(false)
  const ref = useRef(null)
  const errId = useId()
  const caret = Math.min(value.length, length - 1)

  return (
    <div className={`otp${error ? ' has-error' : ''}`} onClick={() => ref.current?.focus()}>
      <div className="otp-boxes" aria-hidden="true" style={{ '--len': length }}>
        {Array.from({ length }, (_, i) => (
          <span key={i} className={`${focused && i === caret ? 'cur' : ''}${value[i] ? ' full' : ''}`}>{value[i] || ''}</span>
        ))}
      </div>
      <input
        ref={ref}
        className="otp-input"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
        onFocus={(e) => { setFocused(true); const n = e.target.value.length; requestAnimationFrame(() => e.target.setSelectionRange?.(n, n)) }}
        onSelect={(e) => { const n = e.target.value.length; if (e.target.selectionStart !== n || e.target.selectionEnd !== n) e.target.setSelectionRange(n, n) }}
        maxLength={length}
        onPaste={(e) => { e.preventDefault(); onChange(e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)) }}
        onBlur={() => setFocused(false)}
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        {...rest}
      />
      {error && <p id={errId} className="field-msg err">{error}</p>}
    </div>
  )
}
