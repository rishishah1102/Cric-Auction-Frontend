import './ui.css'
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

// Module-level stack of open sheets: page lock happens once (0 -> 1), released once (1 -> 0).
const stack = []
let snapshot = null

function lock() {
  const body = document.body
  snapshot = { overflow: body.style.overflow, pr: body.style.paddingRight }
  const sbw = window.innerWidth - document.documentElement.clientWidth
  document.getElementById('root')?.setAttribute('inert', '')
  body.style.overflow = 'hidden'
  if (sbw > 0) body.style.paddingRight = `calc(env(safe-area-inset-right,0px) + ${sbw}px)`
}

function unlock() {
  document.getElementById('root')?.removeAttribute('inert')
  if (snapshot) {
    document.body.style.overflow = snapshot.overflow
    document.body.style.paddingRight = snapshot.pr
    snapshot = null
  }
}

export default function Sheet({ open, onClose, title, children }) {
  const titleId = useId()
  const panel = useRef(null)
  const closeRef = useRef(onClose)
  const downOnBackdrop = useRef(false)

  useEffect(() => { closeRef.current = onClose })

  useEffect(() => {
    if (!open) return undefined
    const prevFocus = document.activeElement
    const entry = { backdrop: panel.current?.parentElement, panel: panel.current }
    const below = stack[stack.length - 1]
    if (below) below.backdrop?.setAttribute('inert', '')
    else lock()
    stack.push(entry)

    const first = panel.current?.querySelector('[data-autofocus]') || panel.current?.querySelector(FOCUSABLE)
    ;(first || panel.current)?.focus()

    return () => {
      stack.splice(stack.indexOf(entry), 1)
      const top = stack[stack.length - 1]
      if (top) top.backdrop?.removeAttribute('inert')
      else unlock()
      if (prevFocus && prevFocus.isConnected && prevFocus !== document.body) {
        prevFocus.focus()
      } else if (top) {
        top.panel?.focus()
      } else {
        const root = document.getElementById('root')
        if (root) { root.setAttribute('tabindex', '-1'); root.focus({ preventScroll: true }) }
      }
    }
  }, [open])

  if (!open) return null

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeRef.current?.(); return }
    if (e.key !== 'Tab') return
    const items = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement)
    if (!items.length) { e.preventDefault(); return }
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === panel.current)) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
  }

  return createPortal(
    <div
      className="sheet-backdrop"
      onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget }}
      onClick={(e) => { if (downOnBackdrop.current && e.target === e.currentTarget) closeRef.current?.() }}
    >
      <div
        ref={panel}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <span className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          {title && <h2 id={titleId} className="sheet-title ellipsis">{title}</h2>}
          <button type="button" className="btn ghost icon" aria-label="Close" onClick={() => closeRef.current?.()}>&#215;</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
