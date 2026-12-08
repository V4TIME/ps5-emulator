export default function Backdrop({ variant = 'default' }) {
  return (
    <div className={`backdrop backdrop--${variant}`} aria-hidden="true">
      <div className="backdrop__image" />
      <div className="backdrop__scrim" />
      <div className="backdrop__vignette" />
    </div>
  )
}
