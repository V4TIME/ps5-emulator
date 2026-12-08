import Backdrop from '../components/Backdrop.jsx'
import Disclaimer from '../components/Disclaimer.jsx'

export default function Declined({ onReturn }) {
  return (
    <section className="screen screen--declined" aria-labelledby="declined-title">
      <Backdrop variant="notice" />
      <div className="declined">
        <p className="eyebrow">SESSION TERMINATED</p>
        <h1 id="declined-title" className="declined__title">
          NOTICE DECLINED
        </h1>
        <p className="declined__copy">
          This demonstration cannot continue without acknowledgement of the security
          notice.
        </p>
        <button type="button" className="btn btn--primary" onClick={onReturn}>
          RETURN TO NOTICE
        </button>
        <Disclaimer />
      </div>
    </section>
  )
}
