import { useLayoutEffect, useRef, useState } from 'react'

// This is a local interlude. Only the current Rust launch can start the opening.
export default function Launch({ view, send }) {
  const [paused, setPaused] = useState(document.hidden)
  const remaining = useRef(1800)
  const cancel = useRef(null)
  useLayoutEffect(() => {
    let timer
    const deadline = performance.now() + remaining.current
    function stopTimer() {
      if (timer === undefined) return
      clearTimeout(timer)
      timer = undefined
      remaining.current = Math.max(0, deadline - performance.now())
    }
    const pause = () => { stopTimer(); setPaused(true) }
    const visibility = () => { if (document.hidden) pause() }
    if (!paused) cancel.current?.focus({ preventScroll:true })
    window.__gtaPause = pause
    document.addEventListener('visibilitychange', visibility)
    if (document.hidden) pause()
    else if (!paused) {
      timer = setTimeout(() => {
        if (document.hidden) pause()
        else send('connected', view.operation)
      }, remaining.current)
    }
    return () => {
      stopTimer()
      document.removeEventListener('visibilitychange', visibility)
      if (window.__gtaPause === pause) delete window.__gtaPause
    }
  }, [view, paused])
  return <section className="launch" data-paused={paused}>
    <span className="launch-press" aria-hidden="true"/>
    <div className="launch-notice" role="status">
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="16" cy="16" r="13"/><path d="M9 16l5 5 10-11"/>
      </svg>
      <div>Connected to the nearest server<small>Offline simulation</small></div>
    </div>
    <div className="launch-actions row">
      <button ref={cancel} className="launch-cancel" onClick={() => send('back')}>Cancel</button>
      {paused && <button autoFocus className="primary" onClick={() => setPaused(false)}>Resume launch</button>}
    </div>
  </section>
}
