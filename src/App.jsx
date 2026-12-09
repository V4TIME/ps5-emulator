import OpeningScreen from './screens/OpeningScreen.jsx'
import { useSystem } from './system/SystemContext.jsx'

// The supplied recording is the console itself, not a video behind a second UI.
export default function App() {
  const { notify, toast } = useSystem()

  return (
    <div className="app">
      <OpeningScreen onComplete={() => notify('Update in progress')} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
