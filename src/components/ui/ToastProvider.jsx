import './ui.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ToastContext } from './toast-context'

const TTL = 5000
const MAX = 4
const TONES = { error: 'error', ok: 'ok', warn: 'warn', info: 'info', success: 'ok', warning: 'warn' }

export default function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const seq = useRef(0)
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setItems((l) => l.filter((t) => t.id !== id))
  }, [])

  const show = useCallback(({ tone = 'info', title, body, requestId }) => {
    const id = ++seq.current
    setItems((l) => {
      l.slice(0, Math.max(0, l.length - (MAX - 1))).forEach((t) => {
        clearTimeout(timers.current.get(t.id))
        timers.current.delete(t.id)
      })
      return [...l.slice(-(MAX - 1)), { id, tone: TONES[tone] || 'info', title, body, requestId }]
    })
    timers.current.set(id, setTimeout(() => dismiss(id), TTL))
    return id
  }, [dismiss])

  useEffect(() => {
    const on = (e) => {
      const d = e.detail || {}
      show({ tone: d.type || 'info', title: d.message, requestId: d.requestId })
    }
    const pending = timers.current
    window.addEventListener('cric:toast', on)
    return () => {
      window.removeEventListener('cric:toast', on)
      pending.forEach(clearTimeout)
    }
  }, [show])

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="toasts">
          {items.map((t) => (
            <div key={t.id} className={`toast ${t.tone}`} role={t.tone === 'error' ? 'alert' : 'status'}>
              <div className="toast-text">
                {t.title && <strong>{t.title}</strong>}
                {t.body && <span>{t.body}</span>}
                {t.tone === 'error' && t.requestId && <small className="num">Ref {t.requestId}</small>}
              </div>
              <button type="button" className="toast-x" aria-label="Dismiss" onClick={() => dismiss(t.id)}>&#215;</button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}
