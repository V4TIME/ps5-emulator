import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { normalizeSetup } from './recording.js'

const STORAGE_KEY = 'gta6-emulator-system-v1'

export const OPERATOR = { name: 'V4TIME', role: 'System operator' }

export const DEFAULT_SETTINGS = {
  hdr: true,
  performance: true,
  refresh120: false,
  reduceMotion: false,
  volume: 80,
  muted: false,
  brightness: 100,
  resolution: '4K',
  audio3d: true,
  subtitles: false,
  output: 'HDMI',
}

export const DEFAULT_BINDINGS = {
  controlCenter: 'Escape',
  play: 'Enter',
  skip: 's',
  back: 'Backspace',
  replay: 'r',
}

export const CONTROL_ACTIONS = [
  { id: 'controlCenter', label: 'Open Control Center' },
  { id: 'play', label: 'Play / boot game' },
  { id: 'skip', label: 'Skip video to result' },
  { id: 'back', label: 'Back / return home' },
  { id: 'replay', label: 'Replay from result' },
]

export function keyLabel(key) {
  if (!key) return '—'
  const labels = {
    Escape: 'ESC',
    Backspace: 'BACK',
    Enter: 'ENTER',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
    ' ': 'SPACE',
  }
  return labels[key] || key.toUpperCase()
}

function readStored() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return { value: null, error: null }
    const value = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || (value.schemaVersion !== undefined && value.schemaVersion !== 1)) throw new Error('Unsupported settings')
    for (const key of ['settings', 'bindings', 'setup']) {
      if (value[key] !== undefined && (!value[key] || typeof value[key] !== 'object' || Array.isArray(value[key]))) throw new Error('Invalid settings')
    }
    const setup = normalizeSetup(value.setup)
    if (value.setup && Object.keys(setup).some(key => value.setup[key] !== undefined && setup[key] !== value.setup[key])) throw new Error('Invalid preference')
    return { value, error: null }
  } catch {
    return { value: null, error: 'Settings could not be read. Changes apply to this session only; saved data was not overwritten.' }
  }
}

const SystemContext = createContext(null)

export function SystemProvider({ children }) {
  const storage = useMemo(readStored, [])
  const stored = storage.value
  const [storageIssue, setStorageIssue] = useState(storage.error)
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS, ...stored?.settings })
  const [setup, setSetup] = useState(() => normalizeSetup(stored?.setup))
  const [bindings, setBindings] = useState({ ...DEFAULT_BINDINGS, ...stored?.bindings })
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState('settings')
  const [toast, setToast] = useState(null)
  const [gamepad, setGamepad] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const toastTimer = useRef(null)

  useEffect(() => {
    if (storage.error) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, settings, bindings, setup }))
      setStorageIssue(null)
    } catch {
      setStorageIssue('Settings could not be saved. Changes apply to this session only.')
    }
  }, [settings, bindings, setup, storage.error])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.reduceMotion = settings.reduceMotion ? 'true' : 'false'
    root.style.setProperty('--scene-brightness', String(settings.brightness / 100))
  }, [settings.reduceMotion, settings.brightness])

  useEffect(() => {
    document.documentElement.style.setProperty('--app-text-scale', [1, 1.15, 1.3, 1.5][setup.textSize])
  }, [setup.textSize])

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [open])

  useEffect(() => {
    const onConnect = () => setGamepad(true)
    const onDisconnect = () => setGamepad(false)
    window.addEventListener('gamepadconnected', onConnect)
    window.addEventListener('gamepaddisconnected', onDisconnect)
    return () => {
      window.removeEventListener('gamepadconnected', onConnect)
      window.removeEventListener('gamepaddisconnected', onDisconnect)
    }
  }, [])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const notify = useCallback((message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2800)
  }, [])

  const updateSetting = useCallback((key, value) => {
    setSettings((current) => ({ ...current, [key]: value }))
  }, [])

  const updateSetup = useCallback((key, value) => {
    setSetup(current => normalizeSetup({ ...current, [key]: value }))
  }, [])

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS)
  }, [])

  const setBinding = useCallback((action, key) => {
    setBindings((current) => {
      const previous = current[action]
      const next = { ...current, [action]: key }
      Object.keys(next).forEach((id) => {
        if (id !== action && next[id] === key) next[id] = previous
      })
      return next
    })
  }, [])

  const resetBindings = useCallback(() => {
    setBindings(DEFAULT_BINDINGS)
  }, [])

  const openCenter = useCallback((nextPanel = 'settings') => {
    setPanel(nextPanel)
    setOpen(true)
  }, [])

  const closeCenter = useCallback(() => setOpen(false), [])

  const value = useMemo(
    () => ({
      setup,
      updateSetup,
      storageIssue,
      settings,
      updateSetting,
      resetSettings,
      bindings,
      setBinding,
      resetBindings,
      open,
      panel,
      setPanel,
      openCenter,
      closeCenter,
      notify,
      toast,
      gamepad,
      now,
    }),
    [
      setup,
      updateSetup,
      storageIssue,
      settings,
      updateSetting,
      resetSettings,
      bindings,
      setBinding,
      resetBindings,
      open,
      panel,
      openCenter,
      closeCenter,
      notify,
      toast,
      gamepad,
      now,
    ],
  )

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>
}

export function useSystem() {
  const value = useContext(SystemContext)
  if (!value) throw new Error('useSystem must be used inside SystemProvider')
  return value
}
