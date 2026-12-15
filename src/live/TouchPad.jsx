import { useEffect, useRef, useState } from 'react'

const controls = [
  ['up', 'Up', 0], ['right', 'Right', 1], ['down', 'Down', 2], ['left', 'Left', 3],
  ['pause', 'Pause', 7], ['scheme', 'Scheme', 6], ['back', 'Back', 5], ['confirm', 'Confirm', 4],
]

export default function TouchPad({ context, action, paused, scheme, send }) {
  const pointers = useRef(new Map())
  const [pressed, setPressed] = useState(new Set())
  const suppressClick = useRef(null)
  function refresh() {
    setPressed(new Set([...pointers.current.values()].map(pointer => pointer.name)))
  }
  function clear(id) {
    const pointer = pointers.current.get(id)
    if (!pointer) return
    pointers.current.delete(id)
    try { if (pointer.node.hasPointerCapture(id)) pointer.node.releasePointerCapture(id) } catch { /* Already released. */ }
    refresh()
  }
  useEffect(() => {
    const clearAll = () => {
      for (const id of [...pointers.current.keys()]) clear(id)
    }
    document.addEventListener('visibilitychange', clearAll)
    window.addEventListener('blur', clearAll)
    return () => {
      document.removeEventListener('visibilitychange', clearAll)
      window.removeEventListener('blur', clearAll)
      pointers.current.clear()
    }
  }, [])
  return <div className="touch-pad" aria-label="Controller touch controls">
    {controls.map(([position, name, value]) => <button key={name} type="button"
      className={`pad-${position}${pressed.has(name) ? ' is-pressed' : ''}`}
      aria-label={name} aria-pressed={value === 7 ? paused : value === 6 ? !!scheme : undefined}
      data-input={value} data-selected={position === ['up','right','down','left'][context]}
      onPointerDown={event => {
        if (event.button !== 0 && event.pointerType !== 'touch') return
        suppressClick.current = null
        pointers.current.set(event.pointerId, { name, node: event.currentTarget })
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Some assistive pointers cannot be captured. */ }
        refresh()
      }}
      onPointerUp={event => {
        if (!pointers.current.has(event.pointerId)) return
        suppressClick.current = name
        clear(event.pointerId)
        send('virtualInput', value)
      }}
      onPointerCancel={event => clear(event.pointerId)}
      onLostPointerCapture={event => clear(event.pointerId)}
      onClick={event => {
        if (suppressClick.current === name) { suppressClick.current = null; return }
        if (event.detail === 0) send('virtualInput', value)
      }}
      onContextMenu={event => event.preventDefault()}>{['up','right','down','left'].includes(position)
        ? ({ up: '↑', right: '→', down: '↓', left: '←' })[position]
        : ({ pause: '△', scheme: '□', back: '○', confirm: '×' })[position]}</button>)}
  </div>
}
