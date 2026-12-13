import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import Playback from './live/Playback.jsx'
import { Follow, Library, readPlayers } from './live/Library.jsx'
import { light, Settings, Setup } from './live/Setup.jsx'

const setup = ['navigation','text','subtitles','brightness','finish']
const video = ['startup','opening','player']
const target = 'button:enabled, a, input'

export default function App({ runtime }) {
  const view = useSyncExternalStore(runtime.subscribe, runtime.snapshot)
  const { route, prefs, save } = view
  const [selection, select] = useState(0)
  const [players, setPlayers] = useState(readPlayers)
  const [reset, setReset] = useState(false)
  const focus = useRef(new Map()), screen = useRef(null)
  const playing = video.includes(route)
  const recovery = route.endsWith('-error')
  const modal = reset || save === 2

  function send(action, value) {
    const active = document.activeElement
    if (action === 'setup' || action === 'play') focus.current.delete('games')
    if (action === 'open' && active?.matches(target)) {
      focus.current.set(route, active.getAttribute('aria-label') || active.textContent)
    }
    return runtime.dispatch(action, value, view)
  }
  useLayoutEffect(() => {
    const el = screen.current
    if (!el) return
    const label = focus.current.get(route)
    const returned = label && [...el.querySelectorAll(target)].find(node => (node.getAttribute('aria-label') || node.textContent) === label)
    if (!modal) focus.current.delete(route)
    const first = modal ? el.querySelector('dialog button') : returned || el.querySelector('[data-start],input[type=search],.choice button:enabled,.settings-body [aria-pressed=true],.primary') || el.querySelector(target)
    first?.focus({ preventScroll: true })
  }, [route, modal])
  useLayoutEffect(() => {
    const back = () => {
      if (reset) { setReset(false); return 'handled' }
      return send('back')
    }
    function handle(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      const input = event.target instanceof HTMLInputElement
      if (event.key === 'Escape' || (!input && event.key === 'Backspace')) {
        event.preventDefault()
        if (!event.repeat) back()
      }
      if (input || playing || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) return
      const controls = [...screen.current.querySelectorAll(target)].filter(n => !n.closest('[inert]'))
      const current = controls.indexOf(document.activeElement)
      const delta = ['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1
      controls[(current + delta + controls.length) % controls.length]?.focus()
      event.preventDefault()
    }
    window.__gtaBack = back
    window.addEventListener('keydown', handle)
    return () => { window.removeEventListener('keydown', handle); delete window.__gtaBack }
  }, [view, reset])

  return <main ref={screen} data-screen={route} style={{ '--scale': [1,1.08,1.16,1.24][prefs.textSize], '--brightness': light(prefs.brightness) }}>
    <div className="surface" inert={modal ? '' : undefined}>
      {playing ? <Playback key={view.mediaId + ':' + route} view={view} selection={selection} send={send}>{route === 'opening' && <Follow/>}</Playback> :
        recovery ? <section className="center" role="alert"><h1>Playback interrupted</h1>
          <div className="row"><button className="primary" onClick={() => send('retryMedia')}>{route === 'startup-error' ? 'Retry startup' : 'Retry playback'}</button>
          <button onClick={() => send('back')}>{route === 'startup-error' ? 'Continue to home' : 'Start from beginning'}</button></div></section> :
        setup.includes(route) ? <Setup view={view} send={send}/> :
        route === 'settings' ? <Settings view={view} send={send} confirmReset={() => setReset(true)}/> :
        <Library route={route} send={send} players={players} setPlayers={setPlayers} watch={i => { select(i); send('open','player') }}/>}
      {save === 3 && !playing && <span className="session-only" role="status">Settings apply to this session only</span>}
    </div>
    {route === 'games' && <Follow/>}
    {modal && <dialog open aria-modal="true" aria-labelledby="confirm">
      <h2 id="confirm">{reset ? 'Reset all app settings?' : 'Settings could not be saved'}</h2>
      {reset ? <div className="row"><button onClick={() => setReset(false)}>Cancel</button>
        <button onClick={() => { setReset(false); send('resetAll') }}>Confirm reset</button></div> :
        <div className="row"><button onClick={() => send('retry')}>Retry</button><button onClick={() => send('session')}>Use for this session</button>
          <button onClick={() => send('back')}>Back</button></div>}
    </dialog>}
  </main>
}
