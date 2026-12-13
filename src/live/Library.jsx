import { useEffect, useState } from 'react'
import cover from '../assets/cover.jpg'

const localKey = 'v4time-local-players-v1'
const title = 'Grand Theft Auto VI'
const logo = `${import.meta.env.BASE_URL}gta6-logo.png`
const icons = {
  search: <><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="m10 2-1 3-2 1-3-1-2 4 3 2v2l-3 2 2 4 3-1 2 1 1 3h4l1-3 2-1 3 1 2-4-3-2v-2l3-2-2-4-3 1-2-1-1-3z"/></>,
  profile: <><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 9h.5m7 0h.5M8 14q4 5 8 0"/></>,
  expand: <path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>,
  players: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M15 5a3 3 0 0 1 0 6m2 2q4 1 4 7"/></>,
}
function Icon({ name }) {
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}
function Clock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <time>{time.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', hour12:false })}</time>
}
function readPlayers() {
  try {
    const raw = localStorage.getItem(localKey)
    if (raw === null) return { names: [], active: -1 }
    const { names, active } = JSON.parse(raw)
    if (Array.isArray(names) && names.every(n => typeof n === 'string' && n.trim() && n.length <= 20) &&
        Number.isInteger(active) && names[active]) return { names, active }
  } catch { /* Preserve unreadable data. */ }
  return { names: [], active: -1, temporary: true }
}

function Profiles({ profile, players, setPlayers }) {
  const { names, active } = players
  const [editing, setEditing] = useState(profile ? active : -1)
  const [nickname, setName] = useState(names[editing] || '')
  function save(next) {
    const record = { ...next, temporary: players.temporary }
    if (!record.temporary) {
      try { localStorage.setItem(localKey, JSON.stringify(next)) }
      catch { record.temporary = true }
    }
    setPlayers(record)
  }
  function edit(index) { setEditing(index); setName(names[index] || '') }
  function switchPlayer(index) {
    save({ names, active: index })
    if (profile) edit(index)
    else if (editing >= 0) edit(-1)
  }
  function submit(e) {
    e.preventDefault()
    const name = nickname.trim()
    if (!name) return
    const updated = names.slice(), index = editing < 0 ? names.length : editing
    updated[index] = name
    save({ names: updated, active: editing < 0 ? index : active })
    edit(-1)
  }
  return <>
    <h1>{profile ? 'User profile' : 'Local players'}</h1>
    <p>{active < 0 ? 'Add a nickname to this device.' : `Playing as ${names[active]}`}</p>
    <form className="row" onSubmit={submit}>
      <input aria-label="Nickname" autoComplete="off" placeholder="Nickname" maxLength={20} value={nickname} onChange={e => setName(e.target.value)} />
      <button className="primary" disabled={!nickname.trim()}>{editing < 0 ? 'Add player' : 'Save name'}</button>
      {editing >= 0 && <button type="button" onClick={() => edit(-1)}>Cancel</button>}
    </form>
    {players.temporary && <p role="status">Player names are kept for this session only.</p>}
    {names.map((name,i) => <div key={i} className="row player-row"><b>{name}</b>
      <button disabled={active === i} onClick={() => switchPlayer(i)}>{active === i ? 'Active' : 'Switch'}</button>
      <button onClick={() => edit(i)}>Rename</button></div>)}
  </>
}

const clips = ['Opening', 'Welcome screen']
function Browse({ search, open, watch }) {
  const [query, setQuery] = useState('')
  const results = [...clips, ...(search ? [title] : [])].filter(name => name.toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <h1>{search ? 'Search' : 'Media'}</h1>
    {search && <input type="search" aria-label="Search library" placeholder="Search games and videos" value={query} onChange={e => setQuery(e.target.value)} />}
    <div className="results">{results.map(name => <button key={name} onClick={() => name === title ? open('details') : watch(clips.indexOf(name))}>
      <span aria-hidden="true">{name === title ? '✧' : '▷'}</span>{name}</button>)}</div>
    {!results.length && <p>No matches</p>}
  </>
}

export function Follow({ inOptions = false }) {
  const link = <a className="follow" aria-label="Follow me on Instagram" href="https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z" target={navigator.userAgent.includes('GTA6EmulatorApp') ? '_self' : '_blank'} rel="noopener noreferrer">
    <img src={`${import.meta.env.BASE_URL}instagram-logo.png`} alt=""/><span>FOLLOW ME</span></a>
  return inOptions ? link : <aside className="matte">{link}</aside>
}

export function Library({ route, send, watch, players, setPlayers }) {
  const open = target => send('open', target)
  const home = route === 'games'
  return <>
    {(home || route === 'media') && <header className="topbar">
      <button aria-current={home ? 'page' : undefined} disabled={home} onClick={() => send('back')}>Games</button>
      <button aria-current={!home ? 'page' : undefined} disabled={!home} onClick={() => open('media')}>Media</button>
      <span className="grow"/>
      {home && <>
        <button aria-label="Search" onClick={() => open('search')}><Icon name="search"/></button>
        <button aria-label="Settings" onClick={() => open('settings')}><Icon name="settings"/></button>
        <button aria-label="User profile" className="avatar" onClick={() => open('profile')}><Icon name="profile"/></button>
      </>}
      <Clock />
    </header>}
    {home && <section className="library">
      <div className="title-row"><button className="cover" aria-label={title} onClick={() => open('details')}><img src={cover} alt=""/></button>
        <span><b>PS5</b> {title}</span></div>
      <div className="hero"><img src={logo} className="title-logo" alt="Grand Theft Auto VI"/>
        <p>Watch the opening and customize your experience.</p>
        <div className="row"><button className="play" data-start onClick={() => send('play')}>Play Game</button>
          <button aria-label="Game options" className="more" onClick={() => open('options')}>•••</button></div>
      </div>
      <div className="roster-card"><button aria-label="Local players" onClick={() => open('roster')}><Icon name="players"/>
        <span>{players.names[players.active] || 'Local players'}</span></button>
        <button aria-label="Player options" onClick={() => open('roster')}>•••</button></div>
      <button aria-label="Artwork view" className="expand" onClick={() => open('artwork')}><Icon name="expand"/></button>
    </section>}
    {route === 'artwork' && <button className="close" onClick={() => send('back')}>Close</button>}
    {!home && route !== 'artwork' && <section className="panel" key={route}>
      <div className="panel-body">
        {route === 'details' && <><h1>{title}</h1><p>Watch the opening and customize navigation, text, subtitles and brightness. This fan preview does not include gameplay.</p>
          <button className="primary" onClick={() => send('play')}>Play Game</button></>}
        {route === 'options' && <><h1>Game options</h1><div className="results"><button onClick={() => open('details')}>Details</button>
          <button onClick={() => watch(0)}>Replay opening</button><button onClick={() => send('setup')}>Setup</button></div><Follow inOptions/></>}
        {['search','media'].includes(route) && <Browse search={route === 'search'} open={open} watch={watch}/>}
        {['roster','profile'].includes(route) && <Profiles profile={route === 'profile'} players={players} setPlayers={setPlayers}/>}
      </div><button className="back" onClick={() => send('back')}>Back</button>
    </section>}
  </>
}

export { readPlayers }
