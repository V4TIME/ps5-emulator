import { useEffect, useRef, useState } from 'react'
import cover from '../assets/cover.jpg'
import './library.css'
import { ProfilePhoto } from './ProfilePhoto.jsx'

const logo = `${import.meta.env.BASE_URL}gta6-logo.png`
const clips = ['Opening', 'Welcome screen']
// Sprite order is independent of the persisted catalog order.
const tiles = ['Game hub', 12, 1, 13, 14, 15, 16, 17, 18, 19, 'Game library']
const icons = {
  search: <><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></>,
  settings: <path fill="currentColor" fillRule="evenodd" strokeWidth="1" d="m10 2-1 3-2 1-3-1-2 4 3 2v2l-3 2 2 4 3-1 2 1 1 3h4l1-3 2-1 3 1 2-4-3-2v-2l3-2-2-4-3 1-2-1-1-3z M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0"/>,
  heart: <path d="M12 21 3 12C-3 5 7 0 12 7c5-7 15-2 9 5Z"/>,
  video: <><circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/></>,
  game: <><path d="M7 6h10c4 0 5 8 5 11s-3 3-6-1H8c-3 4-6 4-6 1S3 6 7 6Z"/><path d="M6 11h4m-2-2v4m7-1h.1M18 10h.1"/></>,
}
function Icon({ name }) {
  return <svg className="hub-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}

const portraits = [
  ['#88dfff', <path d="M18 14V9m-2 0h4M8 17v10h20V17Q18 11 8 17ZM14 21v2m8-2v2"/>],
  ['#ff92b7', <path d="M8 22V9l7 5h6l7-5v13q-10 11-20 0Zm5-3v1m10-1v1m-6 2h2"/>],
  ['#ffd78a', <path d="m18 6 3.6 7.2 8 .9-6 5.7 1.6 8L18 24l-7.2 3.8 1.6-8-6-5.7 8-.9Z"/>],
  ['#b5a0ff', <><circle cx="18" cy="18" r="9"/><ellipse cx="18" cy="18" rx="15" ry="4" transform="rotate(-30 18 18)"/></>],
  ['#79efc3', <path d="M8 28V17a10 10 0 0 1 20 0v11l-5-4-5 4-5-4Zm6-12v2m8-2v2"/>],
  ['#ff997f', <path d="m21 5-14 15h9l-1 11 14-16h-10Z"/>],
]
function Avatar({ index = 0, photo }) {
  if (photo) return <img className="hub-face" src={photo} alt=""/>
  const [color, face] = portraits[index]
  return <svg className="hub-face" viewBox="0 0 36 36" aria-hidden="true" fill="none" stroke="#111327" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
    <circle cx="18" cy="18" r="18" fill={color} stroke="none"/>{face}
  </svg>
}

function Guest() {
  return <svg className="hub-face" viewBox="0 0 36 36" aria-hidden="true">
    <rect x="2" y="2" width="30" height="30" rx="5" fill="white"/>
    <path d="M11 11v3m12-3v3M9 20q8 11 16 0" fill="none" stroke="#0e101b" strokeWidth="2.5" strokeLinecap="round"/>
    <circle cx="32" cy="32" r="7.5" fill="#1cd889" stroke="#0e101b"/>
  </svg>
}

function Clock({ clock12 }) {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <time>{time.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', hour12:Boolean(clock12) })}</time>
}

function GameArt({ index, fallback = null }) {
  if (index === 0) return <img src={cover} alt=""/>
  const tile = tiles.indexOf(index)
  return tile < 0 ? fallback : <span className="hub-art" aria-hidden="true" style={{ '--tile': tile }}/>
}

function Home({ players, games, expanded, open, send }) {
  const { names, active, avatars } = players
  const title = games[0].title
  function tile(index) {
    const game = games[index]
    return <button key={index} className="hub-tile" aria-label={game ? game.title : index}
      onClick={() => game ? send('game', index) : open('search')}><GameArt index={index}/></button>
  }
  return <section className="hub-home" data-expanded={expanded}>
    <div className="hub-selection">
      <div className="hub-rail">
        {expanded && tile(tiles[0])}
        <button key={0} className="hub-cover" aria-label={title} onClick={() => send('game', 0)}><GameArt index={0}/></button>
        {expanded && tiles.slice(1).map(tile)}
      </div>
      <span className="hub-title"><b>PS5</b> {title}</span>
    </div>
    <img src={logo} className="hub-logo" alt={title}/>
    <p className="hub-description">Experience the biggest, most immersive evolution of the Grand Theft Auto series.</p>
    <div className="row">
      <button className="play primary" data-start onClick={() => send('play')}>Play Game</button>
      <button aria-label="Game options" className="hub-more" onClick={() => open('options')}>•••</button>
    </div>
    <div className="hub-roster">
      <button aria-label="Local players" onClick={() => open('roster')}><Avatar index={avatars[active]} photo={players.photos[active]}/><span>{names[active] || 'Local players'}</span></button>
      <button aria-label="Player options" onClick={() => open('roster')}>•••</button>
    </div>
  </section>
}

function GameList({ indexes, games, send }) {
  return <div className="hub-list">{indexes.map(i => <button key={i} aria-label={games[i].title} onClick={() => send('game', i)}>
    <GameArt index={i} fallback={<Icon name="game"/>}/>
    <span>{games[i].title}<small>{i === 0 ? 'Opening & setup' : 'Catalog only'}</small></span>
  </button>)}</div>
}

function Profiles({ dashboard, players, profile, games, send }) {
  const { names, active, avatars, favorites } = players
  const defaultEditor = dashboard && names[active] ? active : -1
  const [editing, setEditing] = useState(defaultEditor)
  const editingOther = editing >= 0 && editing !== active
  const [nickname, setName] = useState(names[editing] || '')
  const [error, setError] = useState(false)
  const input = useRef(null)
  const saved = games.flatMap((_, i) => favorites[active] & (1 << i) ? [i] : [])
  function edit(index, name = names[index] || '') {
    setEditing(index)
    setName(name)
    setError(false)
  }
  function submit(event) {
    event.preventDefault()
    const name = nickname.trim()
    const ok = editing < 0 ? profile('create', name) : profile('rename', { index: editing, name })
    if (!ok) return setError(true)
    if (!dashboard) edit(-1)
    else if (editing < 0 || editing === active) edit(editing < 0 ? names.length : active, name)
    else edit(active)
  }
  return <div className="hub-dashboard">
    <div>
      <div className="hub-identity"><Avatar index={avatars[active]} photo={players.photos[active]}/><strong>{names[active] ? `Playing as ${names[active]}` : 'Add a nickname to this device.'}</strong></div>
      {editingOther && <strong className="hub-identity" id="rename-target">Renaming {names[editing]}</strong>}
      <form className="row" onSubmit={submit}>
        <input ref={input} aria-label="Nickname" aria-describedby={editingOther ? 'rename-target' : undefined} autoComplete="off" placeholder="Nickname" maxLength={20} value={nickname} onChange={e => { setName(e.target.value); setError(false) }}/>
        <button className="primary" disabled={!nickname.trim()}>{editing < 0 ? 'Add player' : 'Save name'}</button>
        {editing >= 0 && <button type="button" onClick={() => edit(defaultEditor)}>Cancel</button>}
      </form>
      {error && <p role="alert">Couldn’t save this nickname. Try another name.</p>}
      {players.temporary && <p role="status">Player changes are kept for this session only.</p>}
      {dashboard && names[active] && !editingOther && <ProfilePhoto key={active} players={players} profile={profile}>
        <Avatar index={avatars[active]}/>
      </ProfilePhoto>}
      {names[active] && !editingOther && <><h2>Avatar</h2><div className="hub-avatars">{portraits.map((_, i) =>
        <button key={i} aria-label={`Avatar ${i + 1}`} aria-pressed={avatars[active] === i} onClick={() => profile('style', i)}><Avatar index={i}/></button>)}</div></>}
    </div>
    <div>
      {names.length > 0 && <h2>Players</h2>}
      {names.map((name, i) => <div key={i} className="row hub-player">
        <Avatar index={avatars[i]} photo={players.photos[i]}/><b>{name}</b>
        <button disabled={active === i} onClick={() => { if (profile('switch', i)) edit(dashboard ? i : -1) }}>{active === i ? 'Active' : 'Switch'}</button>
        <button onClick={() => { edit(i); input.current.focus() }}>Rename</button>
      </div>)}
      {dashboard && <><h2>Favorites</h2>{saved.length ? <GameList games={games} send={send} indexes={saved}/> : <p>Open a game in Search to add it here.</p>}</>}
    </div>
  </div>
}

function Browse({ media, search, query, setQuery, games, send, watch }) {
  const matches = media ? [] : search(query)
  const videos = clips.filter(name => media || name.toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    {!media && <input type="search" aria-label="Search library" placeholder="Search games and videos" value={query} onChange={e => setQuery(e.target.value)}/>}
    {matches.length > 0 && <><h2>Games</h2><GameList games={games} send={send} indexes={matches}/></>}
    {videos.length > 0 && <><h2>Videos</h2><div className="hub-list">{videos.map(name => <button key={name}
      onClick={() => watch(clips.indexOf(name))}><Icon name="video"/>{name}</button>)}</div></>}
    {!matches.length && !videos.length && <p role="status">No matches</p>}
  </>
}

function Details({ index, game, players, profile, send }) {
  const favorite = Boolean(players.favorites[players.active] & (1 << index))
  return <div className="hub-details">
    <GameArt index={index}/>
    <div>
      <strong>{game.genre}</strong>
      <p>{game.description}</p>
      {index !== 0 && <p>Catalog only</p>}
      <div className="row">
        {index === 0 && <button className="primary" onClick={() => send('play')}>Play Game</button>}
        {players.names.length ? <button aria-pressed={favorite} onClick={() => profile('favorite', index)}><Icon name="heart"/>{favorite ? 'Remove from favorites' : 'Add to favorites'}</button>
          : <p>Add a local player on Home to save favorites.</p>}
      </div>
      {players.temporary && <p role="status">Favorites are kept for this session only.</p>}
    </div>
  </div>
}

const headings = { search:'Search', media:'Media', options:'Game options', roster:'Local players', profile:'User profile' }
export function Library({ view, route, send, watch, players, profile, search, games, query, setQuery }) {
  function open(target) {
    if (target === 'search') setQuery('')
    send('open', target)
  }
  const home = route === 'games'
  if (route === 'artwork') return <button className="close" onClick={() => send('back')}>Close</button>
  // A touch click need not focus its button. Record the actual opener before dispatch.
  return <div className="hub" onClickCapture={e => e.target.closest('button:enabled')?.focus({ preventScroll: true })}>
    {(home || route === 'media') && <header className="hub-top">
      <button aria-current={home ? 'page' : undefined} aria-expanded={home ? view.expanded : undefined}
        onClick={() => home ? send('expand', 1) : send('back')}><span>Games</span></button>
      <button aria-current={!home ? 'page' : undefined} disabled={!home} onClick={() => open('media')}><span>Media</span></button>
      <span className="grow"/>
      {home && <>
        <button aria-label="Search" onClick={() => open('search')}><Icon name="search"/></button>
        <button aria-label="Settings" onClick={() => open('settings')}><Icon name="settings"/></button>
        <button aria-label="User profile" onClick={() => open('profile')}>{players.names.length ? <Avatar index={players.avatars[players.active]} photo={players.photos[players.active]}/> : <Guest/>}</button>
      </>}
      <Clock clock12={view.prefs.clock12}/>
    </header>}
    {home ? <Home players={players} games={games} expanded={view.expanded} open={open} send={send}/> :
      <section className="hub-page" key={route}>
        <header><h1>{headings[route] || games[view.game].title}</h1><button onClick={() => send('back')}>Back</button></header>
        <div className="hub-body">
          {route === 'details' && <Details game={games[view.game]} index={view.game} players={players} profile={profile} send={send}/>}
          {route === 'options' && <div className="hub-list hub-options">
            <button data-start onClick={() => open('details')}>Details</button>
            <button onClick={() => watch(0)}>Replay opening</button>
            <button onClick={() => send('setup')}>Setup</button>
            <button onClick={() => open('artwork')}>Artwork view</button>
          </div>}
          {['search','media'].includes(route) && <Browse media={route === 'media'} search={search} query={query} setQuery={setQuery} games={games} send={send} watch={watch}/>}
          {['roster','profile'].includes(route) && <Profiles dashboard={route === 'profile'} players={players} profile={profile} games={games} send={send}/>}
        </div>
      </section>}
  </div>
}
