import { useEffect, useRef, useState } from 'react'
import { light } from './Setup.jsx'
import TouchPad from './TouchPad.jsx'
import { RECORDED_STAGES, RECORDING, RECORDING_DURATION } from '../system/recording.js'
import './recorded.css'

const pads = ['On foot', 'Aiming', 'Melee', 'Land / Water', 'Aircraft']

export default function RecordedSetup({ view, send, active }) {
  const video = useRef(null)
  const stageRef = useRef(view.stage)
  const activeRef = useRef(active)
  const generationRef = useRef(0)
  const attemptRef = useRef(-1)
  const suspendRef = useRef(null)
  const resumeRef = useRef(null)
  const [attempt, setAttempt] = useState(0)
  const [generation, setGeneration] = useState(0)
  const [scene, setScene] = useState({ phase: 'loading', ready: false, settled: false, suspended: false })
  const stage = view.stage >= 0 ? view.stage : stageRef.current
  stageRef.current = stage
  activeRef.current = active

  useEffect(() => {
    const player = video.current
    if (!player || stage < 0) return
    const controller = new AbortController()
    const { signal } = controller
    const generationId = ++generationRef.current
    setGeneration(generationId)
    let seekIssued = false, checkingFrame = false, matched = false, frameRequestedAt = 0, seekStartedAt = 0
    let suspended = !activeRef.current, holding = false, started = false
    let lastTime = 0, lastProgress = performance.now(), playId = 0
    const { start: target, hold: endpoint } = RECORDED_STAGES[stage]
    const sourceUrl = new URL(`${import.meta.env.BASE_URL}${RECORDING}`, document.baseURI).href
    const owns = () => !signal.aborted && generationRef.current === generationId &&
      stageRef.current === stage && video.current === player && player.isConnected
    const sourceMatches = () => player.currentSrc === sourceUrl && player.src === sourceUrl
    const routeMatches = () => document.querySelector('main')?.dataset.screen === 'recorded' &&
      Number(document.querySelector('main')?.dataset.stage) === stage
    const current = () => owns() && sourceMatches() && routeMatches()
    const validFacts = () => current() && !player.error && Number.isFinite(player.duration) &&
      Math.abs(player.duration - RECORDING_DURATION) <= .02 && player.videoWidth === 1280 && player.videoHeight === 720
    const validMedia = () => validFacts() && !player.seeking && player.readyState >= 2
    const fail = () => {
      if (!signal.aborted && generationRef.current === generationId) setScene({ phase: 'error', ready: false, settled: false, suspended: false })
    }
    function play() {
      if (!validMedia() || suspended || !activeRef.current || holding || player.ended) return
      const id = ++playId
      lastProgress = performance.now()
      player.play().then(() => {
        if (id === playId && current() && !suspended) {
          started = true
          setScene(value => ({ ...value, phase: 'playing', ready: true, suspended: false }))
        }
      }).catch(error => {
        if (id !== playId || signal.aborted || error.name === 'AbortError') return
        if (error.name === 'NotAllowedError') {
          suspended = true
          setScene(value => ({ ...value, phase: 'paused', ready: true, suspended: true }))
        } else fail()
      })
    }
    function decodeAtTarget() {
      if (!validMedia() || Math.abs(player.currentTime - target) > .04) return
      if (checkingFrame || matched) return
      if (typeof player.requestVideoFrameCallback === 'function') {
        checkingFrame = true
        frameRequestedAt = performance.now()
        player.requestVideoFrameCallback((_, frame) => {
          checkingFrame = false
          if (!validMedia() || Math.abs(player.currentTime - target) > .04) return
          if (Number.isFinite(frame.mediaTime) && Math.abs(frame.mediaTime - target) > .04) return
          matched = true
          setScene({ phase: 'loading', ready: true, settled: false, suspended: false })
          play()
        })
      } else {
        matched = true
        setScene({ phase: 'loading', ready: true, settled: false, suspended: false })
        play()
      }
    }
    function metadata() {
      if (!owns() || !routeMatches()) return
      if (!sourceMatches()) return fail()
      if (player.error || Number.isFinite(player.duration) &&
          (Math.abs(player.duration - RECORDING_DURATION) > .02 || player.videoWidth !== 1280 || player.videoHeight !== 720)) return fail()
      if (!seekIssued) {
        seekIssued = true
        seekStartedAt = performance.now()
        try { player.currentTime = target } catch { fail(); return }
      }
      if (!validMedia()) return
      decodeAtTarget()
    }
    function settled() {
      if (!validMedia() || player.currentTime < target - .04 || player.currentTime > endpoint + .04) return false
      return true
    }
    function hold() {
      if (!settled()) return fail()
      holding = true
      player.pause()
      setScene({ phase: 'settled', ready: true, settled: true, suspended: false })
    }
    function ended() {
      if (!current() || !player.ended || player.seeking || player.error || player.readyState < 2 ||
          Math.abs(player.duration - RECORDING_DURATION) > .02 || player.videoWidth !== 1280 || player.videoHeight !== 720) return
      if (stage !== 2 || player.currentTime < endpoint - .04) return fail()
      holding = true
      setScene({ phase: 'settled', ready: true, settled: true, suspended: false })
    }
    function suspend() {
      if (!owns()) return
      suspended = true
      playId++
      player.pause()
      setScene(value => ({ ...value, phase: value.ready ? 'paused' : value.phase, suspended: true }))
    }
    function resume() {
      if (!owns() || !activeRef.current) return
      suspended = false
      if (holding) {
        setScene(value => ({ ...value, phase: 'settled', suspended: false }))
        return
      }
      matched = true
      play()
    }
    suspendRef.current = suspend
    resumeRef.current = resume
    window.__gtaPause = suspend
    window.__gtaResume = () => { /* Host return is acknowledged only by the Resume control. */ }
    document.addEventListener('visibilitychange', () => { if (document.hidden) suspend() }, { signal })
    player.addEventListener('loadedmetadata', metadata, { signal })
    player.addEventListener('loadeddata', metadata, { signal })
    player.addEventListener('seeked', decodeAtTarget, { signal })
    player.addEventListener('timeupdate', () => {
      if (!current() || suspended || !started) return
      if (player.currentTime > lastTime) { lastTime = player.currentTime; lastProgress = performance.now() }
      if (stage < 2 && player.currentTime >= endpoint) hold()
    }, { signal })
    player.addEventListener('playing', () => {
      if (!current() || suspended || !validMedia()) { player.pause(); return }
      started = true
      setScene(value => ({ ...value, phase: 'playing', ready: true, suspended: false }))
    }, { signal })
    player.addEventListener('pause', () => {
      if (!current() || holding || suspended || player.ended) return
      suspended = true
      setScene(value => ({ ...value, phase: value.ready ? 'paused' : value.phase, suspended: true }))
    }, { signal })
    player.addEventListener('ended', ended, { signal })
    player.addEventListener('error', () => { if (owns() && activeRef.current && player.error) fail() }, { signal })
    player.defaultPlaybackRate = player.playbackRate = 1
    player.playsInline = true
    player.volume = view.prefs.volume / 100
    player.muted = !!view.prefs.mute
    setScene({ phase: 'loading', ready: false, settled: false, suspended: false })
    if (attemptRef.current !== attempt) {
      if (attemptRef.current >= 0) {
        player.pause()
        player.removeAttribute('src')
        player.load()
      }
      attemptRef.current = attempt
    }
    if (player.src !== sourceUrl) {
      player.src = sourceUrl
      player.load()
    } else if (player.readyState >= 1) metadata()
    const watch = setInterval(() => {
      if (!owns() || suspended || !activeRef.current) return
      if (!routeMatches() || !sourceMatches()) return fail()
      if (!matched) {
        if (player.error) return fail()
        if (player.readyState >= 1) metadata()
        if (checkingFrame && performance.now() - frameRequestedAt > 200 && validMedia() &&
            Math.abs(player.currentTime - target) <= .04) {
          checkingFrame = false
          matched = true
          setScene({ phase: 'loading', ready: true, settled: false, suspended: false })
          play()
        } else if (seekIssued && performance.now() - seekStartedAt > 12000) fail()
        return
      }
      if (player.error) return fail()
      if (player.ended) return ended()
      if (player.currentTime > lastTime) { lastTime = player.currentTime; lastProgress = performance.now() }
      if (stage < 2 && player.currentTime >= endpoint - .01 && !holding) return hold()
      if (started && !player.paused && performance.now() - lastProgress > 3000) fail()
      if (stage === 2 && Math.abs(player.duration - RECORDING_DURATION) > .02) fail()
    }, 40)
    signal.addEventListener('abort', () => clearInterval(watch), { once: true })
    return () => {
      controller.abort()
      generationRef.current++
      playId++
      player.pause()
      if (attemptRef.current >= 0 && stageRef.current < 0) {
        player.removeAttribute('src')
        player.load()
      }
      if (suspendRef.current === suspend) suspendRef.current = null
      if (resumeRef.current === resume) resumeRef.current = null
      if (window.__gtaPause === suspend) { delete window.__gtaPause; delete window.__gtaResume }
    }
  }, [stage, attempt])

  useEffect(() => {
    if (!active) suspendRef.current?.()
  }, [active])

  useEffect(() => () => {
    const player = video.current
    if (player) {
      player.pause()
      player.removeAttribute('src')
      player.load()
    }
  }, [])

  useEffect(() => {
    const player = video.current
    if (player) {
      player.volume = view.prefs.volume / 100
      player.muted = !!view.prefs.mute
      player.defaultPlaybackRate = player.playbackRate = 1
    }
  }, [view.prefs.volume, view.prefs.mute])

  if (stage < 0) return null
  const brightness = light(stage === 0 ? view.draft : view.prefs.brightness)
  const busy = view.save === 1 || view.save === 2
  const resume = scene.suspended && scene.ready
  return <section className="recorded-scene" data-settled={scene.settled} data-phase={scene.phase}
    data-generation={generation} aria-label={RECORDED_STAGES[stage].label}>
    <video ref={video} data-recorded data-generation={generation} playsInline preload="auto"
      disablePictureInPicture controls={false} aria-label="Recorded setup preview"
      style={{ filter: `brightness(${brightness})` }} />
    <header className="recorded-heading"><div><h1>{RECORDED_STAGES[stage].label}</h1>
      <p>{stage === 0 ? 'Set the picture brightness for this app.' : stage === 1 ? 'Review the supplied setup recording.' : 'Practice the controller controls.'}</p></div></header>
    {scene.phase === 'error' && <div className="recorded-recovery" role="alert"><p>Recording could not be verified.</p>
      <button onClick={() => setAttempt(value => value + 1)}>Retry this scene</button>
      <button onClick={() => send('back')}>Back</button></div>}
    {resume && <div className="recorded-recovery"><p>Playback is paused.</p>
      <button className="primary" onClick={() => resumeRef.current?.()}>Resume</button></div>}
    {stage === 0 ? <div className="recorded-controls brightness-controls">
      <button onClick={() => send('back')}>Back</button>
      <label>App brightness <output>{view.draft}</output>
        <input type="range" aria-label="App brightness" min="0" max="30" value={view.draft}
          onChange={event => send('draft', event.target.valueAsNumber)} disabled={!scene.ready || busy} />
      </label>
      <button className="restore-default" onClick={() => send('draft', 17)} disabled={!scene.ready || busy}>Restore default</button>
      <button className="primary" onClick={() => send(view.save === 3 ? 'session' : 'recordedNext')}
        disabled={!scene.settled || scene.suspended || busy}>{view.save === 3 ? 'Use for this session' : 'Continue'}</button>
    </div> : stage === 1 ? <div className="recorded-controls">
      <button onClick={() => send('back')}>Back</button>
      <button className="primary" onClick={() => send('recordedNext')} disabled={!scene.settled || scene.suspended || busy}>Continue</button>
    </div> : <div className="recorded-controls">
      <button onClick={() => send('back')}>Back</button>
      <button onClick={() => send('open', 'settings')}>Settings</button>
      <button className="primary" onClick={() => send('recordedNext')} disabled={!scene.settled || scene.suspended}>Continue</button>
    </div>}
  </section>

}

export function PracticeTour({ view, send }) {
  const { padContext, padAction, padPaused, prefs } = view
  return <section className="practice-tour" aria-label="Controller practice">
    <header><div><h1>Controller practice</h1><p>Practice the controls. This is not live gameplay.</p></div>
      <button onClick={() => send('back')}>Back</button></header>
    <div className="practice-feedback" aria-live="polite">
      <span>{padAction < 0 ? 'Choose a control to see its response.' : ['Up','Right','Down','Left','Confirm','Back','Scheme','Pause / Resume'][padAction]}</span>
      <strong>{pads[padContext]}</strong>
      <div className="practice-map" aria-label="Five controller practice areas">
        {pads.map((pad, i) => <i key={pad} aria-label={pad} className={i === padContext ? 'selected' : ''}>{i + 1}</i>)}
      </div>
      {padPaused && <small>Preview paused</small>}
    </div>
    <footer><button className="primary" onClick={() => send('continue')}>Continue to Home</button></footer>
    <TouchPad context={padContext} action={padAction} paused={padPaused} scheme={prefs.scheme} send={send}/>
  </section>
}
