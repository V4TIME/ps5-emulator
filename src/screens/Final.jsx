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

const INSTAGRAM_URL = 'https://www.instagram.com/ananda.krishnannn/'
const INSTAGRAM_HANDLE = '@ananda.krishnannn'

export default function Final({ onReplay, onHome }) {
  return (
    <section className="screen screen--final" aria-labelledby="final-title">
      <Backdrop variant="final" />

      <div className="final">
        <header className="final__top">
          <GtaLogo className="final__logo" />
          <span className="final__session">EMULATION COMPLETE</span>
        </header>

        <main className="final__main">
          <p className="eyebrow">PRANK DELIVERED</p>
          <h1 id="final-title" className="final__title">
            YOU&apos;VE BEEN RICKROLLED.
          </h1>
          <p className="final__thanks">Thanks for playing!</p>

          <div className="final__rule" aria-hidden="true" />

          <div className="follow">
            <div className="follow__head">
              <InstagramIcon className="follow__icon" />
              <div>
                <p className="follow__label">FOLLOW ME ON INSTAGRAM</p>
                <a
                  className="follow__handle"
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {INSTAGRAM_HANDLE}
                  <ArrowIcon className="follow__arrow" />
                </a>
              </div>
            </div>

            <a
              className="btn btn--instagram"
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <InstagramIcon className="btn__icon" />
              <span>FOLLOW ON INSTAGRAM</span>
            </a>
          </div>

          <p className="final__operator">
            <CheckIcon className="final__operator-icon" />
            SCENE VERIFIED BY {OPERATOR.name}
            <span aria-hidden="true"> / </span>
            {OPERATOR.role.toUpperCase()}
          </p>

          <div className="final__actions">
            <button type="button" className="btn btn--primary" onClick={onReplay}>
              <ReplayIcon className="btn__icon" />
              <span>REPLAY</span>
            </button>
            <button type="button" className="btn btn--ghost" onClick={onHome}>
              <HomeIcon className="btn__icon" />
              <span>HOME</span>
            </button>
          </div>
        </main>

        <footer className="final__footer">
          <span className="footer-mark">GTA 6 EMULATOR</span>
          <Disclaimer compact />
        </footer>
      </div>
    </section>
  )
}
