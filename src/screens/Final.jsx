import Backdrop from '../components/Backdrop.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import {
  CheckIcon,
  GtaLogo,
  InstagramIcon,
  ReplayIcon,
  HomeIcon,
  ArrowIcon,
} from '../components/Icons.jsx'
import { OPERATOR } from '../system/SystemContext.jsx'

const INSTAGRAM_URL = 'https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z'
const INSTAGRAM_HANDLE = '@anandha.apk'

export default function Final({ onReplay, onHome }) {
  return (
    <section className="screen screen--final" aria-labelledby="final-title">
      <Backdrop variant="final" />

      <div className="final">
        <header className="final__top">
          <GtaLogo className="final__logo" />
          <span className="final__session">Emulation complete</span>
        </header>

        <main className="final__main">
          <h1 id="final-title" className="final__title">
            YOU&apos;VE BEEN RICKROLLED.
          </h1>
          <p className="final__thanks">Thanks for playing!</p>

          <div className="final__rule" aria-hidden="true" />

          <div className="follow">
            <a
              className="btn btn--instagram follow__cta"
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <InstagramIcon className="btn__icon" />
              <span className="follow__cta-label">
                <span className="follow__cta-kicker">Follow me on Instagram</span>
                <strong>{INSTAGRAM_HANDLE}</strong>
              </span>
              <ArrowIcon className="follow__arrow" />
            </a>
          </div>

          <p className="final__operator">
            <CheckIcon className="final__operator-icon" />
            Scene verified by {OPERATOR.name}
            <span aria-hidden="true"> / </span>
            {OPERATOR.role}
          </p>

          <div className="final__actions">
            <button type="button" className="btn btn--primary" onClick={onReplay}>
              <ReplayIcon className="btn__icon" />
              <span>Replay</span>
            </button>
            <button type="button" className="btn btn--ghost" onClick={onHome}>
              <HomeIcon className="btn__icon" />
              <span>Home</span>
            </button>
          </div>
        </main>

        <footer className="final__footer">
          <span className="footer-mark">GTA 6 Emulator</span>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
