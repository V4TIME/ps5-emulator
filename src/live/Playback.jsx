import { useLayoutEffect, useRef, useState } from 'react'

const intro = ['ps5-startup.mp4']
const opening = ['transitions/loading.mp4', 'transitions/loading-page.mp4']

// A distinct video element per clip keeps old WebView events away from its successor.
export default function Playback({ view, send, selection }) {
  const replay = view.route === 'player'
  const clips = view.route === 'startup' ? intro : replay ? opening.slice(selection) : opening
  const [index, setIndex] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [phase, setPhase] = useState('loading')
  const video = useRef(null), resume = useRef(null), frame = useRef(null)
  const close = useRef(null)
  useLayoutEffect(() => {
    // Clear in the same paint that makes the decoded video visible.
    if (phase === 'playing' && frame.current) frame.current.width = 0
  }, [phase])
  useLayoutEffect(() => {
    const player = video.current, controller = new AbortController()
    player.volume = view.prefs.volume / 100
    player.muted = Boolean(view.prefs.mute)
    const { signal } = controller
    let src, suspended = false, hostPaused = false, nativePaused = false
    let request = 0, last = 0, idle = 0
    const stop = () => {
      controller.abort()
      player.pause()
      player.removeAttribute('src')
      player.load()
      if (src) URL.revokeObjectURL(src)
    }
    function fail() {
      if (signal.aborted) return
      if (document.hidden || hostPaused) return pause()
      stop()
      if (replay) setPhase('error')
      else send('failed', view.mediaId)
    }
    function pause() {
      if (signal.aborted) return
      suspended = true
      if (src) player.pause()
      else stop() // Cancel pending bytes; Resume starts a fresh load.
      setPhase('paused')
    }
    function checkError() {
      if (player.error) fail()
    }
    function end() {
      if (signal.aborted || !request || suspended || player.currentSrc !== src || player.seeking || player.error ||
          !player.ended || !Number.isFinite(player.duration) || player.duration <= 0 || player.readyState < 2) return false
      if (document.hidden) return pause()
      if (replay && index + 1 === clips.length) {
        nativePaused = true
        setPhase('ended')
      } else {
        const canvas = frame.current
        if (index + 1 < clips.length && canvas && player.videoWidth && player.videoHeight) {
          canvas.width = player.videoWidth
          canvas.height = player.videoHeight
          try {
            canvas.getContext('2d')?.drawImage(player, 0, 0, canvas.width, canvas.height)
          } catch { /* A discarded decoder frame must not block the next clip. */ }
        }
        stop()
        if (index + 1 < clips.length) setIndex(index + 1)
        else send('ended', view.mediaId)
      }
      return true
    }
    function play() {
      if (signal.aborted) return
      if (document.hidden) return pause()
      hostPaused = false
      if (player.error) return fail()
      suspended = false
      nativePaused = false
      idle = 0
      setPhase('loading')
      if (player.ended) return end()
      const id = ++request
      player.play().catch(error => {
        if (signal.aborted || suspended || id !== request || error.name === 'AbortError') return
        if (error.name === 'NotAllowedError') pause()
        else fail()
      })
    }
    resume.current = () => src ? play() : setAttempt(attempt + 1)
    // Android may pause before visibility changes. Recheck errors, never autoplay on return.
    const suspend = () => { hostPaused = true; pause() }
    window.__gtaPause = suspend
    window.__gtaResume = () => { hostPaused = false; checkError() }
    document.addEventListener('visibilitychange', () => document.hidden ? pause() : checkError(), { signal })
    function reveal() {
      if (suspended || document.hidden) return pause()
      if (signal.aborted || !request || player.currentSrc !== src || player.paused || player.error || player.readyState < 2) return
      nativePaused = false
      setPhase('playing')
    }
    player.addEventListener('playing', reveal, { signal })
    player.addEventListener('pause', () => {
      if (!request || suspended || !player.paused || player.ended) return
      if (!replay || document.hidden) return pause()
      // Keep native play and seek accessible during an ordinary replay pause.
      request++
      nativePaused = true
      setPhase('native-paused')
    }, { signal })
    player.addEventListener('ended', end, { signal })
    player.addEventListener('error', checkError, { signal })
    setPhase('loading')
    const watch = setInterval(() => {
      if (signal.aborted || suspended) return
      if (document.hidden) return pause()
      if (player.ended && end()) return
      if (nativePaused && player.paused && !player.ended) return
      if (src && !player.ended && !player.seeking && player.readyState >= 2 && player.currentTime !== last) {
        // Some WebViews advance the decoder without delivering `playing`.
        if (player.currentTime > last) reveal()
        last = player.currentTime
        idle = 0
      } else if (++idle >= 100) fail()
    }, 200)
    signal.addEventListener('abort', () => clearInterval(watch), { once: true })
    if (document.hidden) pause()
    else fetch(`${import.meta.env.BASE_URL}${clips[index]}`, { signal }).then(async response => {
      if (signal.aborted) return
      if (!response.ok) throw new Error('Missing clip')
      const blob = await response.blob()
      if (signal.aborted) return
      if (!blob.size) throw new Error('Empty clip')
      src = URL.createObjectURL(blob)
      player.src = src
      if (!suspended) play()
    }).catch(fail)
    return () => {
      if (!signal.aborted) stop()
      if (window.__gtaPause === suspend) { delete window.__gtaPause; delete window.__gtaResume }
    }
  }, [view, index, attempt, selection])
  return <section className="playback" data-phase={phase} aria-busy={phase === 'loading'}>
    <video key={`${index}-${attempt}`} ref={video} controls={replay} controlsList="nofullscreen nodownload noremoteplayback" disablePictureInPicture playsInline preload="auto" aria-label={view.route === 'startup' ? 'PS5 startup' : 'Opening'} />
    {clips.length > 1 && <canvas ref={frame} width={0} height={0} aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />}
    {phase === 'paused' && <div className="recovery"><button autoFocus onClick={({ currentTarget }) => {
      if (document.activeElement === currentTarget) close.current?.focus({ preventScroll: true })
      resume.current()
    }}>
      {view.route === 'startup' ? 'Resume startup' : 'Resume playback'}</button>
      {!replay && <button onClick={() => send('back')}>{view.route === 'startup' ? 'Return home' : 'Back'}</button>}</div>}
    {phase === 'error' && <div className="recovery"><button autoFocus onClick={() => setAttempt(attempt + 1)}>Retry playback</button></div>}
    {replay && <button ref={close} className="close" onClick={() => send('back')}>Close</button>}
  </section>
}
