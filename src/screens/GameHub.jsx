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
      <Backdrop variant="hub" />

      <div className="hub">
        <header className="hub__top">
          <button type="button" className="hub__back" onClick={onBack}>
            <ArrowLeftIcon className="hub__back-icon" />
            Library
          </button>
          <span className="hub__brand">
            <img src={gtaMark} alt="" className="hub__mark" />
            GTA 6 Emulator
          </span>
          <span className="hub__status">
            <span className="status-dot" aria-hidden="true" />
            System ready
          </span>
        </header>

        <main className="hub__main">
          <div className="hub__info">
            <GtaLogo className="hub__logo" />
            <h1 id="hub-title" className="hub__title">
              Grand Theft Auto VI
            </h1>
            <p className="hub__tagline">
              Vice City, Leonida. Jason and Lucia are ready for the next session.
            </p>

            <div className="hub__actions">
              <button type="button" className="btn btn--play" onClick={onPlay}>
                <PlayIcon className="btn__icon" />
                <span>Play</span>
              </button>
              <button type="button" className="btn btn--ghost" onClick={onControls}>
                <ControllerIcon className="btn__icon" />
                <span>Controls</span>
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

            <dl className="hub__facts">
              <div>
                <dt>
                  <TrophyIcon className="hub__fact-icon" /> Trophies
                </dt>
                <dd>0%</dd>
              </div>
              <div>
                <dt>
                  <StorageIcon className="hub__fact-icon" /> Storage
                </dt>
                <dd>148.2 GB</dd>
              </div>
              <div className="hub__fact--verified">
                <dt>
                  <CheckIcon className="hub__fact-icon" /> Scene
                </dt>
                <dd>Verified</dd>
              </div>
            </dl>
          </div>
        </main>

        <footer className="hub__footer">
          <span className="hub__operator">
            Operator {OPERATOR.name} <span aria-hidden="true">/</span> in scene
          </span>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
