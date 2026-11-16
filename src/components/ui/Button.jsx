/* eslint-disable react-hooks/refs -- the hold timer ref is only read inside event handlers, never during render */
import './ui.css'
import { useEffect, useRef, useState } from 'react'

const HOLD_MS = 300

export default function Button({
  variant = 'volt', size = 'md', loading = false, block = false, hold = false,
  type = 'button', disabled = false, className = '', onClick, children, ...rest
}) {
  const [holding, setHolding] = useState(false)
  const timer = useRef(0)
  const off = disabled || loading

  const cancel = () => {
    clearTimeout(timer.current)
    timer.current = 0
    setHolding(false)
  }
  const start = (e) => {
    if (off || timer.current) return
    setHolding(true)
    timer.current = setTimeout(() => {
      timer.current = 0
      setHolding(false)
      onClick?.(e)
    }, HOLD_MS)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  const cls = `btn ${variant} ${size}${block ? ' block' : ''}${hold ? ' hold' : ''}${holding ? ' holding' : ''}${loading ? ' loading' : ''} ${className}`.trim()

  if (off && holding) setHolding(false)
  useEffect(() => { if (off) { clearTimeout(timer.current); timer.current = 0 } }, [off])

  // consumer handlers run first, then hold handlers
  const both = (name, fn) => (e) => { rest[name]?.(e); fn(e) }
  const holdProps = hold ? {
    onPointerDown: both('onPointerDown', (e) => { if (e.button === 0 || e.pointerType !== 'mouse') start(e) }),
    onPointerUp: both('onPointerUp', cancel),
    onPointerLeave: both('onPointerLeave', cancel),
    onPointerCancel: both('onPointerCancel', cancel),
    onContextMenu: both('onContextMenu', (e) => e.preventDefault()),
    onKeyDown: both('onKeyDown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        if (!e.repeat) start(e)
      }
    }),
    onKeyUp: both('onKeyUp', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); cancel() }
    }),
    onBlur: both('onBlur', cancel),
    onClick: (e) => e.preventDefault(),
  } : { onClick }

  return (
    <button type={type} className={cls} disabled={off} aria-busy={loading || undefined} {...rest} {...holdProps}>
      {hold && <span className="btn-fill" aria-hidden="true" />}
      {loading && <span className="spinner" aria-hidden="true" />}
      <span className="btn-label">{children}</span>
    </button>
  )
}
