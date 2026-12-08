import { useEffect, useRef, useState } from 'react'
import gtaMark from '../assets/gta-vi-mark.webp'
import videoPoster from '../assets/bg-desktop.jpg'
import { PlayIcon } from '../components/Icons.jsx'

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
  const mountRef = useRef(null)
  const playerRef = useRef(null)
  const endedRef = useRef(onEnded)
  endedRef.current = onEnded
  const startedRef = useRef(false)
  const readyRef = useRef(false)
  const pendingTapRef = useRef(false)

  const [status, setStatus] = useState('loading')
  const [showTap, setShowTap] = useState(false)
  const [tapping, setTapping] = useState(false)
  const [showSkip, setShowSkip] = useState(false)
  const tapResetRef = useRef(null)
  const watchRef = useRef(null)
  const skipTimerRef = useRef(null)

  const markStarted = () => {
    const firstStart = !startedRef.current
    startedRef.current = true
    pendingTapRef.current = false
    setShowTap(false)
    setTapping(false)
    setStatus('playing')
    // The song is long; let impatient friends reach the Instagram payoff.
    if (firstStart) {
      window.clearTimeout(skipTimerRef.current)
      skipTimerRef.current = window.setTimeout(() => setShowSkip(true), 25000)
    }
  }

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
              readyRef.current = true
              setStatus('ready')
              try {
                event.target.unloadModule('captions')
              } catch {
                /* captions module not loaded */
              }
              try {
                event.target.unMute()
                event.target.setVolume(100)
                event.target.playVideo()
                watchPlayback()
              } catch {
                setShowTap(true)
              }
            },
            onStateChange: (event) => {
              if (cancelled) return
              if (event.data === 1) {
                markStarted()
                window.clearInterval(watchRef.current)
              }
              if (event.data === 0) {
                window.clearTimeout(skipTimerRef.current)
                endedRef.current()
              }
            },
            onError: () => {
              if (cancelled) return
              setStatus('error')
              setShowTap(false)
            },
          },
        })
        playerRef.current = player
        if (import.meta.env.DEV) window.__gtaPlayer = player
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('error')
          setShowTap(false)
        }
      })

    return () => {
      cancelled = true
      timers.forEach((timer) => window.clearTimeout(timer))
      window.clearTimeout(tapResetRef.current)
      window.clearTimeout(skipTimerRef.current)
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
      player.unMute()
      player.setVolume(100)
      player.playVideo()
      watchPlayback()
    } catch {
      setStatus('error')
      setTapping(false)
    }
  }

  return (
    <section className="screen screen--video" aria-label="Video playback">
      <div className="video-stage">
        <div className="video-stage__backdrop" style={{ backgroundImage: `url(${videoPoster})` }} />
        <div className="video-stage__wash" aria-hidden="true" />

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

          {showSkip && status === 'playing' && (
            <button
              type="button"
              className="video-skip"
              onClick={() => {
                window.clearTimeout(skipTimerRef.current)
                endedRef.current()
              }}
            >
              SKIP TO RESULT
            </button>
          )}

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
              <p className="eyebrow">PLAYBACK INTERRUPTED</p>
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
                  OPEN ON YOUTUBE
                </a>
                <button type="button" className="btn btn--ghost" onClick={() => endedRef.current()}>
                  CONTINUE TO RESULT
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
