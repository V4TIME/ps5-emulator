import { useCallback, useState } from 'react'
import OpeningScreen from './screens/OpeningScreen.jsx'
import StartupScreen from './screens/StartupScreen.jsx'
import { useSystem } from './system/SystemContext.jsx'

// The supplied recording is the console itself, not a video behind a second UI.
export default function App() {
  const { notify, toast, storageIssue } = useSystem()
  const [startup, setStartup] = useState(true)
  const completeStartup = useCallback(() => setStartup(false), [])
  const native = navigator.userAgent.includes('GTA6EmulatorApp')

  return (
    <div className={`app${startup ? '' : ' app--console'}${native ? ' app--native' : ''}`}>
      {startup ? <StartupScreen onComplete={completeStartup} /> : <>
        <header className="app-branding">
          {storageIssue && <div className="settings-warning" role="status">{storageIssue}</div>}
          <a className="follow-link" href="https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z"
            target={native ? '_self' : '_blank'} rel="noopener noreferrer"
            aria-label="Instagram profile for anandha.apk (opens another app)">
            <img src={`${import.meta.env.BASE_URL}instagram-logo.png`} alt="" width="24" height="24" /><span>FOLLOW ME</span>
          </a>
        </header>
        <OpeningScreen onComplete={() => notify('Update in progress')} focusOnMount />
      </>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
