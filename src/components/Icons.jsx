import gta6Logo from '../assets/gta6-logo.webp'

export function GtaLogo({ className = '', alt = 'Grand Theft Auto VI' }) {
  return (
    <img
      className={`gta-logo ${className}`}
      src={gta6Logo}
      alt={alt}
      draggable="false"
    />
  )
}

export function PlayIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 2.6v10.8L13 8 4 2.6Z" fill="currentColor" />
    </svg>
  )
}

export function InstagramIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="ig-gradient" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#feda75" />
          <stop offset="0.32" stopColor="#fa7e1e" />
          <stop offset="0.62" stopColor="#d62976" />
          <stop offset="1" stopColor="#962fbf" />
        </linearGradient>
      </defs>
      <rect
        x="3.1"
        y="3.1"
        width="17.8"
        height="17.8"
        rx="5.1"
        fill="none"
        stroke="url(#ig-gradient)"
        strokeWidth="1.8"
      />
      <circle
        cx="12"
        cy="12"
        r="4.15"
        fill="none"
        stroke="url(#ig-gradient)"
        strokeWidth="1.8"
      />
      <circle cx="17.25" cy="6.8" r="1.15" fill="url(#ig-gradient)" />
    </svg>
  )
}

export function ArrowIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M4 10h11M11 5l5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function ReplayIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M4.3 8.2A6.1 6.1 0 1 1 4 12M4.3 8.2V3.9M4.3 8.2h4.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function HomeIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M3.5 9.2 10 3.5l6.5 5.7V16h-4.7v-4.2H8.2V16H3.5V9.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
    </svg>
  )
}

export function CloseIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M5 5l10 10M15 5 5 15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}
