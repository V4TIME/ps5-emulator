import { useCallback, useEffect, useRef, useState } from 'react'
import { useSystem } from '../system/SystemContext.jsx'
import { SCENES, HOME_CONTROLS, sceneControls } from '../system/recording.js'

const VIDEO = `${import.meta.env.BASE_URL}gta6-opening.mp4`

export default function OpeningScreen({ onComplete }) {
  const { notify } = useSystem()
  const videoRef = useRef(null)
  const frameRef = useRef(null)
  const pendingRef = useRef(null)
  const [scene, setScene] = useState(0)
  const [status, setStatus] = useState('loading')
  const [navigation, setNavigation] = useState(0)
  const [buffering, setBuffering] = useState(false)

  const unavailable = useCallback(() => notify('Update in progress'), [notify])

  const seek = useCallback((time, nextScene = scene) => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2) {
      setScene(nextScene)
      setStatus('paused')
      return
    }
    pendingRef.current = nextScene
    setBuffering(false)
    setStatus('seeking')
    video.currentTime = time
  }, [scene])

  const back = useCallback(() => {
    if (scene === 0) return unavailable()
    const previous = scene - 1
    setNavigation(0)
    seek(SCENES[previous].time, previous)
  }, [scene, seek, unavailable])

  const play = useCallback(async () => {
    const video = videoRef.current
    if (!video || status !== 'paused') return
    if (scene === SCENES.length - 1) return onComplete()
    // Orientation locking requires fullscreen and is not supported in every browser.
    // The Android activity is landscape; browsers that reject this retain letterboxing.
    if (window.matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) {
      frameRef.current?.closest('.app')?.requestFullscreen?.().then(() => {
        window.screen.orientation?.lock?.('landscape').catch(() => {})
      }).catch(() => {})
    }
    setStatus('playing')
    try {
      await video.play()
    } catch {
      setStatus('paused')
      notify('Tap Play Game or Continue to resume')
    }
  }, [scene, status, onComplete, notify])

  // Decode to the target frame before exposing its hit areas. Video-frame callbacks
  // follow media time; timers alone can race decoding or background throttling.
  useEffect(() => {
    if (status !== 'playing') return undefined
    const video = videoRef.current
    const target = SCENES[scene + 1].time
    let callback
    let cancelled = false
    const tick = () => {
      if (cancelled) return
      if (video.currentTime >= target - 1 / 60) {
        seek(target, scene + 1)
        return
      }
      callback = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(tick)
        : requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelled = true
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(callback)
      else cancelAnimationFrame(callback)
    }
  }, [scene, status, seek])

  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.target?.closest('button, input')) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        play()
      } else if (event.key === 'Escape' || event.key === 'Backspace') {
        event.preventDefault()
        if (status === 'paused') back()
      }
    }
    const onVisibility = () => {
      if (document.hidden && status === 'playing') {
        seek(SCENES[scene].time)
      }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('visibilitychange', onVisibility)
    window.__gtaBack = () => {
      if (status === 'paused') back()
      return 'handled'
    }
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onVisibility)
      delete window.__gtaBack
    }
  }, [back, play, scene, seek, status])

  const activate = (action) => {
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

  return (
    <section
      ref={frameRef}
      className="screen screen--video screen--opening recorded-console"
      aria-label="Fan-made interactive PS5 recording"
      data-checkpoint={scene}
      data-status={status}
      data-scene={SCENES[scene].id}
    >
      <div className="video-stage">
        <div className="video-frame opening-frame">
          <video
            ref={videoRef}
            className="opening-video"
            src={VIDEO}
            preload="auto"
            playsInline
            onLoadedData={() => setStatus((current) => current === 'loading' ? 'paused' : current)}
            onSeeked={() => {
              if (pendingRef.current === null) return
              setScene(pendingRef.current)
              pendingRef.current = null
              setStatus('paused')
            }}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => setBuffering(false)}
            onCanPlay={() => setBuffering(false)}
            onEnded={() => {
              if (scene === SCENES.length - 1) seek(82.3, 6)
              else setStatus('error')
            }}
            onError={() => setStatus('error')}
          />
          {status === 'paused' && (
            <div className="opening-hotspots" aria-label={`${SCENES[scene].label} controls`}>
              {controls.map(({ id, label, action, rect }) => (
                <button
                  key={id}
                  type="button"
                  className="opening-hotspot"
                  aria-label={label}
                  data-control={id}
                  style={{ left: `${rect[0] / 12.8}%`, top: `${rect[1] / 7.2}%`, width: `${rect[2] / 12.8}%`, height: `${rect[3] / 7.2}%` }}
                  onClick={() => activate(action)}
                />
              ))}
            </div>
          )}
          {status === 'error' && (
            <div className="recording-error" role="alert">
              <p>The supplied recording could not be loaded.</p>
              <button className="btn btn--primary" onClick={() => { setStatus('loading'); videoRef.current?.load() }}>Retry video</button>
            </div>
          )}
          {(status === 'loading' || (status === 'playing' && buffering)) && (
            <span className="recording-loading" role="status">Loading…</span>
          )}
        </div>
      </div>
    </section>
  )
}
