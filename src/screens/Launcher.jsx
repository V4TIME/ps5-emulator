import Backdrop from '../components/Backdrop.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { GtaLogo, PlayIcon } from '../components/Icons.jsx'

export default function Launcher({ onPlay, onToast }) {
  return (
    <section className="screen screen--launcher" aria-labelledby="library-title">
      <Backdrop variant="launcher" />

      <div className="launcher">
        <header className="topbar">
          <div className="topbar__brand">
            <img src="/assets/gta-vi-mark.webp" alt="" className="topbar__mark" />
            <div className="topbar__brand-copy">
              <span className="topbar__name">GTA 6</span>
              <span className="topbar__sub">CLOUD GAMING</span>
            </div>
          </div>

          <nav className="topbar__nav" aria-label="Primary">
            <span className="nav-link nav-link--active" aria-current="page">
              LIBRARY
            </span>
            <button type="button" className="nav-link" onClick={() => onToast('The store is not part of this demonstration.')}>
              STORE
            </button>
            <button type="button" className="nav-link" onClick={() => onToast('No news feed is available in this demonstration.')}>
              NEWS
            </button>
          </nav>

          <div className="topbar__status" aria-label="Cloud status: connected">
            <span className="status-dot" aria-hidden="true" />
            <span className="topbar__status-label">CONNECTED</span>
            <span className="topbar__region">LEONIDA · US-EAST</span>
          </div>
        </header>

        <main className="launcher__main">
          <div className="hero">
            <div className="hero__copy">
              <p className="eyebrow">CLOUD GAMING LIBRARY</p>
              <GtaLogo className="hero__logo" />
              <p className="hero__tagline">
                Leonida is online. Your session is ready.
              </p>
            </div>

            <dl className="hero__meta">
              <div>
                <dt>REGION</dt>
                <dd>LEONIDA / US-EAST</dd>
              </div>
              <div>
                <dt>NETWORK</dt>
                <dd className="is-online">ALL SYSTEMS OPERATIONAL</dd>
              </div>
              <div>
                <dt>LATENCY</dt>
                <dd>14 MS</dd>
              </div>
            </dl>
          </div>

          <div className="section-head">
            <div className="section-head__title">
              <h2 id="library-title">AVAILABLE GAMES</h2>
              <span className="section-head__count">01 TITLE</span>
            </div>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="section-head__meta">SORTED BY READINESS</span>
          </div>

          <article className="game-card">
            <div className="game-card__art">
              <div className="game-card__art-bg" role="img" aria-label="Grand Theft Auto VI key artwork" />
              <div className="game-card__art-scrim" aria-hidden="true" />
              <GtaLogo className="game-card__art-logo" alt="" />
              <span className="game-card__art-label">LEONIDA / VICE CITY</span>
              <span className="game-card__art-code">TITLE 001</span>
            </div>

            <div className="game-card__body">
              <div className="game-card__top">
                <span className="chip chip--available">
                  <span className="status-dot" aria-hidden="true" />
                  AVAILABLE
                </span>
                <span className="game-card__spec">CLOUD · 4K HDR · 60 FPS</span>
              </div>

              <h3 className="game-card__title">GRAND THEFT AUTO VI</h3>
              <p className="game-card__meta">ACTION / ADVENTURE · SINGLE PLAYER · LEONIDA, USA</p>
              <p className="game-card__desc">
                Vice City, Leonida. Jason and Lucia are back in the biggest, most
                immersive evolution of the Grand Theft Auto series yet.
              </p>

              <div className="game-card__session">
                <div>
                  <span>SESSION</span>
                  <strong>INSTANT</strong>
                </div>
                <div>
                  <span>DOWNLOAD</span>
                  <strong>NOT REQUIRED</strong>
                </div>
                <div>
                  <span>QUEUE</span>
                  <strong>EST. 25 SEC</strong>
                </div>
              </div>

              <button type="button" className="btn btn--play" onClick={onPlay}>
                <span>PLAY ON CLOUD</span>
                <PlayIcon className="btn__icon" />
              </button>
              <p className="game-card__note">
                Simulated connection · No game files or account required
              </p>
            </div>
          </article>
        </main>

        <footer className="launcher__footer">
          <div className="launcher__footer-left">
            <span className="footer-mark">GTA 6 CLOUD</span>
            <span className="footer-sep" aria-hidden="true">/</span>
            <span>FAN-MADE INTERFACE CONCEPT</span>
          </div>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
