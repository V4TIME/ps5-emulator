import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSystem } from '../system/SystemContext.jsx'
import { SCENES, HOME_CONTROLS, HOME_SIZE, sceneControls } from '../system/recording.js'

const VIDEO = `${import.meta.env.BASE_URL}gta6-opening.mp4`
const HOME_IMAGE = `${import.meta.env.BASE_URL}gta6-home.jpg`
const IS_NATIVE = navigator.userAgent.includes('GTA6EmulatorApp')

export default function OpeningScreen({ onComplete }) {
  const { notify } = useSystem()
  const videoRef = useRef(null)
  const frameRef = useRef(null)
  const pendingRef = useRef(null)
  const blobRef = useRef(null)
  const loadAbortRef = useRef(null)
  const statusRef = useRef('paused')
  const sceneRef = useRef(0)
  const keyboardRef = useRef(false)
  const focusRef = useRef(null)
  const [scene, setScene] = useState(0)
  // Android may defer loadeddata until a user presses Play. Never gate the
  // supplied home image or its Play button on video preloading.
  const [status, setStatus] = useState('paused')
  const [navigation, setNavigation] = useState(0)
  const [buffering, setBuffering] = useState(false)

  const changeStatus = useCallback((next) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const changeScene = useCallback((next) => {
    sceneRef.current = next
    setScene(next)
  }, [])

  const stop = useCallback(() => {
    loadAbortRef.current?.abort()
    loadAbortRef.current = null
    pendingRef.current = null
    videoRef.current?.pause()
    setBuffering(false)
  }, [])

  const home = useCallback((resetSource = false) => {
    focusRef.current = null
    changeStatus('paused')
    changeScene(0)
    stop()
    setNavigation(0)
    const video = videoRef.current
    if (resetSource) {
      video.removeAttribute('src')
      video.load()
      if (blobRef.current) URL.revokeObjectURL(blobRef.current)
      blobRef.current = null
      if (!IS_NATIVE) video.src = VIDEO
    } else if (video.readyState >= 1) {
      video.currentTime = 0
    }
  }, [changeScene, changeStatus, stop])

  const fail = useCallback(() => {
    changeStatus('error')
    stop()
  }, [changeStatus, stop])

  useEffect(() => () => {
    loadAbortRef.current?.abort()
    videoRef.current?.pause()
    if (blobRef.current) URL.revokeObjectURL(blobRef.current)
  }, [])

  useLayoutEffect(() => {
    if (!keyboardRef.current) return
    const control = focusRef.current?.scene === scene ? focusRef.current.control : null
    const target = status === 'error' ? '.recording-error button'
      : status === 'paused' ? `[data-control="${control || (scene === 0 ? 'play' : scene === SCENES.length - 1 ? 'back' : 'continue')}"]` : null
    if (target) {
      frameRef.current?.querySelector(target)?.focus({ preventScroll: true })
      focusRef.current = null
    }
  }, [scene, status])

  const unavailable = useCallback(() => notify('Update in progress'), [notify])

  const seek = useCallback((time, nextScene = sceneRef.current) => {
    const video = videoRef.current
    if (!video) return
    if (nextScene === 0) return home()
    if (keyboardRef.current) focusRef.current = { scene: sceneRef.current, control: document.activeElement?.dataset.control }
    changeStatus('seeking')
    stop()
    if (video.readyState < 1) return fail()
    if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2 && !video.seeking) {
      changeScene(nextScene)
      changeStatus('paused')
      return
    }
    pendingRef.current = { scene: nextScene, time, startedAt: performance.now() }
    try {
      video.currentTime = time
    } catch {
      fail()
    }
  }, [changeScene, changeStatus, home, stop, fail])

  const completeSeek = useCallback(() => {
    const pending = pendingRef.current
    const video = videoRef.current
    if (statusRef.current !== 'seeking' || !pending || video.seeking
      || video.readyState < 2 || Math.abs(video.currentTime - pending.time) > 0.04) return
    changeScene(pending.scene)
    pendingRef.current = null
    changeStatus('paused')
  }, [changeScene, changeStatus])

  useEffect(() => {
    if (status !== 'seeking') return undefined
    const timer = window.setInterval(() => {
      completeSeek()
      if (statusRef.current === 'seeking' && pendingRef.current
        && performance.now() - pendingRef.current.startedAt >= 20000) fail()
    }, 100)
    return () => window.clearInterval(timer)
  }, [status, completeSeek, fail])

  const handleEnded = useCallback(() => {
    const video = videoRef.current
    const atNaturalEnd = video?.ended
      || (video?.duration > 0 && video.currentTime >= video.duration - 0.05)
    if (!atNaturalEnd || statusRef.current !== 'playing') return
    const next = sceneRef.current + 1
    if (SCENES[next] && video.duration >= SCENES[next].time) seek(SCENES[next].time, next)
    else fail()
  }, [seek, fail])

  const back = useCallback(() => {
    const scene = sceneRef.current
    if (statusRef.current === 'error') {
      home(true)
      return 'handled'
    }
    if (statusRef.current !== 'paused') {
      setNavigation(0)
      seek(SCENES[scene].time, scene)
      return 'handled'
    }
    if (scene === 0) return 'exit'
    const previous = scene - 1
    setNavigation(0)
    seek(SCENES[previous].time, previous)
    return 'handled'
  }, [seek, home])

  const play = useCallback(async () => {
    const scene = sceneRef.current
    const video = videoRef.current
    if (!video || statusRef.current !== 'paused' || document.hidden) return
    if (scene === SCENES.length - 1) return onComplete()
    // Orientation locking requires fullscreen and is not supported in every browser.
    // The Android activity is landscape; browsers that reject this retain letterboxing.
    if (!IS_NATIVE && window.matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) {
      frameRef.current?.closest('.app')?.requestFullscreen?.().then(() => {
        window.screen.orientation?.lock?.('landscape').catch(() => {})
      }).catch(() => {})
    }
    changeStatus('playing')
    setBuffering(true)
    const controller = new AbortController()
    loadAbortRef.current = controller
    try {
      if (IS_NATIVE && !blobRef.current) {
        // A local Blob avoids Android WebView's separate media/range loader.
        // shortcut: buffers the supplied 11 MB clip; stream if the clip grows.
        const response = await fetch(VIDEO, { signal: controller.signal })
        if (!response.ok) throw new Error('Recording could not be read')
        const blob = await response.blob()
        if (controller.signal.aborted) return
        if (!blob.size) throw new Error('Recording is empty')
        blobRef.current = URL.createObjectURL(blob)
        video.src = blobRef.current
      }
      if (controller.signal.aborted) return
      await video.play()
    } catch (error) {
      // Superseded work must never change the state of a newer operation.
      if (controller.signal.aborted || loadAbortRef.current !== controller) return
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        seek(SCENES[scene].time, scene)
        notify('Tap Play Game or Continue to resume')
      } else {
        fail()
      }
    }
  }, [onComplete, notify, changeStatus, seek, fail])

  // Decode to the target frame before exposing its hit areas. Video-frame callbacks
  // follow media time; timers alone can race decoding or background throttling.
  useEffect(() => {
    if (status !== 'playing') return undefined
    const video = videoRef.current
    const target = SCENES[scene + 1].time
    const operation = loadAbortRef.current
    let lastTime = video.currentTime
    let lastProgressAt = performance.now()
    let callback
    let cancelled = false
    const active = () => !cancelled && statusRef.current === 'playing'
      && sceneRef.current === scene && loadAbortRef.current === operation && !operation?.signal.aborted
    const tick = () => {
      if (!active()) return
      if (video.currentTime >= target - 1 / 60) {
        seek(target, scene + 1)
        return
      }
      if (video.currentTime > lastTime + 0.001) {
        lastTime = video.currentTime
        lastProgressAt = performance.now()
        setBuffering(false)
      } else if (performance.now() - lastProgressAt >= 20000) fail()
    }
    const frame = () => {
      tick()
      if (!active()) return
      callback = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(frame)
        : requestAnimationFrame(frame)
    }
    // WebView can lose frame callbacks or stall without a waiting event.
    const timer = window.setInterval(tick, 100)
    frame()
    return () => {
      cancelled = true
      window.clearInterval(timer)
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(callback)
      else cancelAnimationFrame(callback)
    }
  }, [scene, status, seek, fail])

  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.target?.closest('input, textarea, select, [contenteditable="true"]')) return
      keyboardRef.current = true
      if (event.key === 'Escape' || event.key === 'Backspace') {
        event.preventDefault()
        if (!event.repeat) back()
      } else if (event.key === 'Enter' || event.key === ' ') {
        if (event.repeat) return event.preventDefault()
        if (event.target?.closest('button')) return
        event.preventDefault()
        play()
      }
    }
    const suspend = () => {
      if (videoRef.current?.ended || videoRef.current?.currentTime >= videoRef.current?.duration - 0.05) {
        handleEnded()
        return
      }
      if (statusRef.current === 'playing' || statusRef.current === 'seeking') {
        setNavigation(0)
        seek(SCENES[sceneRef.current].time)
      }
    }
    const onVisibility = () => { if (document.hidden) suspend() }
    const onPointer = () => { keyboardRef.current = false }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    document.addEventListener('visibilitychange', onVisibility)
    window.__gtaBack = back
    window.__gtaPause = suspend
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      delete window.__gtaBack
      delete window.__gtaPause
    }
  }, [back, handleEnded, play, scene, seek, status])

  const activate = (action) => {
    if (statusRef.current !== 'paused') return
    if (action === 'continue') return play()
    if (action === 'back') return back()
    if (action === 'settings' && scene === 5) return seek(82.3, 6)
    if (action === 'navigation-left' || action === 'navigation-right') {
      const direction = action === 'navigation-left' ? -1 : 1
      const next = (navigation + direction + 3) % 3
      setNavigation(next)
      return seek([42, 46, 54][next])
    }
    return unavailable()
  }

  const controls = scene === 0 ? HOME_CONTROLS : sceneControls(scene)
  const showHome = scene === 0 && status === 'paused'
  const frameHeight = showHome ? HOME_SIZE[1] : 720

  return (
    <section
      ref={frameRef}
      className="screen screen--video screen--opening recorded-console"
      aria-label="Fan-made interactive PS5 recording"
      data-checkpoint={scene}
      data-status={status}
      data-scene={SCENES[scene].id}
      aria-busy={status === 'seeking' || (status === 'playing' && buffering)}
    >
      <div className="video-stage">
        <div className={`video-frame opening-frame${showHome ? ' opening-frame--home' : ''}`}>
          <video
            ref={videoRef}
            className="opening-video"
            src={IS_NATIVE ? undefined : VIDEO}
            poster={HOME_IMAGE}
            preload="auto"
            playsInline
            onSeeked={completeSeek}
            onLoadedData={completeSeek}
            onCanPlay={completeSeek}
            onWaiting={() => { if (statusRef.current === 'playing') setBuffering(true) }}
            onPlaying={() => {
              if (videoRef.current.paused) return
              if (statusRef.current !== 'playing' || document.hidden) {
                videoRef.current.pause()
                if (document.hidden) window.__gtaPause?.()
              } else setBuffering(false)
            }}
            onPause={() => {
              if (statusRef.current !== 'playing' || !videoRef.current.paused) return
              if (videoRef.current.ended || videoRef.current.currentTime >= videoRef.current.duration - 0.05) handleEnded()
              else window.__gtaPause?.()
            }}
            onEnded={handleEnded}
            onError={() => { if (videoRef.current.error && (statusRef.current !== 'paused' || sceneRef.current !== 0)) fail() }}
          />
          {showHome && <img className="recording-home" src={HOME_IMAGE} alt="" draggable="false" />}
          {status === 'paused' && (
            <div className="opening-hotspots" aria-label={`${SCENES[scene].label} controls`}>
              {controls.map(({ id, label, action, rect }) => (
                <button
                  key={id}
                  type="button"
                  className="opening-hotspot"
                  aria-label={label}
                  data-control={id}
                  style={{ left: `${rect[0] / 12.8}%`, top: `${rect[1] / frameHeight * 100}%`, width: `${rect[2] / 12.8}%`, height: `${rect[3] / frameHeight * 100}%` }}
                  onClick={() => activate(action)}
                />
              ))}
            </div>
          )}
          {status === 'error' && (
            <div className="recording-error" role="alert">
              <p>The supplied recording could not be loaded. Return home and tap Play Game to retry.</p>
              <button className="btn btn--primary" onClick={() => home(true)}>Return home</button>
            </div>
          )}
          {(status === 'seeking' || (status === 'playing' && buffering)) && (
            <span className="recording-loading" role="status">Loading…</span>
          )}
        </div>
      </div>
    </section>
  )
}
