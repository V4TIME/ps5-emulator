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
              <span className="topbar__sub">Emulator</span>
            </div>
          </div>

          <nav className="topbar__nav" aria-label="Primary">
            <span className="nav-link nav-link--active" aria-current="page">
              Library
            </span>
            <button type="button" className="nav-link" onClick={onControls}>
              Controls
            </button>
            <button type="button" className="nav-link" onClick={onSettings}>
              Settings
            </button>
            {!isNativeApp && (
              <a className="nav-link nav-link--app" href={APK_URL} download="ps5-emulator.apk">
                Get app
              </a>
            )}
          </nav>

          <div className="topbar__status" aria-label="Emulator status: ready">
            <span className="status-dot" aria-hidden="true" />
            <span className="topbar__status-label">Emulator ready</span>
            <span className="topbar__region">PS5 · 9.60</span>
          </div>
        </header>

        <main className="launcher__main">
          <div className="library-head">
            <div>
              <h2 id="library-title">Game library</h2>
              <p>One title installed on this console.</p>
            </div>
            <span className="library-head__count">1 game</span>
          </div>

          <article className="game-card">
            <div className="game-card__art">
              <div className="game-card__art-bg" role="img" aria-label="Grand Theft Auto VI key artwork" />
              <div className="game-card__art-scrim" aria-hidden="true" />
              <GtaLogo className="game-card__art-logo" alt="" />
              <span className="game-card__art-label">Leonida / Vice City</span>
            </div>

            <div className="game-card__body">
              <span className="chip chip--available">
                <span className="status-dot" aria-hidden="true" />
                Ready to boot
              </span>

              <h3 className="game-card__title">Grand Theft Auto VI</h3>
              <p className="game-card__meta">Action / adventure · Single player · Leonida, USA</p>
              <p className="game-card__desc">
                Vice City, Leonida. Jason and Lucia are back in the biggest, most
                immersive evolution of the Grand Theft Auto series yet.
              </p>

              <dl className="game-card__facts">
                <div>
                  <dt>System</dt>
                  <dd>PlayStation 5</dd>
                </div>
                <div>
                  <dt>Image</dt>
                  <dd>Mounted</dd>
                </div>
                <div>
                  <dt>Boot</dt>
                  <dd>~25 sec</dd>
                </div>
              </dl>

              <div className="game-card__actions">
                <button type="button" className="btn btn--play" onClick={onPlay}>
                  <span>Open game</span>
                  <PlayIcon className="btn__icon" />
                </button>
                {!isNativeApp && (
                  <a className="game-card__apk" href={APK_URL} download="ps5-emulator.apk">
                    Download Android app
                  </a>
                )}
              </div>

              <p className="game-card__note">
                Simulated emulation. No game files, BIOS or account required.
              </p>
            </div>
          </article>

          <div className="operator-strip">
            <span className="operator-strip__avatar" aria-hidden="true">
              V
            </span>
            <div className="operator-strip__copy">
              <span>System operator</span>
              <strong>{OPERATOR.name}</strong>
            </div>
            <span className="operator-strip__live">
              <span className="status-dot" aria-hidden="true" /> In scene
            </span>
            <button type="button" className="operator-strip__action" onClick={onSceneCheck}>
              Scene check
            </button>
          </div>
        </main>

        <footer className="launcher__footer">
          <div className="launcher__footer-left">
            <span className="footer-mark">GTA 6 Emulator</span>
            <span className="footer-sep" aria-hidden="true">/</span>
            <span>Fan-made interface concept</span>
            {!isNativeApp && (
              <>
                <span className="footer-sep" aria-hidden="true">/</span>
                <button type="button" className="install-link" onClick={installApp}>
                  Install app
                </button>
              </>
            )}
          </div>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
