import { useEffect, useRef, useState } from 'react'
import {
  AudioIcon,
  CheckIcon,
  CloseIcon,
  ControllerIcon,
  PowerIcon,
  SettingsIcon,
  StorageIcon,
  UserIcon,
  VideoIcon,
} from './Icons.jsx'
import {
  CONTROL_ACTIONS,
  OPERATOR,
  keyLabel,
  useSystem,
} from '../system/SystemContext.jsx'

const NAV = [
  { id: 'users', label: 'Users', Icon: UserIcon },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
  { id: 'controls', label: 'Controls', Icon: ControllerIcon },
  { id: 'audio', label: 'Audio', Icon: AudioIcon },
  { id: 'video', label: 'Video', Icon: VideoIcon },
  { id: 'storage', label: 'Storage', Icon: StorageIcon },
  { id: 'power', label: 'Power', Icon: PowerIcon },
]

const RESOLUTIONS = ['1080p', '1440p', '4K']
const OUTPUTS = ['HDMI', 'TV speakers', 'Headset']

function Toggle({ label, note, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`cc-toggle ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="cc-toggle__copy">
        <strong>{label}</strong>
        {note && <small>{note}</small>}
      </span>
      <span className="cc-toggle__track" aria-hidden="true">
        <span className="cc-toggle__thumb" />
      </span>
    </button>
  )
}

function Range({ label, value, onChange, suffix = '%' }) {
  return (
    <label className="cc-range">
      <span className="cc-range__head">
        <strong>{label}</strong>
        <b>
          {value}
          {suffix}
        </b>
      </span>
      <input
        type="range"
        min="0"
        max="100"
        value={value}
        style={{ '--range-pct': `${value}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function Segment({ label, value, options, onChange }) {
  return (
    <div className="cc-field">
      <span className="cc-field__label">{label}</span>
      <div className="cc-segment" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className={option === value ? 'is-active' : ''}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}

function UsersPanel() {
  const { notify } = useSystem()
  const [checks, setChecks] = useState({})
  const [running, setRunning] = useState(false)
  const timers = useRef([])

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), [])

  const runCheck = () => {
    if (running) return
    setRunning(true)
    setChecks({})
    const steps = ['Assets', 'Shaders', 'Controller', 'Scene']
    timers.current = steps.map((step, index) =>
      window.setTimeout(() => {
        setChecks((current) => ({ ...current, [step]: 'ok' }))
        if (index === steps.length - 1) {
          setRunning(false)
          notify('Scene verified. All systems nominal.')
        }
      }, 420 * (index + 1)),
    )
  }

  return (
    <div className="cc-panel">
      <div className="cc-panel__head">
        <h2>Users</h2>
        <p>Who is in the scene right now.</p>
      </div>

      <div className="operator-card">
        <span className="operator-card__avatar" aria-hidden="true">
          V
        </span>
        <div className="operator-card__copy">
          <span className="operator-card__eyebrow">System operator</span>
          <strong>{OPERATOR.name}</strong>
          <span className="operator-card__role">{OPERATOR.role} · in scene</span>
        </div>
        <span className="operator-card__live">
          <span className="status-dot" aria-hidden="true" /> LIVE
        </span>
      </div>

      <div className="cc-check">
        <div className="cc-check__head">
          <div>
            <strong>Scene check</strong>
            <span>Verify every layer the operator can see.</span>
          </div>
          <button type="button" className="btn btn--ghost btn--small" onClick={runCheck} disabled={running}>
            {running ? 'Checking…' : 'Run check'}
          </button>
        </div>
        <ul className="cc-check__list">
          {['Assets', 'Shaders', 'Controller', 'Scene'].map((step) => (
            <li key={step} className={checks[step] === 'ok' ? 'is-ok' : ''}>
              <span>{step}</span>
              <b>{checks[step] === 'ok' ? 'OK' : running ? '…' : 'WAITING'}</b>
            </li>
          ))}
        </ul>
      </div>

      <p className="cc-note">
        The operator stays in the scene across the library, boot sequence and playback.
      </p>
    </div>
  )
}

function SettingsPanel() {
  const { settings, updateSetting, resetSettings, notify } = useSystem()

  return (
    <div className="cc-panel">
      <div className="cc-panel__head">
        <h2>Settings</h2>
        <p>Console-wide options. Changes save automatically.</p>
      </div>

      <div className="cc-group">
        <h3>Display</h3>
        <Segment
          label="Output resolution"
          value={settings.resolution}
          options={RESOLUTIONS}
          onChange={(value) => updateSetting('resolution', value)}
        />
        <Toggle
          label="HDR"
          note="High dynamic range output"
          checked={settings.hdr}
          onChange={(value) => updateSetting('hdr', value)}
        />
        <Toggle
          label="120 Hz output"
          note="Only supported titles can use it"
          checked={settings.refresh120}
          onChange={(value) => updateSetting('refresh120', value)}
        />
        <Toggle
          label="Performance mode"
          note="Prefer frame rate over resolution"
          checked={settings.performance}
          onChange={(value) => updateSetting('performance', value)}
        />
        <Range
          label="Brightness"
          value={settings.brightness}
          onChange={(value) => updateSetting('brightness', value)}
        />
      </div>

      <div className="cc-group">
        <h3>Sound</h3>
        <Range
          label="Volume"
          value={settings.volume}
          onChange={(value) => updateSetting('volume', value)}
        />
        <Toggle
          label="3D audio"
          note="Spatial mix for headphones"
          checked={settings.audio3d}
          onChange={(value) => updateSetting('audio3d', value)}
        />
        <Toggle
          label="Subtitles"
          note="Show captions when available"
          checked={settings.subtitles}
          onChange={(value) => updateSetting('subtitles', value)}
        />
      </div>

      <div className="cc-group">
        <h3>Accessibility</h3>
        <Toggle
          label="Reduce motion"
          note="Disable decorative animation"
          checked={settings.reduceMotion}
          onChange={(value) => updateSetting('reduceMotion', value)}
        />
      </div>

      <button
        type="button"
        className="btn btn--ghost cc-reset"
        onClick={() => {
          resetSettings()
          notify('Display and sound settings restored.')
        }}
      >
        Reset display &amp; sound
      </button>
    </div>
  )
}

function ControlsPanel() {
  const { bindings, setBinding, resetBindings, gamepad, notify } = useSystem()
  const [capturing, setCapturing] = useState(null)

  useEffect(() => {
    if (!capturing) return undefined
    const onKey = (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setCapturing(null)
        return
      }
      setBinding(capturing, event.key)
      notify(`${CONTROL_ACTIONS.find((action) => action.id === capturing)?.label} set to ${keyLabel(event.key)}.`)
      setCapturing(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [capturing, setBinding, notify])

  return (
    <div className="cc-panel">
      <div className="cc-panel__head">
        <h2>Controls</h2>
        <p>Change the keys used by the emulator. Changes save automatically.</p>
      </div>

      <div className={`cc-device ${gamepad ? 'is-on' : ''}`}>
        <ControllerIcon className="cc-device__icon" />
        <div>
          <strong>{gamepad ? 'Controller connected' : 'No controller detected'}</strong>
          <span>
            {gamepad
              ? 'Wireless controller is ready.'
              : 'Keyboard works everywhere. Connect a controller and press a button to wake it.'}
          </span>
        </div>
        <span className="cc-device__status">{gamepad ? 'READY' : 'KEYBOARD'}</span>
      </div>

      <ul className="cc-bindings">
        {CONTROL_ACTIONS.map((action) => (
          <li key={action.id}>
            <span className="cc-bindings__label">{action.label}</span>
            <kbd>{capturing === action.id ? 'PRESS A KEY' : keyLabel(bindings[action.id])}</kbd>
            <button
              type="button"
              className={`cc-bindings__change ${capturing === action.id ? 'is-capturing' : ''}`}
              onClick={() => setCapturing(capturing === action.id ? null : action.id)}
            >
              {capturing === action.id ? 'Cancel' : 'Change'}
            </button>
          </li>
        ))}
      </ul>

      <div className="cc-actions-row">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            resetBindings()
            setCapturing(null)
            notify('Controls restored to defaults.')
          }}
        >
          Reset controls
        </button>
        <span className="cc-hint">Esc cancels. Bindings apply immediately.</span>
      </div>
    </div>
  )
}

function AudioPanel() {
  const { settings, updateSetting } = useSystem()
  return (
    <div className="cc-panel">
      <div className="cc-panel__head">
        <h2>Audio</h2>
        <p>Output and volume for the emulator scene.</p>
      </div>
      <div className="cc-output">
        <AudioIcon className="cc-output__icon" />
        <div>
          <span>OUTPUT DEVICE</span>
          <strong>{settings.output || 'HDMI'}</strong>
        </div>
        <span className="cc-output__live">ACTIVE</span>
      </div>
      <Range
        label="Volume"
        value={settings.volume}
        onChange={(value) => updateSetting('volume', value)}
      />
      <Toggle
        label="Mute"
        note="Silence the emulator output"
        checked={settings.muted}
        onChange={(value) => updateSetting('muted', value)}
      />
      <Toggle
        label="3D audio"
        note="Spatial mix for headphones"
        checked={settings.audio3d}
        onChange={(value) => updateSetting('audio3d', value)}
      />
      <Segment
        label="Output device"
        value={settings.output || 'HDMI'}
        options={OUTPUTS}
        onChange={(value) => updateSetting('output', value)}
      />
    </div>
  )
}

function VideoPanel() {
  const { settings, updateSetting } = useSystem()
  return (
    <div className="cc-panel">
      <div className="cc-panel__head">
        <h2>Video</h2>
        <p>Picture options for the current output.</p>
      </div>
      <div className="cc-output">
        <VideoIcon className="cc-output__icon" />
        <div>
          <span>VIDEO OUTPUT</span>
          <strong>
            {settings.resolution} {settings.hdr ? 'HDR' : 'SDR'}
            {settings.refresh120 ? ' · 120 Hz' : ' · 60 Hz'}
          </strong>
        </div>
        <span className="cc-output__live">ACTIVE</span>
      </div>
      <Segment
        label="Resolution"
        value={settings.resolution}
        options={RESOLUTIONS}
        onChange={(value) => updateSetting('resolution', value)}
      />
      <Toggle
        label="HDR"
        note="High dynamic range output"
        checked={settings.hdr}
        onChange={(value) => updateSetting('hdr', value)}
      />
      <Toggle
        label="120 Hz output"
        note="Smooth motion when supported"
        checked={settings.refresh120}
        onChange={(value) => updateSetting('refresh120', value)}
      />
      <Toggle
        label="Performance mode"
        note="Prefer frame rate over resolution"
        checked={settings.performance}
        onChange={(value) => updateSetting('performance', value)}
      />
      <Range
        label="Brightness"
        value={settings.brightness}
        onChange={(value) => updateSetting('brightness', value)}
      />
    </div>
  )
}

function StoragePanel() {
  const { notify } = useSystem()
  return (
    <div className="cc-panel">
      <div className="cc-panel__head">
        <h2>Storage</h2>
        <p>Console storage used by the emulator scene.</p>
      </div>
      <div className="cc-storage">
        <div className="cc-storage__head">
          <strong>SSD · 2 TB</strong>
          <span>76% used</span>
        </div>
        <div className="cc-storage__bar" aria-hidden="true">
          <span style={{ width: '76%' }} />
        </div>
        <ul className="cc-storage__list">
          <li>
            <span>Grand Theft Auto VI</span>
            <b>148.2 GB</b>
          </li>
          <li>
            <span>Captures</span>
            <b>12.4 GB</b>
          </li>
          <li>
            <span>System software</span>
            <b>31.8 GB</b>
          </li>
          <li>
            <span>Free space</span>
            <b>1.3 TB</b>
          </li>
        </ul>
      </div>
      <button
        type="button"
        className="btn btn--ghost"
        onClick={() => notify('No scene files can be removed while the emulator is running.')}
      >
        Free up space
      </button>
    </div>
  )
}

function PowerPanel({ onNavigate, closeCenter }) {
  return (
    <div className="cc-panel">
      <div className="cc-panel__head">
        <h2>Power</h2>
        <p>Leave the scene without losing your settings.</p>
      </div>
      <div className="cc-power">
        <button
          type="button"
          className="cc-power__row"
          onClick={() => window.location.reload()}
        >
          <PowerIcon />
          <span>
            <strong>Restart emulator</strong>
            <small>Reload the console and keep your settings.</small>
          </span>
        </button>
        <button
          type="button"
          className="cc-power__row"
          onClick={() => {
            onNavigate('launcher')
            closeCenter()
          }}
        >
          <StorageIcon />
          <span>
            <strong>Return to library</strong>
            <small>Close the game and go back to the library.</small>
          </span>
        </button>
        <button
          type="button"
          className="cc-power__row cc-power__row--danger"
          onClick={() => {
            onNavigate('notice')
            closeCenter()
          }}
        >
          <PowerIcon />
          <span>
            <strong>Turn off</strong>
            <small>Return to the security notice.</small>
          </span>
        </button>
      </div>
    </div>
  )
}

export default function ControlCenter({ onNavigate }) {
  const {
    open,
    panel,
    setPanel,
    closeCenter,
    now,
  } = useSystem()
  const sheetRef = useRef(null)
  const previousFocus = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    previousFocus.current = document.activeElement
    const timer = window.setTimeout(() => sheetRef.current?.focus(), 30)

    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeCenter()
        return
      }
      if (event.key !== 'Tab' || !sheetRef.current) return
      const focusable = sheetRef.current.querySelectorAll(
        'button:not([disabled]), input, [href], [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === sheetRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
      previousFocus.current?.focus?.()
    }
  }, [open, closeCenter])

  if (!open) return null

  return (
    <div className="cc" role="dialog" aria-modal="true" aria-labelledby="cc-title">
      <button
        type="button"
        className="cc__scrim"
        aria-label="Close Control Center"
        onClick={closeCenter}
      />
      <section className="cc__sheet" ref={sheetRef} tabIndex={-1}>
        <header className="cc__head">
          <div className="cc__identity">
            <span className="cc__avatar" aria-hidden="true">
              V
            </span>
            <div>
              <strong id="cc-title">{OPERATOR.name}</strong>
              <span>{OPERATOR.role} · in scene</span>
            </div>
          </div>
          <div className="cc__meta">
            <span className="cc__clock">
              {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="cc__firmware">System 9.60</span>
          </div>
          <button
            type="button"
            className="cc__close"
            onClick={closeCenter}
            aria-label="Close Control Center"
          >
            <CloseIcon />
          </button>
        </header>

        <nav className="cc__rail" aria-label="Control Center">
          {NAV.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`cc__nav ${panel === id ? 'is-active' : ''}`}
              aria-current={panel === id ? 'page' : undefined}
              onClick={() => setPanel(id)}
            >
              <Icon className="cc__nav-icon" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="cc__body">
          {panel === 'users' && <UsersPanel />}
          {panel === 'settings' && <SettingsPanel />}
          {panel === 'controls' && <ControlsPanel />}
          {panel === 'audio' && <AudioPanel />}
          {panel === 'video' && <VideoPanel />}
          {panel === 'storage' && <StoragePanel />}
          {panel === 'power' && (
            <PowerPanel onNavigate={onNavigate} closeCenter={closeCenter} />
          )}
        </div>

        <footer className="cc__foot">
          <span>
            <CheckIcon className="cc__check" /> Scene verified by {OPERATOR.name}
          </span>
          <span>Press Esc to close</span>
        </footer>
      </section>
    </div>
  )
}
