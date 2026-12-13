import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import SetupMotion from './SetupMotion.jsx'
import { Follow } from './Follow.jsx'
import './settings.css'

const navigation = ['Minimap (Dynamic)', 'Minimap & Compass (Dynamic)', 'Minimap Always On']
const textSizes = ['Small', 'Medium', 'Large', 'X Large']
const captions = ['Off', 'Small', 'Medium', 'Large']
export const setupTitles = { navigation: 'Navigation experience', text: 'Interface text', subtitles: 'Subtitles', brightness: 'Brightness', finish: 'Ready to go' }
const pages = Object.keys(setupTitles)
const tips = {
  subtitles: 'Preview dialogue captions. Text recorded in a video cannot be changed.',
  brightness: 'Adjust the picture in the app. Your phone’s brightness stays the same.',
  finish: 'Review your choices or fine-tune them in Settings.',
}

function Choice({ options, value, change, label = 'choice' }) {
  return <div className="choice">
    <button aria-label={`Previous ${label}`} disabled={!value} onClick={() => change(value - 1)}>‹</button>
    <strong aria-live="polite">{options[value]}</strong>
    <button aria-label={`Next ${label}`} disabled={value >= options.length - 1} onClick={() => change(value + 1)}>›</button>
  </div>
}

function Brightness({ value, change }) {
  const range = useRef(null)
  return <div className="brightness"><button onClick={() => range.current.focus()}>Adjust brightness</button>
    <input type="range" aria-label="App brightness" min="0" max="30" value={value} ref={range} onChange={e => change(e.target.valueAsNumber)} />
    <output>{value}</output></div>
}

function Sample({ nav, text, subs, brightness, shade }) {
  return <div className="sample" style={{ '--light': brightness == null ? 1 : light(brightness) }}>
    {nav != null && <><div className={`map ${nav < 2 ? 'dynamic' : ''}`} aria-label="Minimap preview">
      <svg viewBox="0 0 200 120" aria-hidden="true"><path d="M-5 55L74 42L90 3L150 -5M70 125L85 65L82 22M-5 88L102 66L160 72L210 40M15 -5L39 50L50 120M124 0L130 75L178 125M150 120L142 85L210 78" stroke="#e5eaf0" strokeWidth="4" fill="none"/>
        <path d="M150 -5L90 3L74 42L85 65L102 66" stroke="#ef7cff" strokeWidth="6" fill="none"/>
        <path d="M100 52L112 80L100 73L88 80Z" stroke="#182a41" strokeWidth="2" fill="white"/></svg></div>
      {nav === 1 && <div className="compass">NW　 ·　 <b>N</b>　 ·　 NE</div>}</>}
    {text != null && <strong className="sample-text" style={{fontSize: `max(${14 + text*2}px,${[3,3.8,4.5,5.3][text]}vh)`}}>Grand Theft Auto VI</strong>}
    {(subs > 0 || text != null) && <span className="caption" data-shade={shade}
      style={{fontSize: `max(${12 + subs*2}px,${[0,3.1,3.8,4.5][subs]}vh)`}}>
      {subs ? 'Welcome to Vice City.' : 'Subtitles off'}</span>}
  </div>
}

export const light = level => 0.65 + level * 0.35 / 17

export function Setup({ view, send }) {
  const { route, draft, prefs, save } = view
  const lastTouch = useRef(-Infinity)
  const i = pages.indexOf(route)
  function advance(event) {
    // Keep the guard here: the motion player unmounts between Text and Subtitles.
    if (event.nativeEvent.pointerType === 'touch' || event.nativeEvent.sourceCapabilities?.firesTouchEvents) {
      const elapsed = event.timeStamp - lastTouch.current
      lastTouch.current = event.timeStamp
      if (elapsed < 300) return
    }
    send(save === 3 && i < 4 ? 'session' : 'continue')
  }
  if (route === 'navigation' || route === 'text') return <SetupMotion view={view} send={send} advance={advance}/>
  return <section className="setup setup-review">
    <div className="steps" aria-label={`Step ${i + 1} of 5`}>{pages.map((page, n) => <i className={i >= n ? 'done' : ''} key={page}/>)}</div>
    <div className="setup-body" key={route}><div className="question">
      <h1>{setupTitles[route]}</h1><p>{tips[route]}</p>
      {i === 2 && <Choice options={captions} value={draft} change={n => send(n > draft ? 'next' : 'prev')} />}
      {i === 3 && <><Brightness value={draft} change={n => send('draft', n)} />
        <button className="subtle" onClick={() => send('draft', 17)}>Restore default</button></>}
      {i === 4 && <><p>{navigation[prefs.navigation]}<br/>Text: {textSizes[prefs.textSize]} · Subtitles: {captions[prefs.subtitleSize]}<br/>Brightness: {prefs.brightness}</p>
        <button onClick={() => send('open','settings')}>Settings</button></>}
    </div>
    <Sample nav={i === 4 ? prefs.navigation : null} shade={prefs.captionShade}
      subs={i === 2 ? draft : null} brightness={i === 3 ? draft : null} /></div>
    <footer><button onClick={() => send('back')}>Back</button>
      <button className="primary" onClick={advance}>
        {i === 4 ? 'Finish' : save === 3 ? 'Use for this session' : 'Continue'}</button></footer>
  </section>
}

const tabs = [
  [6, 'Credits'], [0, 'Control scheme'], [1, 'Controller'], [2, 'Gameplay'], [3, 'Display'],
  [4, 'UI'], [5, 'Camera'], [7, 'Audio'], [8, 'Accessibility'], [9, 'Navigation'],
]
const contexts = ['On foot', 'Aiming', 'Melee', 'Land / Water', 'Aircraft']
const bindings = [['Run','Jump','Look','Interact'], ['Zoom','Focus','Look','Cancel'], ['Dodge','Block','Move','Cancel'],
  ['Accelerate','Brake','Steer','Exit vehicle'], ['Climb','Descend','Bank','Landing gear']]

function Practice({ view, send }) {
  const [pad, setPad] = useState(null)
  const [frozen, setFrozen] = useState(null)
  const indicator = useRef(null)
  const { tab, context, paused, prefs, input } = view
  const keys = prefs.scheme ? ['○','×','△','□'] : ['×','○','□','△']
  useLayoutEffect(() => {
    // Capture the rendered position even if a move is still transitioning.
    const node = indicator.current
    setFrozen(paused ? { text: node.textContent, transform: getComputedStyle(node).transform } : null)
  }, [paused])
  useEffect(() => {
    if (tab !== 1) return
    const update = () => {
      const device = Array.from(navigator.getGamepads?.() || []).find(Boolean)
      setPad(device ? `${device.id} · ${device.buttons.filter(b => b.pressed).length} pressed` : 'No controller connected')
    }
    update()
    const timer = setInterval(update, 250)
    return () => clearInterval(timer)
  }, [tab])
  const actions = tab === 5 ? ['Up', 'Down', 'Left', 'Right'] : bindings[context]
  const selected = prefs.scheme && tab !== 5 ? input ^ 1 : input
  const direction = tab === 5 && prefs.invert && selected < 2 ? selected ^ 1 : selected
  return <div className="practice">
    {tab === 1 && <p>{pad}</p>}
    {tab === 0 && <Choice options={['Standard','Alternate']} label="scheme" value={prefs.scheme} change={v => send('scheme',v)} />}
    {tab === 5 ? <button aria-pressed={!!prefs.invert} onClick={() => send('invert',1-prefs.invert)}>Invert vertical: {prefs.invert ? 'On' : 'Off'}</button>
      : <div className="row">{contexts.map((c,i) => <button key={c} aria-pressed={context === i} onClick={() => send('context',i)}>{c}</button>)}</div>}
    <div className="practice-field" style={{animationPlayState: paused ? 'paused' : 'running'}}>
      <span ref={indicator} style={frozen ? { transform: frozen.transform, transition: 'none' } :
        { transform: `translate(${[0,0,-60,60][direction] || 0}%,${[-45,45,0,0][direction] || 0}%)` }}>{frozen?.text || actions[direction] || 'Preview'}</span>
    </div>
    <div className="row">{actions.map((a,i) => <button key={a} disabled={paused} aria-pressed={selected === i}
      onClick={() => send('input',prefs.scheme && tab !== 5 ? i ^ 1 : i)}>{tab === 5 ? '' : keys[i]} {a}</button>)}
      <button onClick={() => send('pause')}>{paused ? 'Resume preview' : 'Pause preview'}</button></div>
  </div>
}

function Toggle({ label, value, change, children }) {
  return <button className="pref-switch" aria-label={label} aria-pressed={!!value} onClick={() => change(1 - value)}>
    <span>{label}<small>{children}</small></span><span aria-hidden="true">{value ? 'On' : 'Off'}</span>
  </button>
}

function Category({ view, send }) {
  const { tab, prefs } = view
  const edit = field => value => send(field, value)
  switch (tab) {
    case 6: return <div className="console-credits">
      <div className="creator"><strong>@anandhan.apk</strong><Follow inline/></div>
      <p><strong>GTA VI</strong> and its artwork © Rockstar Games.</p>
      <p>Unofficial offline simulation. No gameplay. Not affiliated with or endorsed by Rockstar Games.</p>
    </div>
    case 3: return <>
      <Brightness value={prefs.brightness} change={edit('brightness')} />
      <p className="pref-hint">{tips.brightness}</p><Sample />
    </>
    case 4: return <>
      <div className="pref-step"><span>Interface text</span><Choice options={textSizes} value={prefs.textSize} label="text size" change={edit('text')}/></div>
      <div className="pref-step"><span>Subtitles</span><Choice options={captions} value={prefs.subtitleSize} label="captions" change={edit('subs')}/></div>
      <div className="pref-step"><span>Caption shade</span><Choice options={['Clear','Dim','Solid']} value={prefs.captionShade} label="caption shade" change={edit('captionShade')}/></div>
      <Sample text={prefs.textSize} subs={prefs.subtitleSize} shade={prefs.captionShade}/>
      <Toggle label="12-hour clock" value={prefs.clock12} change={edit('clock12')}>Home screen · {prefs.clock12 ? '8:30 PM' : '20:30'}</Toggle>
    </>
    case 7: return <>
      <label className="pref-volume">Volume <span>{prefs.volume}%</span>
        <input type="range" aria-label="Volume" min="0" max="100" value={prefs.volume}
          onChange={e => send('volume', e.target.valueAsNumber)} />
      </label>
      <Toggle label="Mute" value={prefs.mute} change={edit('mute')}>Silence videos and keep your volume setting.</Toggle>
      <p className="pref-hint">These controls only affect audio in this app.</p>
    </>
    case 8: return <>
      <Toggle label="Reduce motion" value={prefs.reduceMotion} change={edit('reduceMotion')}>Skip setup transitions and limit menu animation.</Toggle>
      <Toggle label="High contrast" value={prefs.contrast} change={edit('contrast')}>Make text and controls stand out.</Toggle>
      <Toggle label="Bold focus" value={prefs.focusBold} change={edit('focusBold')}>Thicken the outline on the focused control.</Toggle>
      <p className="pref-hint">Find text size, subtitles and caption shade in UI.</p>
    </>
    case 9: return <>
      <div className="nav-modes">{navigation.map((name, i) => <button key={name} aria-label={name} aria-pressed={i === prefs.navigation}
        onClick={() => send('nav', i)}>{name}</button>)}</div>
      <Sample nav={prefs.navigation}/>
    </>
    default: return <Practice view={view} send={send} />
  }
}

export function Settings({ view, send, confirmReset }) {
  const { tab } = view
  const index = tabs.findIndex(([id]) => id === tab)
  const current = useRef(null)
  useLayoutEffect(() => {
    current.current.scrollIntoView({ block: 'nearest' })
  }, [tab, view.prefs.textSize])
  return <section className="settings console-settings">
    <header><h1>Settings</h1><span className="grow"/>
      <button disabled={!index} onClick={() => send('tab', tabs[index - 1][0])}>L1</button>
      <h2 aria-live="polite">{tabs[index][1]}</h2>
      <button disabled={index === tabs.length - 1} onClick={() => send('tab', tabs[index + 1][0])}>R1</button></header>
    <div className="settings-body">
      <nav aria-label="Settings categories">{tabs.map(([id, name]) => <button aria-pressed={id === tab} key={id}
        ref={id === tab ? current : null} onClick={() => send('tab', id)}>{name}</button>)}</nav>
      <div className="tab-content" role="region" aria-label={tabs[index][1]} key={tab}>
        <Category view={view} send={send}/>
      </div>
    </div>
    <footer><button onClick={() => send('back')}>Back</button><span className="grow"/>
      {tab !== 6 && <><button onClick={() => send('resetGroup')}>Restore defaults</button>
        <button onClick={confirmReset}>Reset all</button></>}</footer>
  </section>
}
