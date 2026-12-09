import { useEffect, useRef, useState } from 'react'
import gtaMark from '../assets/gta-vi-mark.webp'
import Backdrop from '../components/Backdrop.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { GtaLogo } from '../components/Icons.jsx'

export const STAGES = [
  { id: 'core', kind: 'status', label: 'INITIALIZING EMULATOR', ms: 5000 },
  { id: 'firmware', kind: 'status', label: 'LOADING SYSTEM FIRMWARE', ms: 4000 },
  { id: 'mount', kind: 'status', label: 'MOUNTING GAME IMAGE', ms: 4000 },
  { id: 'connected', kind: 'status', label: 'GPU ACCELERATION READY', ms: 3000 },
  { id: 'queue-3', kind: 'queue', label: 'COMPILING SHADERS', count: 3, ms: 3000 },
  { id: 'queue-2', kind: 'queue', label: 'COMPILING SHADERS', count: 2, ms: 2000 },
  { id: 'queue-1', kind: 'queue', label: 'COMPILING SHADERS', count: 1, ms: 2000 },
  { id: 'prepare', kind: 'status', label: 'LAUNCHING GRAND THEFT AUTO VI', ms: 2000 },
]

export const TOTAL_DURATION = STAGES.reduce((total, stage) => total + stage.ms, 0)

export default function Loading({ onComplete }) {
  const [index, setIndex] = useState(0)
  const completeRef = useRef(onComplete)
  completeRef.current = onComplete

  useEffect(() => {
    let cancelled = false
    let timer

    const advance = (current) => {
      if (cancelled) return
      if (current >= STAGES.length - 1) {
        timer = window.setTimeout(() => {
          if (!cancelled) completeRef.current()
        }, STAGES[current].ms)
        return
      }
      timer = window.setTimeout(() => {
        if (cancelled) return
        setIndex(current + 1)
        advance(current + 1)
      }, STAGES[current].ms)
    }

    advance(0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  const stage = STAGES[index]
  const stageNumber = String(index + 1).padStart(2, '0')
  const totalNumber = String(STAGES.length).padStart(2, '0')

  return (
    <section
      className="screen screen--loading"
      aria-labelledby="loading-title"
    >
      <Backdrop variant="loading" />

      <div className="loading">
        <header className="loading__top">
          <div className="loading__brand">
            <img src={gtaMark} alt="" className="loading__mark" />
            <span>GTA 6 EMULATOR</span>
          </div>
          <div className="loading__secure">
            <span className="status-dot" aria-hidden="true" />
            EMULATION ACTIVE
          </div>
        </header>

        <GtaLogo className="loading__logo" />

        <div className="loading__center">
          <div className="loader" aria-hidden="true">
            <span className="loader__ring" />
            <span className="loader__ring loader__ring--inner" />
          </div>

          <div
            className="loading__status"
            key={stage.id}
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <p className="loading__eyebrow" id="loading-title">
              {stage.kind === 'queue' ? 'SHADER CACHE' : 'EMULATOR CORE'}
            </p>
            <p
              className={`loading__label ${
                stage.id === 'connected' ? 'loading__label--connected' : ''
              }`}
            >
              {stage.label}
            </p>
            {stage.kind === 'queue' && (
              <div className="queue" key={stage.count}>
                <span className="queue__number">{stage.count}</span>
                <span className="queue__note">SHADERS REMAINING</span>
              </div>
            )}
          </div>
        </div>

        <footer className="loading__bottom">
          <div className="load-progress" aria-hidden="true">
            <span
              className="load-progress__fill"
              style={{ animationDuration: `${TOTAL_DURATION}ms` }}
            />
          </div>
          <div className="loading__meta">
            <span>
              STAGE {stageNumber} <span className="dim">/ {totalNumber}</span>
            </span>
            <span className="loading__meta-center">DO NOT CLOSE THIS WINDOW</span>
            <span>EST. 00:25</span>
          </div>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
