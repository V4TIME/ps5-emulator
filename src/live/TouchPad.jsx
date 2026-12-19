import { useEffect, useRef, useState } from 'react'

const controls = [
  ['up', 'Up', 0], ['right', 'Right', 1], ['down', 'Down', 2], ['left', 'Left', 3],
  ['pause', 'Pause', 7], ['scheme', 'Scheme', 6], ['back', 'Back', 5], ['confirm', 'Confirm', 4],
]

export default function TouchPad({ context, action, paused, scheme, send }) {
  const pointers = useRef(new Map())
  const [pressed, setPressed] = useState(new Set())
  const suppressClick = useRef(new Map())
  function suppressClickFor(node, action) {
    let actions = suppressClick.current.get(node)
    if (!actions) suppressClick.current.set(node, actions = new Map())
    actions.set(action, (actions.get(action) || 0) + 1)
  }
  function refresh() {
    setPressed(new Set([...pointers.current.values()].map(pointer => pointer.name)))
  }
  function clear(id, node) {
    const pointer = pointers.current.get(id)
    if (!pointer || node && pointer.node !== node) return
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
        if (pointers.current.has(event.pointerId)) return
        pointers.current.set(event.pointerId, { name, value, node: event.currentTarget })
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Some assistive pointers cannot be captured. */ }
        refresh()
      }}
      onPointerUp={event => {
        const owner = pointers.current.get(event.pointerId)
        if (!owner || pointers.current.get(event.pointerId) !== owner) return
        suppressClickFor(owner.node, owner.value)
        clear(event.pointerId, owner.node)
        send('virtualInput', owner.value)
      }}
      onPointerCancel={event => clear(event.pointerId, event.currentTarget)}
      onLostPointerCapture={event => clear(event.pointerId, event.currentTarget)}
      onClick={event => {
        const actions = suppressClick.current.get(event.currentTarget)
        const count = actions?.get(value) || 0
        if (event.detail !== 0 && count) {
          if (count === 1) actions.delete(value)
          else actions.set(value, count - 1)
          if (actions.size === 0) suppressClick.current.delete(event.currentTarget)
          return
        }
        if (event.detail === 0) send('virtualInput', value)
      }}
      onContextMenu={event => event.preventDefault()}>{['up','right','down','left'].includes(position)
        ? ({ up: '↑', right: '→', down: '↓', left: '←' })[position]
        : ({ pause: '△', scheme: '□', back: '○', confirm: '×' })[position]}</button>)}
  </div>
}
