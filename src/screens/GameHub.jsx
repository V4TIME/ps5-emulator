import gtaMark from '../assets/gta-vi-mark.webp'
import Backdrop from '../components/Backdrop.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import {
  ArrowLeftIcon,
  CheckIcon,
  ControllerIcon,
  GtaLogo,
  PlayIcon,
  SettingsIcon,
  StorageIcon,
  TrophyIcon,
} from '../components/Icons.jsx'
import { OPERATOR } from '../system/SystemContext.jsx'

export default function GameHub({ onPlay, onBack, onControls, onSettings }) {
  return (
    <section className="screen screen--hub" aria-labelledby="hub-title">
      <Backdrop variant="launcher" />

      <div className="hub">
        <header className="hub__top">
          <button type="button" className="hub__back" onClick={onBack}>
            <ArrowLeftIcon className="hub__back-icon" />
            LIBRARY
          </button>
          <span className="hub__brand">
            <img src={gtaMark} alt="" className="hub__mark" />
            GTA 6 EMULATOR
          </span>
          <span className="hub__status">
            <span className="status-dot" aria-hidden="true" />
            <span className="hub__status-label">
              <span className="hub__status-system">SYSTEM </span>READY
            </span>
          </span>
        </header>

        <main className="hub__main">
          <div className="hub__art">
            <div className="hub__art-bg" role="img" aria-label="Grand Theft Auto VI key art" />
            <div className="hub__art-scrim" aria-hidden="true" />
            <GtaLogo className="hub__logo" />
            <span className="hub__art-code">TITLE 001 / LEONIDA</span>
            <span className="hub__art-badge">PS5 · 4K HDR</span>
          </div>

          <div className="hub__info">
            <p className="eyebrow">GAME HUB</p>
            <h1 id="hub-title" className="hub__title">
              GRAND THEFT AUTO VI
            </h1>
            <p className="hub__tagline">
              Vice City, Leonida. Jason and Lucia are ready for the next session.
            </p>

            <dl className="hub__meta">
              <div>
                <dt>SYSTEM</dt>
                <dd>PLAYSTATION 5</dd>
              </div>
              <div>
                <dt>MODE</dt>
                <dd>PERFORMANCE</dd>
              </div>
              <div>
                <dt>BOOT</dt>
                <dd>EST. 25 SEC</dd>
              </div>
            </dl>

            <div className="hub__actions">
              <button type="button" className="btn btn--play" onClick={onPlay}>
                <PlayIcon className="btn__icon" />
                <span>PLAY</span>
              </button>
              <button type="button" className="btn btn--ghost" onClick={onControls}>
                <ControllerIcon className="btn__icon" />
                <span>CONTROLS</span>
              </button>
              <button
                type="button"
                className="hub__more"
                onClick={onSettings}
                aria-label="Open game settings"
              >
                <SettingsIcon />
              </button>
            </div>

            <div className="hub__grid">
              <div className="hub__tile">
                <TrophyIcon className="hub__tile-icon" />
                <span>PROGRESS</span>
                <strong>0%</strong>
                <small>No trophies yet</small>
              </div>
              <div className="hub__tile">
                <StorageIcon className="hub__tile-icon" />
                <span>STORAGE</span>
                <strong>148.2 GB</strong>
                <small>Game image mounted</small>
              </div>
              <div className="hub__tile hub__tile--operator">
                <CheckIcon className="hub__tile-icon" />
                <span>SCENE</span>
                <strong>VERIFIED</strong>
                <small>Operator {OPERATOR.name}</small>
              </div>
            </div>
          </div>
        </main>

        <footer className="hub__footer">
          <span className="hub__operator">
            OPERATOR {OPERATOR.name} <span aria-hidden="true">/</span> IN SCENE
          </span>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
