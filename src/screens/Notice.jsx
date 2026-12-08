import { useEffect, useRef } from 'react'
import gtaMark from '../assets/gta-vi-mark.webp'
import Backdrop from '../components/Backdrop.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { GtaLogo } from '../components/Icons.jsx'

function ShieldIcon() {
  return (
    <svg className="notice__shield" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.8 4.8 5.6v5.9c0 4.4 3 8.2 7.2 9.7 4.2-1.5 7.2-5.3 7.2-9.7V5.6L12 2.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path
        d="m8.7 12 2.2 2.2 4.4-4.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
    </svg>
  )
}

export default function Notice({ onContinue, onCancel }) {
  const continueRef = useRef(null)

  useEffect(() => {
    const timer = window.setTimeout(() => continueRef.current?.focus(), 120)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <section className="screen screen--notice" aria-labelledby="notice-title">
      <Backdrop variant="notice" />

      <div className="notice-shell">
        <div className="notice__brand">
          <img src={gtaMark} alt="" className="notice__mark" />
          <span className="notice__brand-name">GTA 6 EMULATOR</span>
          <span className="notice__brand-rule" aria-hidden="true" />
          <span className="notice__brand-meta">SECURITY</span>
        </div>

        <div className="notice">
          <div className="notice__head">
            <ShieldIcon />
            <div>
              <p className="eyebrow">PRE-LAUNCH CHECK</p>
              <h1 id="notice-title" className="notice__title">
                SECURITY NOTICE
              </h1>
            </div>
          </div>

          <div className="notice__body">
            <p>
              This application is an unofficial fan-made demonstration that uses
              open-source interface components.
            </p>
            <p>
              The emulator, system firmware, game image and shader compilation
              displayed in this application are <strong>simulated</strong>. This
              application does not run or emulate GTA VI and is not connected to
              Rockstar Games or any actual emulator or game service.
            </p>
            <p>
              No game files are downloaded, and no account credentials, payments or
              device permissions are required.
            </p>
            <p className="notice__discretion">Use at your own discretion.</p>
          </div>

          <div className="notice__actions">
            <button type="button" className="btn btn--ghost" onClick={onCancel}>
              CANCEL
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={onContinue}
              ref={continueRef}
            >
              CONTINUE
            </button>
          </div>

          <div className="notice__foot">
            <span className="status-dot" aria-hidden="true" />
            <span>SIMULATED EXPERIENCE — NO REAL CONNECTION</span>
          </div>
        </div>

        <div className="notice__footer">
          <GtaLogo className="notice__logo" alt="Grand Theft Auto VI" />
          <Disclaimer />
        </div>
      </div>
    </section>
  )
}
