import { useEffect, useRef, useState } from 'react'
import gtaMark from '../assets/gta-vi-mark.webp'
import videoPoster from '../assets/bg-desktop.jpg'
import {
  ControllerIcon,
  PauseIcon,
  PlayIcon,
  ReplayIcon,
  SkipIcon,
  VolumeIcon,
} from '../components/Icons.jsx'
import { useSystem } from '../system/SystemContext.jsx'

const VIDEO_ID = 'dQw4w9WgXcQ'
const WATCH_URL = `https://www.youtube.com/watch?v=${VIDEO_ID}`

let apiPromise = null

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (apiPromise) return apiPromise

  apiPromise = new Promise((resolve, reject) => {
    let settled = false
    let script = null

    const ready = () => finish(() => resolve(window.YT))

    const cleanup = () => {
      if (script?.parentNode) script.parentNode.removeChild(script)
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = null
    }

    const finish = (fn) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      fn()
    }

    const fail = (message) => {
      apiPromise = null
      cleanup()
      finish(() => reject(new Error(message)))
    }

    const timeout = window.setTimeout(() => {
      fail('YouTube player timed out')
    }, 12000)

    window.onYouTubeIframeAPIReady = ready

    script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => fail('YouTube player failed to load')
    document.head.appendChild(script)
  })

  return apiPromise
}

export default function VideoScreen({ onEnded }) {
  const { settings, bindings, open, openCenter } = useSystem()
  const mountRef = useRef(null)
  const playerRef = useRef(null)
  const endedRef = useRef(onEnded)
  endedRef.current = onEnded
  const startedRef = useRef(false)
  const readyRef = useRef(false)
  const pendingTapRef = useRef(false)
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const [status, setStatus] = useState('loading')
  const [showTap, setShowTap] = useState(false)
  const [tapping, setTapping] = useState(false)
  const [showSkip, setShowSkip] = useState(false)
  const [paused, setPaused] = useState(false)
  const tapResetRef = useRef(null)
  const watchRef = useRef(null)
  const skipTimerRef = useRef(null)
  const readyTimerRef = useRef(null)

  useEffect(() => {
    const player = playerRef.current
    if (!player?.setVolume) return
    try {
      player.setVolume(settings.muted ? 0 : settings.volume)
      if (settings.muted) player.mute()
      else player.unMute()
    } catch {
      /* the player may not be ready yet */
    }
  }, [settings.volume, settings.muted, status])

  const markStarted = () => {
    const firstStart = !startedRef.current
    startedRef.current = true
    pendingTapRef.current = false
    setShowTap(false)
    setTapping(false)
    setPaused(false)
    setStatus('playing')
    // The song is long; let impatient friends reach the Instagram payoff.
    if (firstStart) {
      window.clearTimeout(skipTimerRef.current)
      skipTimerRef.current = window.setTimeout(() => setShowSkip(true), 25000)
    }
  }

  // The remappable skip shortcut only works once the skip action is offered.
  useEffect(() => {
    if (!showSkip || open) return undefined
    const onKey = (event) => {
      if (event.defaultPrevented || event.key !== bindings.skip) return
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const onControl = event.target?.closest?.('button, a, [role="switch"]')
      if (onControl && (event.key === 'Enter' || event.key === ' ')) return
      event.preventDefault()
      window.clearTimeout(skipTimerRef.current)
      endedRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showSkip, open, bindings.skip])

  // Ads in the YouTube embed keep the API state at -1 while their clock runs.
  // Watching the clock hides the poster as soon as anything starts playing.
  const watchPlayback = () => {
    window.clearInterval(watchRef.current)
    let ticks = 0
    watchRef.current = window.setInterval(() => {
      const player = playerRef.current
      if (!player?.getPlayerState) return
      const state = player.getPlayerState()
      const time = player.getCurrentTime?.() ?? 0
      if (state === 1 || time > 0.3) {
        markStarted()
        window.clearInterval(watchRef.current)
      } else if (++ticks >= 60) {
        window.clearInterval(watchRef.current)
      }
    }, 500)
  }

  useEffect(() => {
    let cancelled = false
    const timers = []
    const host = mountRef.current

    const revealTap = window.setTimeout(() => {
      if (!cancelled && !startedRef.current) setShowTap(true)
    }, 2200)
    timers.push(revealTap)

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !host) return

        const target = document.createElement('div')
        target.className = 'yt-target'
        host.appendChild(target)

        const player = new YT.Player(target, {
          videoId: VIDEO_ID,
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            playsinline: 1,
            modestbranding: 1,
            cc_load_policy: 0,
            iv_load_policy: 3,
            fs: 1,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return
              window.clearTimeout(readyTimerRef.current)
              readyRef.current = true
              setStatus('ready')
              try {
                event.target.unloadModule('captions')
              } catch {
                /* captions module not loaded */
              }
              try {
                const current = settingsRef.current
                if (current.muted) event.target.mute()
                else event.target.unMute()
                event.target.setVolume(current.muted ? 0 : current.volume)
                // Honor a tap made while the embed was still loading.
                if (pendingTapRef.current) {
                  pendingTapRef.current = false
                  setTapping(true)
                }
                event.target.playVideo()
                watchPlayback()
              } catch {
                pendingTapRef.current = false
                setTapping(false)
                setShowTap(true)
              }
            },
            onStateChange: (event) => {
              if (cancelled) return
              if (event.data === 1) {
                setPaused(false)
                markStarted()
                window.clearInterval(watchRef.current)
              }
              if (event.data === 2) setPaused(true)
              if (event.data === 0) {
                window.clearTimeout(skipTimerRef.current)
                endedRef.current()
              }
            },
            onError: () => {
              if (cancelled) return
              window.clearTimeout(readyTimerRef.current)
              setStatus('error')
              setShowTap(false)
              setTapping(false)
            },
          },
        })
        playerRef.current = player
        if (import.meta.env.DEV) window.__gtaPlayer = player

        // A blocked or broken embed can load the API but never fire onReady.
        // Give it a bounded window, then show the recovery actions.
        readyTimerRef.current = window.setTimeout(() => {
          if (cancelled || readyRef.current) return
          setStatus('error')
          setShowTap(false)
          setTapping(false)
        }, 20000)
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('error')
          setShowTap(false)
          setTapping(false)
        }
      })

    return () => {
      cancelled = true
      timers.forEach((timer) => window.clearTimeout(timer))
      window.clearTimeout(tapResetRef.current)
      window.clearTimeout(skipTimerRef.current)
      window.clearTimeout(readyTimerRef.current)
      window.clearInterval(watchRef.current)
      const player = playerRef.current
      playerRef.current = null
      if (import.meta.env.DEV) delete window.__gtaPlayer
      if (player?.destroy) {
        try {
          player.destroy()
        } catch {
          /* the iframe may already be gone */
        }
      }
      if (host) host.replaceChildren()
    }
  }, [])

  const startPlayback = () => {
    setTapping(true)
    window.clearTimeout(tapResetRef.current)
    tapResetRef.current = window.setTimeout(() => {
      if (!startedRef.current) setTapping(false)
    }, 2800)

    const player = playerRef.current
    if (!readyRef.current || !player?.playVideo) {
      // The embed is still loading. Remember the tap and start as soon as it is ready.
      pendingTapRef.current = true
      return
    }
    try {
      const current = settingsRef.current
      if (current.muted) player.mute()
      else player.unMute()
      player.setVolume(current.muted ? 0 : current.volume)
      player.playVideo()
      watchPlayback()
    } catch {
      setStatus('error')
      setTapping(false)
    }
  }

  const togglePause = () => {
    const player = playerRef.current
    if (!player?.pauseVideo) return
    try {
      if (paused) player.playVideo()
      else player.pauseVideo()
    } catch {
      /* ignore a player that is still loading */
    }
  }

  const restartPlayback = () => {
    const player = playerRef.current
    if (!player?.seekTo) return
    try {
      player.seekTo(0, true)
      player.playVideo()
      setShowSkip(false)
      window.clearTimeout(skipTimerRef.current)
      skipTimerRef.current = window.setTimeout(() => setShowSkip(true), 25000)
    } catch {
      /* ignore a player that is still loading */
    }
  }

  return (
    <section className="screen screen--video" aria-label="Video playback">
      <div className="video-stage">
        <div className="video-stage__backdrop" style={{ backgroundImage: `url(${videoPoster})` }} />
        <div className="video-stage__wash" aria-hidden="true" />
        <div className="video-stage__signal" aria-hidden="true">
          <span>
            <span className="status-dot" /> EMULATOR OUTPUT
          </span>
          <span>{settings.resolution} {settings.hdr ? 'HDR' : 'SDR'} / 16:9</span>
        </div>

        <div className="video-frame">
          <div className="video-frame__mount" ref={mountRef} />
          <img
            className={`video-frame__poster ${status === 'playing' ? 'is-hidden' : ''}`}
            src={videoPoster}
            alt=""
            aria-hidden="true"
          />

          <div className="video-watermark" aria-hidden="true">
            <img src={gtaMark} alt="" />
            <span>GTA 6 EMULATOR</span>
            <span className="video-watermark__live">
              <span className="status-dot" /> EMULATION
            </span>
          </div>

          {showTap && status !== 'error' && (
            <button
              type="button"
              className={`tap-overlay ${tapping ? 'is-busy' : ''}`}
              onClick={startPlayback}
              aria-label="Tap to start the video"
            >
              <span className="tap-overlay__play">
                <PlayIcon />
              </span>
              <span className="tap-overlay__title">TAP TO START</span>
              <span className="tap-overlay__note">
                {tapping ? 'STARTING EMULATOR…' : 'Audio enabled · In-app playback'}
              </span>
            </button>
          )}

          {status === 'error' && (
            <div className="video-fallback" role="alert">
              <p className="eyebrow">Playback interrupted</p>
              <p className="video-fallback__title">THE EMBEDDED PLAYER COULD NOT START</p>
              <p className="video-fallback__copy">
                Open the official video directly on YouTube to continue the session.
              </p>
              <div className="video-fallback__actions">
                <a
                  className="btn btn--primary"
                  href={WATCH_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open on YouTube
                </a>
                <button type="button" className="btn btn--ghost" onClick={() => endedRef.current()}>
                  Continue to result
                </button>
              </div>
            </div>
          )}
        </div>

        {status !== 'error' && (
          <div className="player-bar">
            <div className="player-bar__now">
              <span className="status-dot" aria-hidden="true" />
              <div>
                <span>NOW PLAYING</span>
                <strong>GRAND THEFT AUTO VI</strong>
              </div>
            </div>

            <div className="player-bar__controls">
              <button
                type="button"
                className="player-bar__btn"
                onClick={togglePause}
                disabled={status === 'loading'}
                aria-label={paused ? 'Resume video' : 'Pause video'}
              >
                {paused ? <PlayIcon /> : <PauseIcon />}
                <span>{paused ? 'RESUME' : 'PAUSE'}</span>
              </button>
              <button
                type="button"
                className="player-bar__btn"
                onClick={restartPlayback}
                disabled={status === 'loading'}
              >
                <ReplayIcon />
                <span>RESTART</span>
              </button>
              {showSkip && (
                <button
                  type="button"
                  className="player-bar__btn player-bar__btn--accent"
                  onClick={() => {
                    window.clearTimeout(skipTimerRef.current)
                    endedRef.current()
                  }}
                >
                  <SkipIcon />
                  <span>SKIP TO RESULT</span>
                </button>
              )}
            </div>

            <div className="player-bar__right">
              <button
                type="button"
                className="player-bar__btn"
                onClick={() => openCenter('audio')}
                aria-label="Open audio settings"
              >
                <VolumeIcon />
                <span>{settings.muted ? 'MUTED' : `${settings.volume}%`}</span>
              </button>
              <button
                type="button"
                className="player-bar__btn"
                onClick={() => openCenter('controls')}
              >
                <ControllerIcon />
                <span>CONTROLS</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
