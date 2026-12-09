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

function LineIcon({ className, children }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function SettingsIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
    </LineIcon>
  )
}

export function UserIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <circle cx="12" cy="8.2" r="3.4" />
      <path d="M5.2 20c.6-3.4 3.3-5.4 6.8-5.4s6.2 2 6.8 5.4" />
    </LineIcon>
  )
}

export function ControllerIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <path d="M7.4 7.5h9.2a5 5 0 0 1 4.6 7l-1.1 2.6a2 2 0 0 1-3.4.6l-1.8-2.1h-5.8l-1.8 2.1a2 2 0 0 1-3.4-.6l-1.1-2.6a5 5 0 0 1 4.6-7Z" />
      <path d="M7.2 10.6v3M5.7 12.1h3M15.6 11.2h.01M18 13.1h.01" />
    </LineIcon>
  )
}

export function AudioIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4Z" />
      <path d="M15.4 9.1a4 4 0 0 1 0 5.8M17.8 6.8a7.4 7.4 0 0 1 0 10.4" />
    </LineIcon>
  )
}

export function VideoIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <rect x="3.2" y="5" width="17.6" height="12" rx="2" />
      <path d="M9 2.9 12 6l3-3.1" />
    </LineIcon>
  )
}

export function StorageIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <rect x="3.4" y="5" width="17.2" height="14" rx="2" />
      <path d="M3.4 11h17.2M7 16.2h.01M10.4 16.2h.01" />
    </LineIcon>
  )
}

export function PowerIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <path d="M12 3.2v8.2" />
      <path d="M7.1 6.4a7.4 7.4 0 1 0 9.8 0" />
    </LineIcon>
  )
}

export function PauseIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M6 4h3v12H6zM11 4h3v12h-3z" fill="currentColor" />
    </svg>
  )
}

export function SkipIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 4.2v11.6L12.4 10 4 4.2Z" fill="currentColor" />
      <path d="M14.4 4.2h1.8v11.6h-1.8z" fill="currentColor" />
    </svg>
  )
}

export function VolumeIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4Z" />
      <path d="M15.4 9.1a4 4 0 0 1 0 5.8" />
    </LineIcon>
  )
}

export function CheckIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="m4.5 10.4 3.6 3.6 7.4-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function ArrowLeftIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M16 10H5M9 5l-5 5 5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  )
}

export function TrophyIcon({ className = '' }) {
  return (
    <LineIcon className={className}>
      <path d="M8 4.2h8v3.2a4 4 0 0 1-8 0Z" />
      <path d="M8 5.4H5.2v1.4A3 3 0 0 0 8 9.8M16 5.4h2.8v1.4a3 3 0 0 1-2.8 3" />
      <path d="M12 11.4v3.4M9 18.2h6M10 14.8h4l.6 3.4H9.4Z" />
    </LineIcon>
  )
}
