import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import Playback from './live/Playback.jsx'
import { Library } from './live/Library.jsx'
import { Follow } from './live/Follow.jsx'
import Launch from './live/Launch.jsx'
import { light, Settings, Setup, setupTitles } from './live/Setup.jsx'
import RecordedSetup, { PracticeTour } from './live/RecordedSetup.jsx'

const video = ['startup','opening','player']
const target = 'button:enabled, a, input'
const setupTabs = [6,0,1,2,3,4,5,7,8,9]
const focusKey = (route, stage) => route === 'recorded' ? `recorded:${stage}` : route

function moveHome(controls, active, key, delta, send) {
  const rows = ['.hub-top, .floating-follow', '.hub-rail', '.hub-home .row', '.hub-roster']
    .map(selector => controls.filter(node => node.closest(selector)))
  const row = rows.findIndex(nodes => nodes.includes(active))
  if (row < 0) return
  const buttons = rows[row]
  const column = buttons.indexOf(active)
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    buttons[(column + delta + buttons.length) % buttons.length].focus()
  } else if (row + delta === 1) {
    send('expand', 1)
  } else if (row === 1 && delta === 1) {
    send('expand', 0)
  } else {
    rows[row + delta]?.[row === 1 ? 0 : column]?.focus()
  }
}

export default function App({ runtime }) {
  const view = useSyncExternalStore(runtime.subscribe, runtime.snapshot)
  const { route, prefs, save, stage } = view
  const [selection, select] = useState(0)
  const [query, setQuery] = useState('')
  const [applied, setApplied] = useState(null)
  const [reset, setReset] = useState(false)
  const focus = useRef(new Map()), screen = useRef(null)
  const motionTrigger = useRef(null)
  const instantChoice = useRef(null)
  const heldActivation = useRef(null)
  const previousGamepad = useRef(new Map())
  const playing = video.includes(route)
  const recovery = route.endsWith('-error')
  const modal = reset || save === 2
  const modalRef = useRef(false)
  modalRef.current = modal
  const retainRecorded = route === 'recorded' || route === 'settings' && view.parent === 20
  const sendRef = useRef(null)

  function send(action, value, clip) {
    if (runtime.snapshot() !== view) return 'handled'
    if (route === 'recorded' && (action === 'recordedNext' || stage === 0 && action === 'session') &&
        !window.__gtaRecordedCanContinue?.()) return 'handled'
    if (clip != null) select(clip)
    const active = document.activeElement
    if ((action === 'open' || action === 'game') && active?.matches(target)) {
      focus.current.set(focusKey(route, stage), active.getAttribute('aria-label') || active.textContent)
    }
    const result = runtime.dispatch(action, value, view)
    const next = runtime.snapshot()
    if (next.route === 'recorded' && next.stage >= 0 &&
        (route !== next.route || stage !== next.stage) &&
        !(route === 'settings' && view.parent === 20 && action === 'back')) {
      const returning = action === 'back' || action === 'virtualInput' && value === 5
      focus.current.set(focusKey(next.route, next.stage), returning ? 'Back' : 'Continue')
    }
    // A canceled launch from Details still needs its parent openers.
    if (next.route === 'navigation' || (route === 'opening-error' && next.route === 'games')) focus.current.clear()
    if (route === 'games' && next.route === 'games' && (action === 'expand' || next.expanded !== view.expanded)) {
      screen.current.querySelector(next.expanded ? '.hub-cover' : '.play')?.focus()
    }
    if (next.motion && !view.motion) motionTrigger.current = active
    if (prefs.reduceMotion && next.route === route && next.draft !== view.draft && active?.matches('.motion-selector button')) {
      instantChoice.current = active
    }
    if (action === 'session' && next !== view && next.save === 3) {
      setApplied({ view: next, name: setupTitles[route] || 'Settings' })
    }
    return result
  }
  sendRef.current = (action, value) => send(action, value)
  useLayoutEffect(() => {
    // With reduced motion the arrow can become disabled without a motion completion.
    const choice = instantChoice.current
    instantChoice.current = null
    if (choice?.disabled && (document.activeElement === document.body || document.activeElement === choice)) {
      choice.closest('.motion-selector')?.querySelector('button:enabled')?.focus({ preventScroll: true })
    }
  }, [view.draft])
  useLayoutEffect(() => {
    const el = screen.current
    if (!el || runtime.snapshot() !== view || view.motion) return
    // Disabled choices lose focus while playing. Respect an explicit move to Back or Follow.
    const trigger = motionTrigger.current
    motionTrigger.current = null
    if (trigger && el.contains(document.activeElement)) return
    if (trigger?.matches('.motion-selector button:enabled') && el.contains(trigger)) {
      trigger.focus({ preventScroll: true })
      return
    }
    const key = focusKey(route, stage)
    const label = focus.current.get(key)
    const returned = label && [...el.querySelectorAll(target)].find(node => (node.getAttribute('aria-label') || node.textContent) === label)
    if (!modal) focus.current.delete(key)
    const first = modal ? el.querySelector('dialog button') : returned || el.querySelector('[data-start],input[type=search],.choice button:enabled,.settings-body [aria-pressed=true],.primary:enabled') || el.querySelector('.surface')?.querySelector(target)
    first?.focus({ preventScroll: true })
    if (returned && !modal) returned.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [route, stage, modal, reset, view.motion])
  function guardHeldActivation(event) {
    if (event.detail !== 0) return
    const held = heldActivation.current
    if (!held) return
    if (held.used || held.route !== runtime.snapshot().route) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    held.used = true
  }
  useLayoutEffect(() => {
    const back = () => {
      if (runtime.snapshot() !== view) return 'handled'
      if (reset) { setReset(false); return 'handled' }
      return send('back')
    }
    function handle(event) {
      if (runtime.snapshot() !== view || event.isComposing || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Enter' || event.key === ' ') {
        if (event.repeat || heldActivation.current && !heldActivation.current.released) {
          event.preventDefault()
          return
        }
        heldActivation.current = null
        heldActivation.current = { key: event.key, route, used: false }
        return
      }
      const input = event.target instanceof HTMLInputElement
      if (event.key === 'Escape' || (!input && event.key === 'Backspace')) {
        event.preventDefault()
        if (!event.repeat) back()
      }
      const arrows = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }
      if ((route === 'recorded' || route === 'practice') && event.key in arrows) {
        if (input) return
        event.preventDefault()
        if (!event.repeat && !modal && route === 'practice') sendRef.current?.('virtualInput', arrows[event.key])
        return
      }
      // Horizontal arrows still edit text or change the range value.
      if (input && !['ArrowUp','ArrowDown'].includes(event.key)) return
      if (playing || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) return
      const controls = [...screen.current.querySelectorAll(target)].filter(n => !n.closest('[inert]') && n.getClientRects().length > 0)
      const current = controls.indexOf(document.activeElement)
      const delta = ['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1
      if (route === 'games' && !modal && current >= 0) moveHome(controls, controls[current], event.key, delta, send)
      else controls[(current + delta + controls.length) % controls.length]?.focus()
      event.preventDefault()
    }
    const releaseActivation = event => {
      if (heldActivation.current?.key === event.key) heldActivation.current.released = true
    }
    const clearActivation = () => { heldActivation.current = null }
    window.__gtaBack = back
    window.addEventListener('keydown', handle)
    window.addEventListener('keyup', releaseActivation)
    window.addEventListener('blur', clearActivation)
    document.addEventListener('visibilitychange', clearActivation)
    return () => {
      window.removeEventListener('keydown', handle)
      window.removeEventListener('keyup', releaseActivation)
      window.removeEventListener('blur', clearActivation)
      document.removeEventListener('visibilitychange', clearActivation)
      delete window.__gtaBack
    }
  }, [view, reset])

  useLayoutEffect(() => {
    if (!['practice','settings','recorded'].includes(route)) return
    const previous = previousGamepad.current
    let frame
    const poll = () => {
      if (!document.hidden) {
        const pad = Array.from(navigator.getGamepads?.() || []).find(Boolean)
        const buttons = pad?.buttons || []
        const edges = new Set()
        for (let index = 0; index < 16; index++) {
          const down = !!buttons[index]?.pressed
          if (down && !previous.get(index)) edges.add(index)
          previous.set(index, down)
        }
        const mapping = route === 'practice'
          ? [[12,0],[15,1],[13,2],[14,3],[0,4],[1,5],[2,6],[3,7]]
          : route === 'settings' ? [[1,'back'],[4,-1],[5,1]] : [[1,'back']]
        for (const [index,value] of mapping) {
          if (!edges.has(index) || modalRef.current) continue
          if (route === 'practice') sendRef.current?.('virtualInput', value)
          else if (value === 'back') sendRef.current?.('back')
          else {
            const current = setupTabs.indexOf(runtime.snapshot().tab)
            const next = Math.max(0, Math.min(setupTabs.length - 1, current + value))
            if (next !== current) sendRef.current?.('tab', setupTabs[next])
          }
        }
        if (!pad) previous.clear()
      } else previous.clear()
      frame = requestAnimationFrame(poll)
    }
    frame = requestAnimationFrame(poll)
    return () => cancelAnimationFrame(frame)
  }, [route])

  return <main ref={screen} onClickCapture={guardHeldActivation} data-screen={route} data-stage={route === 'recorded' ? stage : undefined}
    data-session={save === 3} data-reduced={prefs.reduceMotion} data-contrast={prefs.contrast}
    data-bold-focus={prefs.focusBold} style={{ '--scale': [1,1.08,1.16,1.24][prefs.textSize], '--brightness': route === 'recorded' ? 1 : route === 'brightness' ? 1 : light(prefs.brightness) }}>
    <div className="surface" inert={modal ? '' : undefined}>
      {retainRecorded && <div className="recorded-slot" hidden={route !== 'recorded'}>
        <RecordedSetup view={view} send={send} active={route === 'recorded'}/>
      </div>}
      {playing ? <Playback key={view.mediaId + ':' + route} view={view} selection={selection} send={send}/> :
        route === 'connecting' ? <Launch view={view} send={send}/> :
        recovery ? <section className="center" role="alert"><h1>Playback interrupted</h1>
          {route === 'opening-error' && <p id="restart-help">“Start from beginning” returns you to Home. Select Play Game to start the opening from the beginning.</p>}
          <div className="row"><button className="primary" onClick={() => send('retryMedia')}>{route === 'startup-error' ? 'Retry startup' : 'Retry playback'}</button>
          <button aria-describedby={route === 'opening-error' ? 'restart-help' : undefined} onClick={() => send('back')}>{route === 'startup-error' ? 'Continue to home' : 'Start from beginning'}</button></div></section> :
        route === 'recorded' ? null : route === 'practice' ? <PracticeTour view={view} send={send}/> :
        setupTitles[route] ? <Setup view={view} send={send}/> :
        route === 'settings' ? <Settings view={view} send={send} confirmReset={({ currentTarget }) => {
          focus.current.set(route, currentTarget.getAttribute('aria-label') || currentTarget.textContent)
          setReset(true)
        }}/> :
        <Library route={route} view={view} send={send} players={view.players} games={runtime.games} search={runtime.search}
          query={query} setQuery={setQuery}
          profile={(action,value) => runtime.profile(action,value,view)} watch={i => send('open','player',i)}/>}
      {save === 3 && !playing && route !== 'connecting' && <span className="session-only" role="status">{applied?.view === view ? `Applied ${applied.name} for this session only` : 'Settings apply to this session only'}</span>}
    </div>
    <Follow inactive={modal}/>
    {modal && <dialog open aria-modal="true" aria-labelledby="confirm">
      <h2 id="confirm">{reset ? 'Reset all app settings?' : 'Settings could not be saved'}</h2>
      {reset ? <div className="row"><button onClick={() => setReset(false)}>Cancel</button>
        <button onClick={() => { setReset(false); send('resetAll') }}>Confirm reset</button></div> :
        <div className="row"><button onClick={() => send('retry')}>Retry</button><button onClick={() => send('session')}>Use for this session</button>
          <button onClick={() => send('back')}>Back</button></div>}
    </dialog>}
  </main>
}
