import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSystem } from '../system/SystemContext.jsx'
import { SCENES, HOME_CONTROLS, HOME_SIZE, OPENING_CLIPS, RECORDING, SETUP_OPTIONS, sceneControls, sceneFrame, choiceClip } from '../system/recording.js'

const HOME_IMAGE = new URL(`${import.meta.env.BASE_URL}gta6-home.jpg`, document.baseURI).href
const IS_NATIVE = navigator.userAgent.includes('GTA6EmulatorApp')

function operationTimeout(callback, signal) {
  let elapsed = 0
  let previous = performance.now()
  const timer = window.setInterval(() => {
    const now = performance.now()
    // A suspended event loop must not spend its timeout while other apps are open.
    elapsed += document.hidden ? 0 : Math.max(0, Math.min(now - previous, 200))
    previous = now
    if (!signal.aborted && elapsed >= 20000) callback()
  }, 100)
  const clear = () => window.clearInterval(timer)
  signal.addEventListener('abort', clear, { once: true })
  return () => { clear(); signal.removeEventListener('abort', clear) }
}

// Keep the decoded still over the player through its first compositor handoff.
function presentFrame(video, signal, targetTime) {
  return new Promise((resolve, reject) => {
    let frame, paint
    const finish = error => {
      video.cancelVideoFrameCallback?.(frame)
      cancelAnimationFrame(paint)
      signal.removeEventListener('abort', abort)
      error ? reject(error) : resolve()
    }
    const abort = () => finish(new DOMException('Playback cancelled', 'AbortError'))
    if (signal.aborted) return abort()
    signal.addEventListener('abort', abort, { once: true })
    const presented = (_, metadata) => {
      if (targetTime === undefined || Math.abs(metadata.mediaTime - targetTime) < 0.04) finish()
      else frame = video.requestVideoFrameCallback(presented)
    }
    if (video.requestVideoFrameCallback) frame = video.requestVideoFrameCallback(presented)
    // Missing WebView frame callbacks must not strand an otherwise decoded frame.
    paint = requestAnimationFrame(() => {
      paint = requestAnimationFrame(() => {
        if (!video.seeking && video.readyState >= 2) finish()
      })
    })
  })
}

// Metadata alone is insufficient: never expose or play an undecoded seek target.
function prepareFrame(video, time, signal) {
  return new Promise((resolve, reject) => {
    let requested = false
    let target
    const finish = error => {
      window.clearInterval(timer)
      signal.removeEventListener('abort', abort)
      error ? reject(error) : resolve(target)
    }
    const abort = () => finish(new DOMException('Playback cancelled', 'AbortError'))
    const check = () => {
      if (signal.aborted) return abort()
      if (video.error) return finish(new Error('Decoder unavailable'))
      if (video.readyState < 1) return
      if (!Number.isFinite(video.duration) || video.duration <= 0) return
      target ??= time === 'end' ? video.duration - 0.001 : time
      if (!Number.isFinite(target) || target < 0 || video.duration <= target) return finish(new Error('Incomplete recording'))
      if (!requested) {
        requested = true
        try { video.currentTime = target } catch (error) { return finish(error) }
      }
      if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - target) < 0.02) finish()
    }
    const timer = window.setInterval(check, 100)
    signal.addEventListener('abort', abort, { once: true })
    check()
  })
}

export default function OpeningScreen({ onComplete, focusOnMount = false }) {
  const { notify, setup, updateSetup, storageIssue } = useSystem()
  const videoRef = useRef(null)
  const frameRef = useRef(null)
  const stillRef = useRef(null)
  const retryTargetRef = useRef(null)
  const resumeTargetRef = useRef(null)
  const committedRef = useRef(null)
  const setupRef = useRef(setup)
  setupRef.current = setup
  const blobsRef = useRef(new Map())
  // Nothing is prefetched before Play: the opening clips load in sequence.
  const sourceRef = useRef(null)
  const loadAbortRef = useRef(null)
  const statusRef = useRef('paused')
  const sceneRef = useRef(0)
  const keyboardRef = useRef(focusOnMount)
  const focusRef = useRef(null)
  const [scene, setScene] = useState(0)
  // Android may defer loadeddata until a user presses Play. Never gate the
  // supplied home image or its Play button on video preloading.
  const [status, setStatus] = useState('paused')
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
    videoRef.current?.pause()
    setBuffering(false)
  }, [])

  const resetSource = useCallback(() => {
    const video = videoRef.current
    video.removeAttribute('src')
    video.load()
    sourceRef.current = null
    frameRef.current?.removeAttribute('data-source')
    for (const blob of blobsRef.current.values()) URL.revokeObjectURL(blob)
    blobsRef.current.clear()
  }, [])

  const home = useCallback((reset = false) => {
    focusRef.current = null
    resumeTargetRef.current = null
    retryTargetRef.current = null
    committedRef.current = null
    changeStatus('paused')
    changeScene(0)
    stop()
    frameRef.current?.style.removeProperty('--recording-fill')
    const video = videoRef.current
    if (reset) {
      // Keep the last decoded frame over the player until the home photo renders.
      stillRef.current?.classList.remove('is-hidden')
      resetSource()
    } else if (video.readyState >= 1) {
      video.currentTime = 0
    }
  }, [changeScene, changeStatus, stop, resetSource])

  const fail = useCallback(() => {
    changeStatus(document.hidden ? 'suspended' : 'error')
    stop()
  }, [changeStatus, stop])

  const capture = useCallback(() => {
    const video = videoRef.current
    const canvas = stillRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    frameRef.current.style.setProperty('--recording-fill', `url("${canvas.toDataURL('image/jpeg', 0.7)}")`)
  }, [])

  const source = useCallback(async (file, controller) => {
    const video = videoRef.current
    if (video.error) resetSource()
    if (sourceRef.current === file) return
    const url = `${import.meta.env.BASE_URL}${file}`
    if (IS_NATIVE && !blobsRef.current.has(file)) {
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok) throw new Error('Bundled media unavailable')
      const blob = await response.blob()
      if (controller.signal.aborted) throw new DOMException('Cancelled', 'AbortError')
      if (!blob.size) throw new Error('Empty bundled media')
      // Only the finite bundled recording/choice set enters this cache.
      blobsRef.current.set(file, URL.createObjectURL(blob))
    }
    if (controller.signal.aborted) throw new DOMException('Cancelled', 'AbortError')
    // Keep only the fixed bundled set; aborted fetches never install a late source.
    video.src = IS_NATIVE ? blobsRef.current.get(file) : url
    sourceRef.current = file
    frameRef.current.dataset.source = file
    for (const [cachedFile, blob] of blobsRef.current) {
      if (cachedFile !== file) {
        URL.revokeObjectURL(blob)
        blobsRef.current.delete(cachedFile)
      }
    }
  }, [resetSource])

  useEffect(() => () => {
    loadAbortRef.current?.abort()
    videoRef.current?.pause()
    for (const blob of blobsRef.current.values()) URL.revokeObjectURL(blob)
    blobsRef.current.clear()
  }, [])

  useLayoutEffect(() => {
    if (!keyboardRef.current) return
    if (document.activeElement?.closest('a[href]')) return
    const control = focusRef.current?.scene === scene ? focusRef.current.control : null
    const target = status === 'error' ? '.recording-error button'
      : status === 'paused' ? `[data-control="${control || (scene === 0 ? 'play' : scene === SCENES.length - 1 ? 'back' : 'continue')}"]` : null
    if (target) {
      frameRef.current?.querySelector(target)?.focus({ preventScroll: true })
      focusRef.current = null
    }
  }, [scene, status])

  const unavailable = useCallback(() => notify('Update in progress'), [notify])

  const seek = useCallback(async (frame, nextScene = sceneRef.current, playClip = false) => {
    const video = videoRef.current
    if (!video) return
    if (nextScene === 0 && !OPENING_CLIPS.includes(frame.source)) return home(true)
    // A replacement seek supersedes any suspended destination.
    resumeTargetRef.current = null
    if (keyboardRef.current && document.activeElement?.dataset.control) {
      focusRef.current = { scene: sceneRef.current, control: document.activeElement.dataset.control }
    }
    // Even a failed capture must Retry this requested operation, never the cancelled playback.
    retryTargetRef.current = { frame, scene: nextScene, play: playClip }
    // React may batch the status render beyond the media-time mutation below.
    // Cover the full player now, before any source/seek work can expose another frame.
    try {
      // Keep the last visible frame even when the next clip has a different source.
      if (statusRef.current === 'playing' && video.readyState >= 2 && !video.seeking) capture()
      stillRef.current.classList.remove('is-hidden')
    } catch {
      return fail()
    }
    changeStatus('seeking')
    stop()
    const controller = new AbortController()
    loadAbortRef.current = controller
    const clearTimeout = operationTimeout(() => { if (loadAbortRef.current === controller) fail() }, controller.signal)
    try {
      await source(frame.source, controller)
      const targetTime = await prepareFrame(video, frame.time, controller.signal)
      await presentFrame(video, controller.signal, targetTime)
      if (controller.signal.aborted || loadAbortRef.current !== controller) return
      if (playClip) {
        changeStatus('starting')
        await video.play()
        await presentFrame(video, controller.signal)
        if (controller.signal.aborted || loadAbortRef.current !== controller) return
        changeStatus('playing')
        return
      }
      capture()
      committedRef.current = { frame, scene: nextScene, setup: { ...setupRef.current } }
      changeScene(nextScene)
      changeStatus('paused')
    } catch {
      if (!controller.signal.aborted && loadAbortRef.current === controller) fail()
    } finally {
      clearTimeout()
    }
  }, [changeScene, changeStatus, home, stop, fail, source, capture])

  // Hand off from the end of the current playback to the next phase. The
  // opening plays the supplied clips in sequence; a choice clip settles on its
  // own decoded endpoint instead of jumping to an unrelated frame.
  const finishClip = useCallback(() => {
    const target = retryTargetRef.current
    if (!target?.play || sourceRef.current !== target.frame.source) return fail()
    if (target.scene === 0) {
      const index = OPENING_CLIPS.indexOf(sourceRef.current)
      if (index >= 0 && index < OPENING_CLIPS.length - 1) {
        return seek({ source: OPENING_CLIPS[index + 1], time: 0 }, 0, true)
      }
      if (index !== OPENING_CLIPS.length - 1) return fail()
      return seek(sceneFrame(1, setupRef.current), 1)
    }
    return seek({ ...target.frame, time: 'end' }, target.scene)
  }, [seek, fail])

  const handleEnded = useCallback(() => {
    const video = videoRef.current
    const atNaturalEnd = video?.ended
      || (video?.duration > 0 && video.currentTime >= video.duration - 0.05)
    if (!atNaturalEnd || !['starting', 'playing'].includes(statusRef.current)) return
    finishClip()
  }, [finishClip])

  const back = useCallback(() => {
    const scene = sceneRef.current
    if (statusRef.current === 'error') {
      home(true)
      return 'handled'
    }
    if (statusRef.current !== 'paused') {
      // Back during the opening abandons the clip instead of jumping to its end.
      if (scene === 0) {
        home(true)
        return 'handled'
      }
      const target = retryTargetRef.current
      const committed = committedRef.current
      if (target?.scene === scene && committed?.scene === scene) {
        const key = ['navigation', 'textSize', 'subtitleSize'][scene - 1]
        if (key && setupRef.current[key] !== committed.setup[key]) {
          setupRef.current = { ...setupRef.current, [key]: committed.setup[key] }
          updateSetup(key, committed.setup[key])
        }
        seek(committed.frame, scene)
        return 'handled'
      }
      const frame = target?.scene === scene && target.play ? { ...target.frame, time: 'end' } : sceneFrame(scene, setupRef.current)
      seek(frame, scene)
      return 'handled'
    }
    if (scene === 0) return 'exit'
    const previous = scene - 1
    seek(sceneFrame(previous, setupRef.current), previous)
    return 'handled'
  }, [seek, home, updateSetup])

  const play = useCallback(async () => {
    const scene = sceneRef.current
    const video = videoRef.current
    if (!video || statusRef.current !== 'paused' || document.hidden) return
    if (scene === SCENES.length - 1) return onComplete()
    if (scene === 1 && setupRef.current.textSize === 0) {
      // Play the supplied Navigation Continue page instead of seeking a still.
      return seek({ ...sceneFrame(2, setupRef.current), time: 0 }, 2, true)
    }
    if (scene > 0) return seek(sceneFrame(scene + 1, setupRef.current), scene + 1)
    // Orientation locking requires fullscreen and is not supported in every browser.
    // The Android activity is landscape; browsers that reject this retain letterboxing.
    if (!IS_NATIVE && window.matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) {
      frameRef.current?.closest('.app')?.requestFullscreen?.().then(() => {
        window.screen.orientation?.lock?.('landscape').catch(() => {})
      }).catch(() => {})
    }
    changeStatus('seeking')
    setBuffering(true)
    const opening = OPENING_CLIPS[0]
    retryTargetRef.current = { frame: { source: opening, time: 0 }, scene: 0, play: true }
    const controller = new AbortController()
    loadAbortRef.current = controller
    const clearTimeout = operationTimeout(() => { if (loadAbortRef.current === controller) fail() }, controller.signal)
    try {
      await source(opening, controller)
      const targetTime = await prepareFrame(video, 0, controller.signal)
      await presentFrame(video, controller.signal, targetTime)
      if (controller.signal.aborted || loadAbortRef.current !== controller) return
      capture()
      changeStatus('starting')
      await video.play()
      await presentFrame(video, controller.signal)
      if (controller.signal.aborted || loadAbortRef.current !== controller) return
      changeStatus('playing')
    } catch (error) {
      // Superseded work must never change the state of a newer operation.
      if (controller.signal.aborted || loadAbortRef.current !== controller) return
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        home()
        notify('Tap Play Game or Continue to resume')
      } else {
        fail()
      }
    } finally {
      clearTimeout()
    }
  }, [onComplete, notify, changeStatus, seek, fail, source, home, capture])

  // Decode to the target frame before exposing its hit areas. Video-frame callbacks
  // follow media time; timers alone can race decoding or background throttling.
  useEffect(() => {
    if (status !== 'playing') return undefined
    const video = videoRef.current
    const target = video.duration > 0 ? video.duration - 0.001 : Infinity
    const operation = loadAbortRef.current
    let lastTime = video.currentTime
    let previousTick = performance.now()
    let stalledFor = 0
    let callback
    let cancelled = false
    const active = () => !cancelled && statusRef.current === 'playing'
      && sceneRef.current === scene && loadAbortRef.current === operation && !operation?.signal.aborted
    const tick = () => {
      if (!active()) return
      if (document.hidden) { fail(); return }
      const now = performance.now()
      const elapsed = Math.max(0, Math.min(now - previousTick, 200))
      previousTick = now
      if (video.currentTime >= target - 1 / 60) {
        finishClip()
        return
      }
      if (video.currentTime > lastTime + 0.001) {
        lastTime = video.currentTime
        stalledFor = 0
        setBuffering(false)
      } else {
        stalledFor += elapsed
        if (stalledFor >= 20000) fail()
      }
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
    video.addEventListener('timeupdate', tick)
    frame()
    return () => {
      cancelled = true
      window.clearInterval(timer)
      video.removeEventListener('timeupdate', tick)
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(callback)
      else cancelAnimationFrame(callback)
    }
  }, [scene, status, finishClip, fail])

  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented) return
      const range = event.target?.matches('input[type="range"]')
      if (!range && event.target?.closest('input, textarea, select, [contenteditable="true"]')) return
      keyboardRef.current = true
      if (event.key === 'Escape' || event.key === 'Backspace') {
        event.preventDefault()
        if (!event.repeat) back()
      } else if (!range && (event.key === 'Enter' || event.key === ' ')) {
        if (event.repeat) return event.preventDefault()
        if (event.target?.closest('button, a[href]')) {
          if (event.key === ' ' && event.target?.closest('a[href]')) event.preventDefault()
          return
        }
        event.preventDefault()
        play()
      }
    }
    const suspend = () => {
      if (['starting', 'playing', 'seeking'].includes(statusRef.current)
        || (statusRef.current === 'paused' && sceneRef.current > 0)) {
        const target = retryTargetRef.current
        if (target?.scene > 0) {
          resumeTargetRef.current = { ...target, frame: target.play ? { ...target.frame, time: 'end' } : target.frame, play: false }
        } else if (sceneRef.current === 0) {
          // An interrupted opening returns to the home photo and never autoplays.
          resumeTargetRef.current = null
        }
        // A hidden WebView may not decode seeks; retain its last committed still.
        changeStatus('suspended')
        stop()
      }
    }
    const resume = () => {
      if (document.hidden || statusRef.current !== 'suspended') return
      const target = resumeTargetRef.current
      resumeTargetRef.current = null
      if (target) seek(target.frame, target.scene)
      else if (sceneRef.current === 0) home(true)
      else seek(sceneFrame(sceneRef.current, setupRef.current), sceneRef.current)
    }
    const onVisibility = () => { if (document.hidden) suspend(); else resume() }
    const onPointer = () => { keyboardRef.current = false }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    document.addEventListener('visibilitychange', onVisibility)
    window.__gtaBack = back
    window.__gtaPause = suspend
    window.__gtaResume = resume
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      delete window.__gtaBack
      delete window.__gtaPause
      delete window.__gtaResume
    }
   }, [back, play, seek, changeStatus, stop, home])

  const activate = (action) => {
    if (statusRef.current !== 'paused') return
    if (action === 'continue') return play()
    if (action === 'back') return back()
    if (action === 'settings' && scene === 5) return seek(sceneFrame(6, setup), 6)
    if (action.startsWith('navigation-') || action.startsWith('option-')) {
      const key = ['navigation', 'textSize', 'subtitleSize'][scene - 1]
      const options = SETUP_OPTIONS[key]
      const direction = action.endsWith('left') ? -1 : 1
      const file = choiceClip(scene, setup[key], direction)
      if (scene < 3 && !file) return
      const next = (setup[key] + direction + options.length) % options.length
      setupRef.current = { ...setupRef.current, [key]: next }
      updateSetup(key, next)
      return file ? seek({ source: file, time: 0 }, scene, true)
        : seek({ source: RECORDING, time: options[next].time })
    }
    if (action === 'adjust') return updateSetup('brightness', (setup.brightness + 1) % 31)
    if (action === 'restore') return updateSetup('brightness', 17)
    return unavailable()
  }

  const retry = () => {
    const target = retryTargetRef.current
    if (!target) { home(true); play(); return }
    resetSource()
    seek(target.frame, target.scene, target.play)
  }

  const controls = scene === 0 ? HOME_CONTROLS : sceneControls(scene, setup)
  // The home photo stays until the first opening clip is presented; a later
  // opening phase keeps the previous decoded frame instead of flashing home.
  const openingTarget = retryTargetRef.current
  const showHome = scene === 0 && !['starting', 'playing'].includes(status)
    && (openingTarget?.frame.source ?? OPENING_CLIPS[0]) === OPENING_CLIPS[0]
  const frameHeight = showHome ? HOME_SIZE[1] : 720

  return (
    <section
      ref={frameRef}
      className={`screen screen--video screen--opening recorded-console${IS_NATIVE ? ' recorded-console--native' : ''}`}
      aria-label="Fan-made interactive PS5 recording"
      data-checkpoint={scene}
      data-status={status}
      data-scene={SCENES[scene].id}
      data-text-size={setup.textSize}
      data-source={sourceRef.current || ''}
      style={{ '--ui-scale': [1, 1.15, 1.3, 1.5][setup.textSize], '--recording-brightness': 0.5 + setup.brightness / 34, '--recording-home': `url("${HOME_IMAGE}")` }}
      aria-busy={status === 'seeking' || status === 'starting' || (status === 'playing' && buffering)}
    >
      <span className="recording-announcement" aria-live="polite">
        {scene >= 1 && scene <= 3 ? `${SCENES[scene].label}: ${SETUP_OPTIONS[['navigation', 'textSize', 'subtitleSize'][scene - 1]][setup[['navigation', 'textSize', 'subtitleSize'][scene - 1]]].label}` : ''}
      </span>
      <div className="video-stage">
        <div className="video-frame opening-frame">
          <video
            ref={videoRef}
            className="opening-video"
            preload="auto"
            playsInline
            onWaiting={() => { if (statusRef.current === 'playing') setBuffering(true) }}
            onPlaying={() => {
              if (videoRef.current.paused) return
              if (!['starting', 'playing'].includes(statusRef.current) || document.hidden) {
                videoRef.current.pause()
                if (document.hidden) window.__gtaPause?.()
              } else setBuffering(false)
            }}
            onPause={() => {
              if (!['starting', 'playing'].includes(statusRef.current) || !videoRef.current.paused) return
              if (videoRef.current.ended || videoRef.current.currentTime >= videoRef.current.duration - 0.05) handleEnded()
              else if (document.hidden) window.__gtaPause?.()
               else fail()
            }}
            onEnded={handleEnded}
            onError={() => {
              if (videoRef.current.error && statusRef.current !== 'suspended'
                && (statusRef.current !== 'paused' || sceneRef.current !== 0)) fail()
            }}
          />
          <canvas ref={stillRef} className={`recording-still${status === 'playing' || showHome ? ' is-hidden' : ''}`} aria-hidden="true" />
          <div className={`recording-content${showHome ? ' recording-content--home' : ''}`}>
          {showHome && <img className="recording-home" src={HOME_IMAGE} alt="" draggable="false" />}
          {status === 'paused' && (
            <div className="opening-hotspots" aria-label={`${SCENES[scene].label} controls`}>
              {controls.map(({ id, label, action, rect, disabled }) => action === 'brightness' ? (
                <input key={id} type="range" className="opening-hotspot recording-slider" aria-label={label}
                  data-control={id} min="0" max="30" step="1" value={setup.brightness}
                  style={{ left: `${rect[0] / 12.8}%`, top: `${rect[1] / frameHeight * 100}%`, width: `${rect[2] / 12.8}%`, height: `${rect[3] / frameHeight * 100}%` }}
                  onChange={event => updateSetup('brightness', Number(event.target.value))} />
              ) : (
                <button
                  key={id}
                  type="button"
                  className="opening-hotspot"
                  aria-label={label}
                  aria-disabled={disabled || undefined}
                  data-control={id}
                  style={{ left: `${rect[0] / 12.8}%`, top: `${rect[1] / frameHeight * 100}%`, width: `${rect[2] / 12.8}%`, height: `${rect[3] / frameHeight * 100}%` }}
                  onClick={() => activate(action)}
                />
              ))}
              {scene === 4 && <output className="recording-brightness-value" aria-live="polite">{setup.brightness}</output>}
            </div>
          )}
          {status === 'error' && (
            <div className="recording-error" role="alert">
              <p>Playback was interrupted. Your settings are {storageIssue ? 'kept for this session' : 'saved'}.</p>
              <button className="btn btn--primary" onClick={retry}>Retry playback</button>
              <button className="btn" onClick={() => home(true)}>Start from beginning</button>
            </div>
          )}
          {(status === 'seeking' || status === 'starting' || (status === 'playing' && buffering)) && (
            <span className="recording-loading" role="status">Loading…</span>
          )}
          </div>
        </div>
      </div>
    </section>
  )
}
