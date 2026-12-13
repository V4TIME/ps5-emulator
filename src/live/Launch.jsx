import { useLayoutEffect, useState } from 'react'

// This is a local interlude. Only the current Rust launch can start the opening.
export default function Launch({ view, send }) {
  const [paused, setPaused] = useState(document.hidden)
  useLayoutEffect(() => {
    let timer
    const pause = () => { clearTimeout(timer); setPaused(true) }
    const visibility = () => { if (document.hidden) pause() }
    window.__gtaPause = pause
    document.addEventListener('visibilitychange', visibility)
    if (!paused && !document.hidden) {
      timer = setTimeout(() => {
        if (document.hidden) pause()
        else send('connected', view.operation)
      }, 1800)
    }
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
      if (window.__gtaPause === pause) delete window.__gtaPause
    }
  }, [view, paused])
  return <section className="launch">
    <img src={`${import.meta.env.BASE_URL}gta6-logo.png`} alt="Grand Theft Auto VI"/>
    <div className="launch-notice" role="status">
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="16" cy="16" r="13"/><path d="M9 16l5 5 10-11"/>
      </svg>
      <div>Connected to the nearest server<small>Offline simulation</small></div>
    </div>
    {paused && <button autoFocus className="primary" onClick={() => setPaused(false)}>Resume launch</button>}
    <button className="launch-cancel" onClick={() => send('back')}>Cancel</button>
  </section>
}
