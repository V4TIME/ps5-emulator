import { useCallback, useEffect, useRef, useState } from 'react'
import Notice from './screens/Notice.jsx'
import Declined from './screens/Declined.jsx'
import Launcher from './screens/Launcher.jsx'
import GameHub from './screens/GameHub.jsx'
import OpeningScreen from './screens/OpeningScreen.jsx'
import Loading from './screens/Loading.jsx'
import VideoScreen from './screens/VideoScreen.jsx'
import Final from './screens/Final.jsx'
import ControlCenter from './components/ControlCenter.jsx'
import { keyLabel, useSystem } from './system/SystemContext.jsx'

const SCREENS = ['notice', 'declined', 'launcher', 'gamehub', 'opening', 'connecting', 'video', 'final']

function initialScreen() {
  if (import.meta.env.DEV) {
    const requested = new URLSearchParams(window.location.search).get('screen')
    if (SCREENS.includes(requested)) return requested
  }
  return 'notice'
}

export default function App() {
  const { bindings, open, openCenter, closeCenter, toast, notify } = useSystem()
  const [screen, setScreen] = useState(initialScreen)
  const [session, setSession] = useState(0)
  const installPromptRef = useRef(null)
  const screenRef = useRef(screen)
  const uiRef = useRef({ open, closeCenter })
  screenRef.current = screen
  uiRef.current = { open, closeCenter }

  useEffect(() => {
    const capture = (event) => {
      event.preventDefault()
      installPromptRef.current = event
    }
    const clear = () => {
      installPromptRef.current = null
    }
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', clear)
    return () => {
      window.removeEventListener('beforeinstallprompt', capture)
      window.removeEventListener('appinstalled', clear)
    }
  }, [])

  const startSession = useCallback(() => {
    setSession((value) => value + 1)
    setScreen('connecting')
  }, [])

  const goBack = useCallback(() => {
    const current = screenRef.current
    if (current === 'declined') {
      setScreen('notice')
      return 'handled'
    }
    if (current === 'opening') {
      setScreen('gamehub')
      return 'handled'
    }
    if (current === 'gamehub' || current === 'connecting' || current === 'video' || current === 'final') {
      setScreen('launcher')
      return 'handled'
    }
    return 'exit'
  }, [])

  // The Android wrapper calls this before letting Back leave the app.
  // Registered once so a screen change never briefly removes the handler.
  useEffect(() => {
    window.__gtaBack = () => {
      if (uiRef.current.open) {
        uiRef.current.closeCenter()
        return 'handled'
      }
      return goBack()
    }
    return () => {
      delete window.__gtaBack
    }
  }, [goBack])

  useEffect(() => {
    window.scrollTo(0, 0)
    const titles = {
      notice: 'GTA 6 — Security Notice',
      declined: 'GTA 6 — Notice Declined',
      launcher: 'GTA 6 — Emulator Library',
      gamehub: 'GTA 6 — Game Hub',
      opening: 'GTA 6 — Interactive Opening',
      connecting: 'GTA 6 — Booting Emulator',
      video: 'GTA 6 — Emulator Output',
      final: "GTA 6 — You've Been Rickrolled",
    }
    document.title = titles[screen] ?? 'GTA 6 — Emulator'
  }, [screen])

  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || open) return
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const key = event.key
      const hit = (action) => bindings[action] === key
      if (hit('controlCenter')) {
        if (screenRef.current === 'notice' || screenRef.current === 'declined') return
        event.preventDefault()
        openCenter()
        return
      }
      const onControl = event.target?.closest?.('button, a, [role="switch"]')
      if (onControl && (key === 'Enter' || key === ' ')) return
      if (screenRef.current === 'launcher' && hit('play')) {
        event.preventDefault()
        setScreen('gamehub')
        return
      }
      if (screenRef.current === 'gamehub' && hit('play')) {
        event.preventDefault()
        setScreen('opening')
        return
      }
      if (screenRef.current === 'final' && hit('replay')) {
        event.preventDefault()
        startSession()
        return
      }
      if (hit('back')) {
        event.preventDefault()
        goBack()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bindings, open, openCenter, startSession, goBack])

  return (
    <div className="app">
      {screen === 'notice' && (
        <Notice onContinue={() => setScreen('launcher')} onCancel={() => setScreen('declined')} />
      )}

      {screen === 'declined' && <Declined onReturn={() => setScreen('notice')} />}

      {screen === 'launcher' && (
        <Launcher
          onPlay={() => setScreen('gamehub')}
          onToast={notify}
          onSettings={() => openCenter('settings')}
          onControls={() => openCenter('controls')}
          onSceneCheck={() => openCenter('users')}
          installPromptRef={installPromptRef}
        />
      )}

      {screen === 'gamehub' && (
        <GameHub
          onPlay={() => setScreen('opening')}
          onBack={() => setScreen('launcher')}
          onControls={() => openCenter('controls')}
          onSettings={() => openCenter('settings')}
        />
      )}

      {screen === 'opening' && (
        <OpeningScreen onComplete={startSession} onBack={() => setScreen('gamehub')} />
      )}

      {screen === 'connecting' && (
        <Loading key={`session-${session}`} onComplete={() => setScreen('video')} />
      )}

      {screen === 'video' && (
        <VideoScreen key={`video-${session}`} onEnded={() => setScreen('final')} />
      )}

      {screen === 'final' && <Final onReplay={startSession} onHome={() => setScreen('launcher')} />}

      {screen !== 'notice' && screen !== 'declined' && screen !== 'opening' && screen !== 'video' && (
        <button
          type="button"
          className="ps-button"
          onClick={() => openCenter('settings')}
          aria-label="Open Control Center"
        >
          <span className="ps-button__glyph">PS</span>
          <span className="ps-button__hint">{keyLabel(bindings.controlCenter)}</span>
        </button>
      )}

      <ControlCenter onNavigate={setScreen} />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
