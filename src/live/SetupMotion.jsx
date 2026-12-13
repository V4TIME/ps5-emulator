import { useLayoutEffect, useRef, useState } from 'react'
import { CHOICE_CLIPS, SETUP_OPTIONS, sceneFrame } from '../system/recording.js'
import './setup-motion.css'

// Indexed by the Rust motion ID, including the separate entry into Small.
const clips = [null, ...CHOICE_CLIPS.navigation.flat(), 'text-page.mp4', ...CHOICE_CLIPS.textSize.flat()]

function paintEndpoint(canvas, video) {
  // Keep the supplied title, hint and minimap; cover just the two baked control rows.
  const ctx = canvas.getContext('2d')
  ctx.drawImage(video, 0, 0, 1280, 720)
  ctx.drawImage(canvas, 410, 364, 460, 2, 410, 364, 460, 61)
  ctx.drawImage(canvas, 940, 656, 340, 2, 940, 658, 340, 62)
}

function Endpoint({ route, draft, canvas }) {
  useLayoutEffect(() => {
    const nav = route === 'navigation'
    const { source, time } = sceneFrame(nav ? 1 : 2, { navigation: draft, textSize: draft })
    const video = document.createElement('video')
    let target = time, ticks = 0, stopped = false
    function stop() {
      if (stopped) return
      stopped = true
      clearInterval(watch)
      video.onloadedmetadata = video.onloadeddata = video.onseeked = video.onerror = null
      video.removeAttribute('src')
      video.load()
    }
    function fail() {
      if (stopped) return
      // A missing destination frame must not leave another choice's hint onscreen.
      canvas.current.getContext('2d')?.clearRect(0, 0, 1280, 720)
      stop()
    }
    function draw() {
      if (stopped) return
      if (target === 'end') {
        if (!Number.isFinite(video.duration) || video.duration <= 0) return
        target = Math.max(0, video.duration - 0.001)
        try { video.currentTime = target } catch { fail() }
        return
      }
      if (video.seeking || video.readyState < 2 || Math.abs(video.currentTime - target) > 0.05) return
      try { paintEndpoint(canvas.current, video) } catch { return } // Retry a discarded frame on the next tick.
      stop()
    }
    const watch = setInterval(() => ++ticks > 50 ? fail() : draw(), 100)
    video.onloadedmetadata = video.onloadeddata = video.onseeked = draw
    video.onerror = fail
    video.muted = video.playsInline = true
    video.preload = 'auto'
    video.src = `${import.meta.env.BASE_URL}${source}`
    return stop
  }, [route, draft, canvas])
  return <canvas ref={canvas} width="1280" height="720" aria-hidden="true"/>
}

function MotionClip({ view, send, canvas }) {
  const ref = useRef(null)
  const [playing, setPlaying] = useState(false)
  const { motion, operation, prefs } = view
  useLayoutEffect(() => {
    const video = ref.current
    const controller = new AbortController()
    const { signal } = controller
    let hostPaused = false, suspended = true, request = 0, last = 0, idle = 0
    const blocked = () => signal.aborted || hostPaused || document.hidden
    function finish(completed = false) {
      if (blocked() || suspended) return
      controller.abort()
      video.pause()
      // Entry already owns the Small endpoint. Only a choice change retires a hint.
      const surface = canvas.current
      if (motion !== 5) surface.getContext('2d')?.clearRect(0, 0, surface.width, surface.height)
      if (completed) {
        try { paintEndpoint(surface, video) } catch { /* Decoder discarded the last frame. */ }
      }
      send('motionDone', operation)
    }
    function ended() {
      if (video.ended && video.currentSrc === video.src && !video.seeking && !video.error &&
          video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0) finish(true)
    }
    function sync() {
      if (signal.aborted) return
      if (blocked()) {
        suspended = true
        video.pause()
        return
      }
      if (!suspended) return
      suspended = false
      idle = 0
      if (video.error || prefs.reduceMotion) return finish()
      if (video.ended) return ended()
      const id = ++request
      video.play().catch(() => { if (id === request) finish() })
    }
    const pause = () => { hostPaused = true; sync() }
    window.__gtaPause = pause
    window.__gtaResume = () => { hostPaused = false; sync() }
    document.addEventListener('visibilitychange', sync, { signal })
    video.addEventListener('playing', () => {
      if (blocked()) return video.pause()
      if (!video.paused && video.readyState >= 2) setPlaying(true)
    }, { signal })
    video.addEventListener('ended', ended, { signal })
    video.addEventListener('error', () => { if (video.error) finish() }, { signal })
    // WebView may omit ended or stall without an error. Count only foreground stalls.
    const watch = setInterval(() => {
      if (blocked() || suspended) return
      if (video.ended) ended()
      if (video.error || ++idle >= 50) return finish()
      if (video.readyState >= 2 && video.currentTime > last) {
        last = video.currentTime
        idle = 0
        setPlaying(true)
      }
    }, 100)
    signal.addEventListener('abort', () => clearInterval(watch), { once: true })
    video.volume = prefs.volume / 100
    video.muted = Boolean(prefs.mute)
    video.defaultPlaybackRate = video.playbackRate = 1
    video.src = `${import.meta.env.BASE_URL}transitions/${clips[motion]}`
    sync()
    return () => {
      controller.abort()
      video.pause()
      video.removeAttribute('src')
      video.load()
      if (window.__gtaPause === pause) { delete window.__gtaPause; delete window.__gtaResume }
    }
  }, [view, canvas])
  return <video ref={ref} data-playing={playing} playsInline disablePictureInPicture preload="auto" aria-hidden="true"/>
}

export default function SetupMotion({ view, send, advance }) {
  const canvas = useRef(null)
  const { route, draft, motion, operation, save } = view
  const nav = route === 'navigation'
  const options = nav ? SETUP_OPTIONS.navigation : SETUP_OPTIONS.textSize
  const title = nav ? 'Navigation experience' : 'UI text size'
  const proceed = save === 3 ? 'Use for this session' : 'Continue'
  return <section className="setup-motion" data-motion={motion} aria-label={title}>
    <div className="motion-stage" style={{ '--choice-size': nav ? 17 : [17, 20, 24, 27][draft] }}>
      <h1>{title}</h1>
      <Endpoint key={view.prefs.reduceMotion ? `${route}-${draft}` : route} route={route} draft={draft} canvas={canvas}/>
      {!!motion && <MotionClip key={operation} view={view} send={send} canvas={canvas}/>}
      <div className="motion-selector">
        <button aria-label="Previous choice" disabled={!!motion || !draft} onClick={() => send('prev')}><i/></button>
        <span aria-live="polite">{!nav && draft === 0 ? 'Small (Default)' : options[draft].label}</span>
        <button aria-label="Next choice" disabled={!!motion || draft === options.length - 1} onClick={() => send('next')}><i/></button>
        <div className="motion-dots" aria-hidden="true">{options.map(({ label }, i) => <i key={label} className={i === draft ? 'selected' : ''}/>)}</div>
      </div>
      <footer>
        <button aria-label={proceed} disabled={!!motion} onClick={advance}>{proceed}<i aria-hidden="true"/></button>
        <button aria-label="Back" onClick={() => send('back')}>Back<i aria-hidden="true"/></button>
      </footer>
    </div>
  </section>
}
