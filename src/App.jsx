import { useEffect, useState } from 'react'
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

  useEffect(() => {
    window.scrollTo(0, 0)
    const titles = {
      notice: 'GTA 6 — Security Notice',
      declined: 'GTA 6 — Notice Declined',
      launcher: 'GTA 6 — Cloud Gaming Library',
      connecting: 'GTA 6 — Connecting to Cloud',
      video: 'GTA 6 — Cloud Session',
      final: "GTA 6 — You've Been Rickrolled",
    }
    document.title = titles[screen] ?? 'GTA 6 — Cloud Gaming'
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

      {screen === 'launcher' && <Launcher onPlay={startSession} onToast={showToast} />}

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
