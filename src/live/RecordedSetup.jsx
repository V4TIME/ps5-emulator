import { useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  const settlementRef = useRef(null)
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
    settlementRef.current = null
    let seekIssued = false, checkingFrame = false, matched = false, frameRequest = 0, seekStartedAt = 0
    let suspended = false, holding = false, started = false
    let decodedTime = NaN, resumeRequested = false, resumeTarget = NaN, resumeHolding = false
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
      if (!signal.aborted && generationRef.current === generationId) {
        settlementRef.current = null
        holding = false
        matched = false
        decodedTime = NaN
        checkingFrame = false
        resumeRequested = false
        frameRequest++
        setScene({ phase: 'error', ready: false, settled: false, suspended: false })
      }
    }
    function play() {
      if (!validMedia() || suspended || !activeRef.current || !matched || holding || player.ended) return
      const id = ++playId
      lastProgress = performance.now()
      player.play().then(() => {
        if (id === playId && current() && !suspended) {
          started = true
          setScene(value => ({ ...value, phase: 'playing', ready: true, suspended: false }))
          requestDecodedFrame('track')
        }
      }).catch(error => {
        if (id !== playId || signal.aborted || error.name === 'AbortError') return
        if (error.name === 'NotAllowedError') {
          suspend()
        } else fail()
      })
    }
    function requestDecodedFrame(mode) {
      if (checkingFrame || !current() || !validMedia() || suspended && !resumeRequested) return
      if (typeof player.requestVideoFrameCallback !== 'function') {
        setScene({ phase: 'unavailable', ready: false, settled: false, suspended })
        return
      }
      checkingFrame = true
      const request = ++frameRequest
      player.requestVideoFrameCallback((_, frame) => {
        if (request !== frameRequest) return
        checkingFrame = false
        if (!current()) return
        const mediaTime = frame?.mediaTime
        if (!validMedia() || !Number.isFinite(mediaTime)) {
          if (mode === 'track' && matched && started && !holding && !suspended) requestDecodedFrame('track')
          return
        }
        if (mode === 'initial') {
          if (Math.abs(mediaTime - target) > .04 || Math.abs(player.currentTime - target) > .04) {
            requestDecodedFrame('initial')
            return
          }
          decodedTime = mediaTime
          matched = true
          setScene({ phase: 'loading', ready: true, settled: false, suspended: false })
          play()
          return
        }
        if (mode === 'resume') {
          if (!resumeRequested || Math.abs(mediaTime - resumeTarget) > .04 ||
              Math.abs(player.currentTime - resumeTarget) > .04) {
            if (resumeRequested) requestDecodedFrame('resume')
            return
          }
          decodedTime = mediaTime
          matched = true
          resumeRequested = false
          suspended = false
          if (resumeHolding && Math.abs(mediaTime - endpoint) <= .04 &&
              Math.abs(player.currentTime - endpoint) <= .04) {
            hold(mediaTime)
          } else {
            setScene({ phase: 'loading', ready: true, settled: false, suspended: false })
            play()
          }
          return
        }
        decodedTime = mediaTime
        if (Math.abs(mediaTime - endpoint) <= .04 && Math.abs(player.currentTime - endpoint) <= .04) {
          hold(mediaTime)
          return
        }
        if (matched && started && !holding && !suspended) requestDecodedFrame('track')
      })
    }
    function decodeAtTarget() {
      if (!validMedia() || Math.abs(player.currentTime - target) > .04 || matched || suspended) return
      requestDecodedFrame('initial')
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
      if (resumeRequested) requestDecodedFrame('resume')
      else decodeAtTarget()
    }
    function hold(mediaTime = decodedTime) {
      if (!validMedia() || !matched || !Number.isFinite(mediaTime) ||
          Math.abs(mediaTime - endpoint) > .04 || Math.abs(player.currentTime - endpoint) > .04) return false
      holding = true
      resumeHolding = false
      player.pause()
      settlementRef.current = { player, stage, generationId, sourceUrl, target, endpoint, mediaTime, currentTime: player.currentTime }
      setScene({ phase: 'settled', ready: true, settled: true, suspended: false })
      return true
    }
    function invalidateHeldFrame() {
      if (!holding && !settlementRef.current) return
      settlementRef.current = null
      holding = false
      matched = false
      decodedTime = NaN
      checkingFrame = false
      frameRequest++
      setScene({ phase: 'error', ready: false, settled: false, suspended: false })
    }
    function ended() {
      if (!current() || !player.ended || player.seeking || player.error || player.readyState < 2 ||
          Math.abs(player.duration - RECORDING_DURATION) > .02 || player.videoWidth !== 1280 || player.videoHeight !== 720) return
      if (stage !== 2 || player.currentTime < endpoint - .04) return fail()
      if (!hold(decodedTime)) fail()
    }
    function suspend() {
      if (!owns()) return
      if (suspended) return
      resumeHolding = holding || !!settlementRef.current
      settlementRef.current = null
      suspended = true
      resumeRequested = false
      matched = false
      decodedTime = NaN
      checkingFrame = false
      frameRequest++
      holding = false
      playId++
      player.pause()
      setScene({ phase: 'paused', ready: true, settled: false, suspended: true })
    }
    function resume() {
      if (!owns() || !activeRef.current || !suspended || resumeRequested) return
      if (!validFacts() || typeof player.requestVideoFrameCallback !== 'function') {
        setScene({ phase: 'unavailable', ready: false, settled: false, suspended: true })
        return
      }
      const currentTime = Math.min(endpoint, Math.max(target, player.currentTime))
      resumeTarget = Math.max(target, currentTime - .02)
      resumeRequested = true
      checkingFrame = false
      frameRequest++
      try { player.currentTime = resumeTarget } catch { fail(); return }
      setScene({ phase: 'paused', ready: true, settled: false, suspended: true })
      if (!player.seeking) requestDecodedFrame('resume')
    }
    suspendRef.current = suspend
    resumeRef.current = resume
    window.__gtaPause = suspend
    window.__gtaResume = () => { /* Host return is acknowledged only by the Resume control. */ }
    document.addEventListener('visibilitychange', () => { if (document.hidden) suspend() }, { signal })
    window.addEventListener('pagehide', suspend, { signal })
    player.addEventListener('loadedmetadata', metadata, { signal })
    player.addEventListener('loadeddata', metadata, { signal })
    player.addEventListener('seeked', () => {
      if (resumeRequested) requestDecodedFrame('resume')
      else decodeAtTarget()
    }, { signal })
    player.addEventListener('seeking', () => { if (!resumeRequested) invalidateHeldFrame() }, { signal })
    player.addEventListener('loadstart', invalidateHeldFrame, { signal })
    player.addEventListener('emptied', invalidateHeldFrame, { signal })
    player.addEventListener('timeupdate', () => {
      if (!current() || suspended || !started) return
      if (player.currentTime > lastTime) { lastTime = player.currentTime; lastProgress = performance.now() }
      if (stage < 2 && player.currentTime >= endpoint - .04 && !holding) hold()
    }, { signal })
    player.addEventListener('playing', () => {
      if (!current() || suspended || !matched || !validMedia()) { player.pause(); return }
      started = true
      setScene(value => ({ ...value, phase: 'playing', ready: true, suspended: false }))
    }, { signal })
    player.addEventListener('pause', () => {
      if (!current() || holding || suspended || player.ended) return
      suspend()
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
        if (seekIssued && performance.now() - seekStartedAt > 12000) fail()
        return
      }
      if (player.error) return fail()
      if (player.ended) return ended()
      if (player.currentTime > lastTime) { lastTime = player.currentTime; lastProgress = performance.now() }
      if (stage < 2 && player.currentTime >= endpoint - .04 && !holding) hold()
      if (started && !player.paused && performance.now() - lastProgress > 3000) fail()
      if (stage === 2 && Math.abs(player.duration - RECORDING_DURATION) > .02) fail()
    }, 40)
    signal.addEventListener('abort', () => clearInterval(watch), { once: true })
    return () => {
      controller.abort()
      settlementRef.current = null
      frameRequest++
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

  useLayoutEffect(() => {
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

  function canContinue() {
    const held = settlementRef.current
    const player = video.current
    const main = document.querySelector('main')
    return !!held && held.player === player && held.stage === stage &&
      held.generationId === generationRef.current && stageRef.current === stage && activeRef.current &&
      player?.isConnected && main?.dataset.screen === 'recorded' && Number(main.dataset.stage) === stage &&
      !player.seeking && !player.error && player.paused && player.readyState >= 2 &&
      player.currentSrc === held.sourceUrl && player.src === held.sourceUrl &&
      Number.isFinite(player.duration) && Math.abs(player.duration - RECORDING_DURATION) <= .02 &&
      player.videoWidth === 1280 && player.videoHeight === 720 &&
      Math.abs(player.currentTime - held.currentTime) <= .04 &&
      Math.abs(player.currentTime - held.endpoint) <= .04 &&
      Math.abs(held.mediaTime - held.endpoint) <= .04
  }
  function continueStage(action) {
    if (!settlementRef.current) return
    if (!canContinue()) {
      settlementRef.current = null
      setScene({ phase: 'error', ready: false, settled: false, suspended: false })
      return
    }
    send(action)
  }
  useLayoutEffect(() => {
    const guard = () => canContinue()
    window.__gtaRecordedCanContinue = guard
    return () => { if (window.__gtaRecordedCanContinue === guard) delete window.__gtaRecordedCanContinue }
  }, [stage, generation])
  if (stage < 0) return null
  const brightness = light(stage === 0 ? view.draft : view.prefs.brightness)
  const busy = view.save === 1 || view.save === 2
  const resume = scene.suspended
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
    {scene.phase === 'unavailable' && <p className="recorded-recovery" role="status">
      Decoded frame verification is unavailable. Continue is disabled.
    </p>}
    {resume && <div className="recorded-recovery"><p>Playback is paused.</p>
      <button className="primary" onClick={() => resumeRef.current?.()}>Resume</button></div>}
    {stage === 0 ? <div className="recorded-controls brightness-controls">
      <button onClick={() => send('back')}>Back</button>
      <label>App brightness <output>{view.draft}</output>
        <input type="range" aria-label="App brightness" min="0" max="30" value={view.draft}
          onChange={event => send('draft', event.target.valueAsNumber)} disabled={!scene.ready || busy} />
      </label>
      <button className="restore-default" onClick={() => send('draft', 17)} disabled={!scene.ready || busy}>Restore default</button>
      <button className="primary" onClick={() => continueStage(view.save === 3 ? 'session' : 'recordedNext')}
        disabled={!scene.settled || scene.suspended || busy}>{view.save === 3 ? 'Use for this session' : 'Continue'}</button>
    </div> : stage === 1 ? <div className="recorded-controls">
      <button onClick={() => send('back')}>Back</button>
      <button className="primary" onClick={() => continueStage('recordedNext')} disabled={!scene.settled || scene.suspended || busy}>Continue</button>
    </div> : <div className="recorded-controls">
      <button onClick={() => send('back')}>Back</button>
      <button onClick={() => send('open', 'settings')}>Settings</button>
      <button className="primary" onClick={() => continueStage('recordedNext')} disabled={!scene.settled || scene.suspended}>Continue</button>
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
