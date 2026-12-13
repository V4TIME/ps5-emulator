import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { startConsole } from './live/console.js'
import './live/console.css'

const root = createRoot(document.getElementById('root'))
window.__gtaBack = () => 'handled'
startConsole().then(runtime => root.render(<App runtime={runtime} />)).catch(() => {
  window.__gtaBack = () => 'exit'
  root.render(<main className="center"><h1>Console unavailable</h1>
    <p>Use an up-to-date Android System WebView and try again.</p>
    <button autoFocus onClick={() => location.reload()}>Reload console</button></main>)
})
