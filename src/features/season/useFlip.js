import { useLayoutEffect, useRef } from 'react'

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// FLIP for a list whose children carry data-key: when the order changes, each moved child
// starts at its old offset and slides to the new one (transform only). Static under
// prefers-reduced-motion, and when only heights change (expanding a row) nothing moves.
export default function useFlip(listRef, keyOf = (el) => el.dataset.key) {
  const prev = useRef({ order: '', tops: new Map() })
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const kids = [...list.children]
    const tops = new Map(kids.map((el) => [keyOf(el), el.offsetTop]))
    const order = [...tops.keys()].join('|')
    const before = prev.current
    prev.current = { order, tops }
    if (!before.order || before.order === order || reduced()) return
    for (const el of kids) {
      const was = before.tops.get(keyOf(el))
      const dy = was === undefined ? 0 : was - el.offsetTop
      if (!dy || !el.animate) continue
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' })
    }
  })
}
