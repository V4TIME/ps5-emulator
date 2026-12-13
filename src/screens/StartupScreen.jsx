import { useCallback, useEffect, useRef, useState } from 'react'

const CLIP = `${import.meta.env.BASE_URL}ps5-startup.mp4`
const IS_NATIVE = navigator.userAgent.includes('GTA6EmulatorApp')

export default function StartupScreen({ onComplete }) {
  const videoRef = useRef(null)
  const operationRef = useRef(null)
  const blobRef = useRef(null)
  const mountedRef = useRef(false)
  const doneRef = useRef(false)
  const completeRef = useRef(onComplete)
  completeRef.current = onComplete
  const statusRef = useRef('loading')
  const [status, setStatus] = useState('loading')
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)

  const changeStatus = useCallback(next => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const stop = useCallback((video = videoRef.current) => {
    const operation = operationRef.current
    operationRef.current = null
    operation?.controller.abort()
    video?.pause()
  }, [])

  const finish = useCallback(() => {
    if (!mountedRef.current || doneRef.current) return 'handled'
    doneRef.current = true
    stop()
    completeRef.current()
    return 'handled'
  }, [stop])

  const pause = useCallback(() => {
    if (!mountedRef.current || doneRef.current || !['loading', 'playing'].includes(statusRef.current)) return
    setAutoplayBlocked(false)
    changeStatus('paused')
    stop()
  }, [changeStatus, stop])

  const ended = useCallback(() => {
    const operation = operationRef.current
    const video = videoRef.current
    if (!mountedRef.current || doneRef.current || !operation || operation.controller.signal.aborted
      || !operation.playRequested || video?.currentSrc !== operation.source || video.seeking
      || video.readyState < 2 || !(video.duration > 0) || !Number.isFinite(video.duration)) return
    if (document.hidden) return pause()
    // Queued ended events are not evidence that this source actually finished.
    if (video.ended || (video.paused && video.currentTime >= video.duration)) finish()
  }, [finish, pause])

  const start = useCallback(async (reset = false) => {
    if (!mountedRef.current || doneRef.current) return
    if (document.hidden) return pause()
    if (operationRef.current) return // A second activation must not replace live work.
    const video = videoRef.current
    if (!reset && !video.error && video.ended && video.currentTime >= video.duration) return finish()
    setAutoplayBlocked(false)
    changeStatus('loading')
    stop()
    if (reset || video.error) {
      video.removeAttribute('src')
      video.load()
      if (blobRef.current) URL.revokeObjectURL(blobRef.current)
      blobRef.current = null
    }
    const operation = { controller: new AbortController(), source: null, playRequested: false, playSettled: false }
    operationRef.current = operation
    const active = () => mountedRef.current && !doneRef.current
      && !operation.controller.signal.aborted && operationRef.current === operation
    let previousTick = performance.now()
    let previousTime = video.currentTime
    let stalledFor = 0
    let loadingFor = 0
    let sawEnd = false
    const timer = window.setInterval(() => {
      if (!active()) return
      const now = performance.now()
      const elapsed = Math.max(0, Math.min(now - previousTick, 200))
      previousTick = now
      if (document.hidden) return pause()
      // Give the genuine ended event its normal handoff; poll if WebView omits it.
      if (operation.playRequested && video.ended) {
        if (sawEnd) ended()
        sawEnd = true
      }
      if (!active()) return
      if (!operation.playSettled) loadingFor += elapsed
      if (video.readyState >= 2 && !video.seeking && video.currentTime > previousTime + 0.001) {
        previousTime = video.currentTime
        stalledFor = 0
      } else stalledFor += elapsed
      if (operation.playSettled && statusRef.current === 'loading' && video.readyState >= 2 && !video.paused) changeStatus('playing')
      if (loadingFor >= 20000 || stalledFor >= 20000) {
        changeStatus('error')
        stop()
      }
    }, 100)
    operation.controller.signal.addEventListener('abort', () => window.clearInterval(timer), { once: true })
    try {
      if (IS_NATIVE && !blobRef.current) {
        const response = await fetch(CLIP, { signal: operation.controller.signal })
        if (!active()) return
        if (!response.ok) throw new Error('Startup unavailable')
        const bytes = await response.blob()
        if (!active()) return
        if (!bytes.size) throw new Error('Empty startup')
        blobRef.current = URL.createObjectURL(bytes)
        video.src = blobRef.current
      } else if (!IS_NATIVE && !video.getAttribute('src')) video.src = CLIP
      if (!active()) return
      operation.source = video.src
      operation.playRequested = true
      await video.play()
      if (!active()) {
        if (!mountedRef.current || doneRef.current) video.pause()
        return
      }
      operation.playSettled = true
      if (video.readyState >= 2 && !video.paused) changeStatus('playing')
    } catch (error) {
      if (!active()) return
      setAutoplayBlocked(error.name === 'NotAllowedError')
      changeStatus(error.name === 'NotAllowedError' ? 'paused' : 'error')
      stop()
    }
  }, [changeStatus, ended, finish, pause, stop])

  useEffect(() => {
    mountedRef.current = true
    const video = videoRef.current
    const resume = () => {} // Foregrounding never restarts audio without a tap.
    const visibility = () => { if (document.hidden) pause() }
    const key = event => {
      if (!event.defaultPrevented && ['Escape', 'Backspace'].includes(event.key)) {
        event.preventDefault()
        if (!event.repeat) finish()
      }
    }
    window.__gtaBack = finish
    window.__gtaPause = pause
    window.__gtaResume = resume
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('keydown', key)
    start()
    return () => {
      mountedRef.current = false
      stop(video)
      // React may clear videoRef before effect cleanup on a true unmount.
      video.removeAttribute('src')
      video.load()
      if (blobRef.current) URL.revokeObjectURL(blobRef.current)
      blobRef.current = null
      if (window.__gtaBack === finish) delete window.__gtaBack
      if (window.__gtaPause === pause) delete window.__gtaPause
      if (window.__gtaResume === resume) delete window.__gtaResume
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('keydown', key)
    }
  }, [finish, pause, start, stop])

  return (
    <section className={`startup-screen${IS_NATIVE ? ' startup-screen--native' : ''}`}
      data-phase="startup" data-status={status} aria-label="PS5 startup" aria-busy={status === 'loading'}>
      <video ref={videoRef} data-player="startup" playsInline preload="auto"
        onEnded={ended}
        onPlaying={() => {
          const operation = operationRef.current
          if (!mountedRef.current || doneRef.current || document.hidden || !operation?.playRequested
            || operation.controller.signal.aborted || videoRef.current?.currentSrc !== operation.source) {
            videoRef.current?.pause()
            if (document.hidden) pause()
          }
        }}
        onPause={() => {
          const video = videoRef.current
          if (operationRef.current?.playRequested && video?.paused && !video.ended) pause()
        }}
        onError={() => {
          if (!mountedRef.current || !operationRef.current || !videoRef.current?.error || doneRef.current) return
          if (document.hidden) return pause()
          changeStatus('error')
          stop()
        }} />
      {['error', 'paused'].includes(status) && (
        <div className="startup-recovery" role={status === 'error' ? 'alert' : 'status'}>
          <p>{status === 'error' ? 'Startup playback was interrupted.' : autoplayBlocked ? 'Tap to play the PS5 startup.' : 'Startup is paused.'}</p>
          <button className="btn btn--primary" autoFocus onClick={() => start(status === 'error')}>
            {status === 'error' ? 'Retry startup' : autoplayBlocked ? 'Play startup' : 'Resume startup'}
          </button>
          <button className="btn" onClick={finish}>Continue to home</button>
        </div>
      )}
    </section>
  )
}
