import { useCallback, useEffect, useRef, useState } from 'react'
import openingPoster from '../assets/bg-desktop.jpg'
import {
  ArrowLeftIcon,
  ControllerIcon,
  PauseIcon,
  PlayIcon,
  ReplayIcon,
  SkipIcon,
  VolumeIcon,
} from '../components/Icons.jsx'
import { useSystem } from '../system/SystemContext.jsx'

const OPENING_VIDEO = `${import.meta.env.BASE_URL}gta6-opening.mp4`
const OPENING_POSTER = `${import.meta.env.BASE_URL}gta6-opening-poster.webp`

// Each stop is a real frame in the supplied PS5 opening capture.
const CHECKPOINTS = [
  { time: 0, label: 'LIBRARY', title: 'GRAND THEFT AUTO VI', copy: 'The game is mounted. Start the interactive opening.' },
  { time: 10.7, label: 'TITLE SCREEN', title: 'WELCOME TO LEONIDA', copy: 'The title is loaded. Play the Rockstar opening.' },
  { time: 25.6, label: 'OPENING', title: 'VICE CITY AWAITS', copy: 'Continue through the opening scene to first-time setup.' },
  { time: 40.8, label: 'NAVIGATION', title: 'NAVIGATION EXPERIENCE', copy: 'Review the navigation preset, then continue.' },
  { time: 56.8, label: 'INTERFACE', title: 'UI TEXT SIZE', copy: 'The interface is ready. Continue to accessibility.' },
  { time: 64.2, label: 'ACCESSIBILITY', title: 'SUBTITLES', copy: 'Continue to display calibration.' },
  { time: 77.2, label: 'FINAL SETUP', title: 'FINISH SETUP?', copy: 'Play the final part to verify controls and boot the emulator.' },
]

function formatTime(value) {
  const seconds = Math.max(0, Math.floor(value || 0))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export default function OpeningScreen({ onComplete, onBack }) {
  const { settings, bindings, open, openCenter } = useSystem()
  const videoRef = useRef(null)
  const completeRef = useRef(onComplete)
  const completedRef = useRef(false)
  const [checkpoint, setCheckpoint] = useState(0)
  const [status, setStatus] = useState('loading')
  const [duration, setDuration] = useState(82.416)
  const [currentTime, setCurrentTime] = useState(0)
  completeRef.current = onComplete

  const finishOpening = useCallback(() => {
    if (completedRef.current) return
    completedRef.current = true
    videoRef.current?.pause()
    setStatus('complete')
    completeRef.current()
  }, [])

  const playSegment = useCallback(async () => {
    const video = videoRef.current
    if (!video || status === 'playing' || status === 'complete' || status === 'error') return
    try {
      video.volume = settings.muted ? 0 : settings.volume / 100
      video.muted = settings.muted
      setStatus('playing')
      await video.play()
    } catch {
      // A second explicit tap is enough on browsers with strict media policies.
      if (!completedRef.current) setStatus('paused')
    }
  }, [settings.muted, settings.volume, status])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.volume = settings.muted ? 0 : settings.volume / 100
    video.muted = settings.muted
  }, [settings.muted, settings.volume])

  useEffect(() => {
    if (!open || status !== 'playing') return
    videoRef.current?.pause()
    setStatus('paused')
  }, [open, status])

  // Check every animation frame, then seek back to the exact checkpoint. This
  // avoids the overshoot caused by relying only on the video's timeupdate event.
  useEffect(() => {
    if (status !== 'playing') return undefined
    let animationFrame = 0
    const target = CHECKPOINTS[checkpoint + 1]?.time ?? duration

    const watchFrame = () => {
      const video = videoRef.current
      if (!video) return
      if (video.currentTime >= target - 0.025) {
        if (checkpoint === CHECKPOINTS.length - 1) {
          finishOpening()
          return
        }
        video.pause()
        video.currentTime = target
        setCurrentTime(target)
        setCheckpoint((current) => current + 1)
        setStatus('paused')
        return
      }
      animationFrame = window.requestAnimationFrame(watchFrame)
    }

    animationFrame = window.requestAnimationFrame(watchFrame)
    return () => window.cancelAnimationFrame(animationFrame)
  }, [checkpoint, duration, finishOpening, status])

  useEffect(() => {
    if (open) return undefined
    const onKey = (event) => {
      if (event.defaultPrevented || event.key !== bindings.play) return
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.target?.closest?.('button, a, [role="switch"]')) return
      if (status !== 'playing') {
        event.preventDefault()
        playSegment()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bindings.play, open, playSegment, status])

  const restartSegment = () => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    const time = CHECKPOINTS[checkpoint].time
    video.currentTime = time
    setCurrentTime(time)
    setStatus('paused')
  }

  const retry = () => {
    const video = videoRef.current
    if (!video) return
    completedRef.current = false
    setCheckpoint(0)
    setCurrentTime(0)
    setStatus('loading')
    video.load()
  }

  const current = CHECKPOINTS[checkpoint]
  const isPlaying = status === 'playing'

  return (
    <section
      className="screen screen--video screen--opening"
      aria-label="Interactive GTA 6 opening"
      data-checkpoint={checkpoint}
      data-status={status}
    >
      <div className="video-stage">
        <div className="video-stage__backdrop" style={{ backgroundImage: `url(${openingPoster})` }} />
        <div className="video-stage__wash" aria-hidden="true" />
        <div className="video-stage__signal" aria-hidden="true">
          <span><span className="status-dot" /> INTERACTIVE OPENING</span>
          <span>PART {checkpoint + 1} / {CHECKPOINTS.length}</span>
        </div>

        <div className="video-frame opening-frame">
          <video
            ref={videoRef}
            className="opening-video"
            src={OPENING_VIDEO}
            poster={OPENING_POSTER}
            preload="auto"
            playsInline
            onLoadedMetadata={(event) => {
              setDuration(event.currentTarget.duration || 82.416)
              setCurrentTime(event.currentTarget.currentTime)
              setStatus('paused')
            }}
            onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
            onEnded={finishOpening}
            onError={() => setStatus('error')}
          />

          <div className="opening-progress" role="progressbar" aria-label="Opening progress" aria-valuemin={1} aria-valuemax={CHECKPOINTS.length} aria-valuenow={checkpoint + 1}>
            {CHECKPOINTS.map((item, index) => (
              <span key={item.label} className={index < checkpoint ? 'is-complete' : index === checkpoint ? 'is-current' : ''} />
            ))}
          </div>

          <button type="button" className="opening-back" onClick={onBack} aria-label="Back to game hub">
            <ArrowLeftIcon /> <span>HUB</span>
          </button>
          <div className="opening-watermark" aria-hidden="true">
            <span className="status-dot" /> INTERACTIVE OPENING
            <strong>PART {String(checkpoint + 1).padStart(2, '0')} / {String(CHECKPOINTS.length).padStart(2, '0')}</strong>
          </div>

          {!isPlaying && status !== 'error' && status !== 'complete' && (
            <div className="opening-gate">
              <button
                type="button"
                className="opening-gate__play"
                onClick={playSegment}
                disabled={status === 'loading'}
                aria-label={status === 'loading' ? 'Loading opening' : `Play part ${checkpoint + 1}: ${current.title}`}
              >
                <span className="opening-gate__circle"><PlayIcon /></span>
                <strong>{status === 'loading' ? 'LOADING' : 'PLAY'}</strong>
              </button>
              <div className="opening-gate__caption">
                <span>CHECKPOINT {String(checkpoint + 1).padStart(2, '0')} · {current.label}</span>
                <strong>{current.title}</strong>
                <p>{current.copy}</p>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="video-fallback" role="alert">
              <p className="eyebrow">PLAYBACK INTERRUPTED</p>
              <p className="video-fallback__title">THE OPENING COULD NOT BE LOADED</p>
              <p className="video-fallback__copy">Retry the local video, or skip the opening and continue to emulator boot.</p>
              <div className="video-fallback__actions">
                <button type="button" className="btn btn--primary" onClick={retry}>RETRY VIDEO</button>
                <button type="button" className="btn btn--ghost" onClick={finishOpening}>SKIP OPENING</button>
              </div>
            </div>
          )}
        </div>

        <div className="player-bar opening-player-bar">
          <div className="player-bar__now">
            <span className={`status-dot ${isPlaying ? '' : 'is-paused'}`} aria-hidden="true" />
            <div>
              <span>PART {checkpoint + 1} OF {CHECKPOINTS.length} · {formatTime(currentTime)} / {formatTime(duration)}</span>
              <strong>{current.label}</strong>
            </div>
          </div>

          <div className="player-bar__controls">
            <button
              type="button"
              className="player-bar__btn"
              onClick={isPlaying ? () => { videoRef.current?.pause(); setStatus('paused') } : playSegment}
              disabled={status === 'loading' || status === 'error' || status === 'complete'}
              aria-label={isPlaying ? 'Pause opening' : 'Play opening'}
            >
              {isPlaying ? <PauseIcon /> : <PlayIcon />}
              <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
            </button>
            <button
              type="button"
              className="player-bar__btn"
              onClick={restartSegment}
              disabled={status === 'loading' || status === 'error' || status === 'complete'}
            >
              <ReplayIcon />
              <span>RESTART PART</span>
            </button>
            <button type="button" className="player-bar__btn player-bar__btn--accent" onClick={finishOpening}>
              <SkipIcon />
              <span>SKIP OPENING</span>
            </button>
          </div>

          <div className="player-bar__right">
            <button type="button" className="player-bar__btn" onClick={() => openCenter('audio')} aria-label="Open audio settings">
              <VolumeIcon />
              <span>{settings.muted ? 'MUTED' : `${settings.volume}%`}</span>
            </button>
            <button type="button" className="player-bar__btn" onClick={() => openCenter('controls')}>
              <ControllerIcon />
              <span>CONTROLS</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
