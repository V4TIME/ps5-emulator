import gtaMark from '../assets/gta-vi-mark.webp'
import Backdrop from '../components/Backdrop.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import { GtaLogo, PlayIcon } from '../components/Icons.jsx'
import { OPERATOR } from '../system/SystemContext.jsx'

const APK_URL = `${import.meta.env.BASE_URL}ps5-emulator.apk`

const isNativeApp =
  typeof navigator !== 'undefined' && navigator.userAgent.includes('GTA6EmulatorApp')

export default function Launcher({ onPlay, onToast, onSettings, onControls, onSceneCheck, installPromptRef }) {
  const installApp = async () => {
    const prompt = installPromptRef?.current
    if (!prompt) {
      onToast('Open your browser menu and choose “Add to Home Screen” or “Install app”.')
      return
    }
    prompt.prompt()
    const { outcome } = await prompt.userChoice
    installPromptRef.current = null
    if (outcome === 'accepted') onToast('App installed. Launch it from your home screen.')
  }

  return (
    <section className="screen screen--launcher" aria-labelledby="library-title">
      <Backdrop variant="launcher" />

      <div className="launcher">
        <header className="topbar">
          <div className="topbar__brand">
            <img src={gtaMark} alt="" className="topbar__mark" />
            <div className="topbar__brand-copy">
              <span className="topbar__name">GTA 6</span>
              <span className="topbar__sub">EMULATOR</span>
            </div>
          </div>

          <nav className="topbar__nav" aria-label="Primary">
            <span className="nav-link nav-link--active" aria-current="page">
              LIBRARY
            </span>
            <button type="button" className="nav-link" onClick={onControls}>
              CONTROLS
            </button>
            <button type="button" className="nav-link" onClick={onSettings}>
              SETTINGS
            </button>
            {!isNativeApp && (
              <a className="nav-link nav-link--app" href={APK_URL} download="ps5-emulator.apk">
                GET APP
              </a>
            )}
          </nav>

          <div className="topbar__status" aria-label="Emulator status: ready">
            <span className="status-dot" aria-hidden="true" />
            <span className="topbar__status-label">EMULATOR READY</span>
            <span className="topbar__region">PS5 · V9.60</span>
          </div>
        </header>

        <main className="launcher__main">
          <div className="hero">
            <div className="hero__copy">
              <p className="eyebrow">EMULATOR LIBRARY</p>
              <GtaLogo className="hero__logo" />
              <p className="hero__tagline">
                Game image mounted. Leonida is ready to boot.
              </p>
            </div>

            <dl className="hero__meta">
              <div>
                <dt>SYSTEM</dt>
                <dd>PLAYSTATION 5</dd>
              </div>
              <div>
                <dt>RENDERER</dt>
                <dd className="is-online">VULKAN · HARDWARE</dd>
              </div>
              <div>
                <dt>PERFORMANCE</dt>
                <dd>4K / 60 FPS</dd>
              </div>
            </dl>
          </div>

          <div className="section-head">
            <div className="section-head__title">
              <h2 id="library-title">GAME LIBRARY</h2>
              <span className="section-head__count">01 TITLE</span>
            </div>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="section-head__meta">1 IMAGE MOUNTED</span>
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
                  READY TO BOOT
                </span>
                <span className="game-card__spec">PS5 · 4K HDR · 60 FPS</span>
              </div>

              <h3 className="game-card__title">GRAND THEFT AUTO VI</h3>
              <p className="game-card__meta">ACTION / ADVENTURE · SINGLE PLAYER · LEONIDA, USA</p>
              <p className="game-card__desc">
                Vice City, Leonida. Jason and Lucia are back in the biggest, most
                immersive evolution of the Grand Theft Auto series yet.
              </p>

              <div className="game-card__session">
                <div>
                  <span>SYSTEM</span>
                  <strong>PLAYSTATION 5</strong>
                </div>
                <div>
                  <span>IMAGE</span>
                  <strong>MOUNTED</strong>
                </div>
                <div>
                  <span>BOOT</span>
                  <strong>EST. 25 SEC</strong>
                </div>
              </div>

              <button type="button" className="btn btn--play" onClick={onPlay}>
                <span>OPEN GAME</span>
                <PlayIcon className="btn__icon" />
              </button>
              <p className="game-card__note">
                Simulated emulation · No game files, BIOS or account required
              </p>
              {!isNativeApp && (
                <a className="game-card__apk" href={APK_URL} download="ps5-emulator.apk">
                  DOWNLOAD THE ANDROID APP (APK)
                </a>
              )}
            </div>
          </article>

          <div className="operator-strip">
            <span className="operator-strip__avatar" aria-hidden="true">
              V
            </span>
            <div className="operator-strip__copy">
              <span>SYSTEM OPERATOR</span>
              <strong>{OPERATOR.name}</strong>
            </div>
            <span className="operator-strip__live">
              <span className="status-dot" aria-hidden="true" /> IN SCENE
            </span>
            <button type="button" className="operator-strip__action" onClick={onSceneCheck}>
              SCENE CHECK
            </button>
          </div>
        </main>

        <footer className="launcher__footer">
          <div className="launcher__footer-left">
            {!isNativeApp && (
              <>
                <a className="install-link" href={APK_URL} download="ps5-emulator.apk">
                  DOWNLOAD ANDROID APP
                </a>
                <span className="footer-sep" aria-hidden="true">/</span>
                <button type="button" className="install-link" onClick={installApp}>
                  INSTALL APP
                </button>
                <span className="footer-sep" aria-hidden="true">/</span>
              </>
            )}
            <span className="footer-mark">GTA 6 EMULATOR</span>
            <span className="footer-sep" aria-hidden="true">/</span>
            <span>FAN-MADE INTERFACE CONCEPT</span>
          </div>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
