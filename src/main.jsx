import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { SystemProvider } from './system/SystemContext.jsx'
import './styles.css'

const isNativeApp =
  typeof navigator !== 'undefined' && navigator.userAgent.includes('GTA6EmulatorApp')

if (import.meta.env.PROD && !isNativeApp && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SystemProvider>
      <App />
    </SystemProvider>
  </React.StrictMode>,
)
