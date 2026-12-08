import { useEffect, useRef, useState } from 'react'
import Notice from './screens/Notice.jsx'
import Declined from './screens/Declined.jsx'
import Launcher from './screens/Launcher.jsx'
import Loading from './screens/Loading.jsx'
import VideoScreen from './screens/VideoScreen.jsx'
import Final from './screens/Final.jsx'

const SCREENS = ['notice', 'declined', 'launcher', 'connecting', 'video', 'final']

function initialScreen() {
  if (import.meta.env.DEV) {
    const requested = new URLSearchParams(window.location.search).get('screen')
    if (SCREENS.includes(requested)) return requested
  }
  return 'notice'
}

export default function App() {
  const [screen, setScreen] = useState(initialScreen)
  const [session, setSession] = useState(0)
  const [toast, setToast] = useState(null)
  const installPromptRef = useRef(null)
  const screenRef = useRef(screen)
  screenRef.current = screen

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

  // The Android wrapper calls this before letting Back leave the app.
  // Registered once so a screen change never briefly removes the handler.
  useEffect(() => {
    window.__gtaBack = () => {
      const current = screenRef.current
      if (current === 'declined') {
        setScreen('notice')
        return 'handled'
      }
      if (current === 'connecting' || current === 'video' || current === 'final') {
        setScreen('launcher')
        return 'handled'
      }
      return 'exit'
    }
    return () => {
      delete window.__gtaBack
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
    const titles = {
      notice: 'GTA 6 — Security Notice',
      declined: 'GTA 6 — Notice Declined',
      launcher: 'GTA 6 — Emulator Library',
      connecting: 'GTA 6 — Booting Emulator',
      video: 'GTA 6 — Emulator Output',
      final: "GTA 6 — You've Been Rickrolled",
    }
    document.title = titles[screen] ?? 'GTA 6 — Emulator'
  }, [screen])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const startSession = () => {
    setSession((value) => value + 1)
    setScreen('connecting')
  }

  const showToast = (message) => setToast(message)

  return (
    <div className="app">
      {screen === 'notice' && (
        <Notice onContinue={() => setScreen('launcher')} onCancel={() => setScreen('declined')} />
      )}

      {screen === 'declined' && <Declined onReturn={() => setScreen('notice')} />}

      {screen === 'launcher' && (
        <Launcher onPlay={startSession} onToast={showToast} installPromptRef={installPromptRef} />
      )}

      {screen === 'connecting' && (
        <Loading key={`session-${session}`} onComplete={() => setScreen('video')} />
      )}

      {screen === 'video' && (
        <VideoScreen key={`video-${session}`} onEnded={() => setScreen('final')} />
      )}

      {screen === 'final' && <Final onReplay={startSession} onHome={() => setScreen('launcher')} />}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
