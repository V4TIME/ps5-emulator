import init, {
  boot, get, send, game_count, game_field, search as searchGames,
  player_count, player_active, player_name, player_avatar, player_favorites,
  player_restore, player_create, player_rename, player_switch, player_style, player_favorite,
} from '../../crates/console-core/target/bindgen/console_core.js'

// Route, field and action IDs are shared with crates/console-core/src/live.rs.
const routes = ['startup', 'games', 'opening', 'navigation', 'text', null, null,
  'startup-error', 'opening-error', null, 'media', 'search', 'settings', 'profile', 'details',
  'options', 'roster', 'artwork', 'player', 'connecting', 'recorded', 'practice']
const extra = ['volume', 'mute', 'reduceMotion', 'contrast', 'clock12', 'captionShade', 'focusBold']
const actions = ['back', 'play', 'ended', 'failed', 'retryMedia', 'setup', 'prev', 'next', 'continue',
  'draft', 'saved', 'unsaved', 'retry', 'session', 'open', 'tab', 'context', 'pause', 'input',
  'nav', 'text', 'subs', 'brightness', 'scheme', 'invert', 'resetGroup', 'resetAll',
  'connected', 'motionDone', null, ...extra, 'game', 'expand', 'recordedNext', 'virtualInput']
actions[21] = null
const key = 'v4time-console-v3'
const fields = ['navigation', 'textSize', 'subtitleSize', 'brightness', 'scheme', 'invert', ...extra]
const defaults = [0, 0, 0, 17, 0, 0, 100, 0, 0, 0, 0, 1, 0]

export const validI32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff

export function dispatchPayload(action, value, invoke, owner) {
  const actionId = actions.indexOf(action)
  if (typeof action !== 'string' || actionId < 0 || actions[actionId] !== action) return 'handled'
  let payload
  if (action === 'open') {
    payload = typeof value === 'string' ? routes.indexOf(value) : -1
    if (payload < 0 || routes[payload] == null) return 'handled'
  } else {
    if (action === 'virtualInput' && (!Number.isInteger(value) || value < 0 || value > 7)) return 'handled'
    if (action === 'tab' && ![6, 0, 1, 2, 3, 4, 5, 7, 8, 9].includes(value)) return 'handled'
    if (action === 'draft') {
      const max = owner?.route === 'recorded' && owner.stage === 0 ? 30
        : owner?.route === 'text' ? 3 : owner?.route === 'navigation' ? 2 : -1
      if (!Number.isInteger(value) || value < 0 || value > max) return 'handled'
    }
    payload = value === undefined ? 0 : value
    if (!validI32(payload)) return 'handled'
  }
  return invoke(actionId, payload)
}

function restore() {
  try {
    const versions = ['gta6-emulator-system-v1', 'v4time-console-v2', key]
    let version = versions.length
    let raw = null
    for (; version > 0; version--) {
      raw = localStorage.getItem(versions[version - 1])
      if (raw !== null) break
    }
    if (raw === null) return defaults
    const record = JSON.parse(raw)
    if (record?.schemaVersion !== version || !record.setup ||
        typeof record.setup !== 'object' || Array.isArray(record.setup)) return [-1]
    // Never coerce a float, string or integer outside i32 before validation in Rust.
    return fields.map((name, i) => {
      const n = record.setup[name]
      if (version === 1 && n === undefined || version === 2 && i >= 6) return defaults[i]
      return Number.isInteger(n) && n >= 0 && n <= 0x7fffffff ? n : -1
    })
  } catch { return [-1] }
}

// Walk segment boundaries through the first scan. A frame alone has no image data.
export function jpegSize(bytes) {
  if (bytes.getUint16(0) !== 0xffd8) return null
  let frame = 0
  for (let p = 2; p + 9 <= bytes.byteLength;) {
    if (bytes.getUint8(p++) !== 0xff) return null
    while (bytes.getUint8(p) === 0xff) p++
    const marker = bytes.getUint8(p++)
    if (marker === 0xd8 || marker === 0xd9) return null
    const length = bytes.getUint16(p)
    if (length < 2 || p + length > bytes.byteLength) return null
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (frame || length < 11 || length !== 8 + 3 * bytes.getUint8(p + 7)) return null
      frame = p
    } else if (marker === 0xda) {
      const count = bytes.getUint8(p + 2)
      const data = p + length
      if (!frame || !count || count > Math.min(4, bytes.getUint8(frame + 7)) || length !== 6 + 2 * count) return null
      // An initial 0xff data byte must be stuffed with 0x00, otherwise it's another marker.
      if (data + 2 >= bytes.byteLength || (bytes.getUint8(data) === 0xff && bytes.getUint8(data + 1) !== 0)) return null
      return [bytes.getUint16(frame + 5), bytes.getUint16(frame + 3)]
    }
    p += length
  }
  return null
}

function validPhoto(photo) {
  if (photo === '') return true
  if (typeof photo !== 'string' || photo.length > 32768 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(photo)) return false
  try {
    const raw = atob(photo.split(',')[1])
    if (!raw.endsWith('\xff\xd9')) return false
    const [w, h] = jpegSize(new DataView(Uint8Array.from(raw, c => c.charCodeAt(0)).buffer)) || []
    return w === 192 && h === 192
  } catch { return false }
}

function library() {
  const games = Array.from({ length: game_count() }, (_, i) => ({
    title: game_field(i, 0), genre: game_field(i, 1), description: game_field(i, 2),
  }))
  function search(query) {
    return Array.from(searchGames(query))
  }

  const playerKey = 'v4time-local-players-v2'
  // Reject unpaired surrogates before the bindings' UTF-8 encoder replaces them.
  const validName = n => typeof n === 'string' && n.length <= 20 && n.trim() && !/[\p{Cc}\p{Cs}]/u.test(n)
  const validBio = b => typeof b === 'string' && [...b].length <= 160 && !/[\p{Cc}\p{Cs}]/u.test(b)
  let photos = [], bios = []
  let temporary = false
  try {
    const current = localStorage.getItem(playerKey)
    const source = current ?? localStorage.getItem('v4time-local-players-v1')
    if (source !== null) {
      const { names, active, avatars, favorites, photos: images, bios: text } = JSON.parse(source)
      const valid = (n, limit) => Number.isInteger(n) && n >= 0 && n < limit
      const list = (values, check) => Array.isArray(values) && values.length === names.length && values.every(check)
      // player_restore appends immediately. Validate everyone before importing anyone.
      if (!Array.isArray(names) || !valid(active, names.length) ||
        !names.every(validName) ||
        (current !== null && (!list(avatars, n => valid(n, 6)) || !list(favorites, n => valid(n, 2 ** games.length)) ||
          images !== undefined && !list(images, validPhoto) || text !== undefined && !list(text, validBio)))) {
        throw new Error('Unreadable local profiles')
      }
      names.forEach((name, index) => {
        if (player_restore(name, current === null ? index % 6 : avatars[index], current === null ? 0 : favorites[index]) !== 0)
          throw new Error('Invalid saved player')
      })
      if (player_switch(active) !== 0) throw new Error('Invalid active player')
      if (current !== null) {
        photos = images ?? []
        bios = text ?? []
      }
    }
  } catch { temporary = true }
  function readPlayers() {
    const indexes = Array.from({ length: player_count() }, (_, i) => i)
    return { active: player_active(), temporary, names: indexes.map(player_name),
      avatars: indexes.map(player_avatar), favorites: indexes.map(player_favorites),
      photos: indexes.map(i => photos[i] ?? ''), bios: indexes.map(i => bios[i] ?? '') }
  }
  let players = readPlayers()
  function edit(action, value) {
    let result
    switch (action) {
      case 'create': result = validName(value) ? player_create(value) : -1; break
      case 'rename': result = validName(value.name) ? player_rename(value.index, value.name) : -1; break
      case 'switch': result = player_switch(value); break
      case 'style': result = player_style(value); break
      case 'favorite': result = player_favorite(value); break
      case 'identity': {
        const { index, photo, bio } = value
        if (index !== players.active || !players.names[index] || !validPhoto(photo) || !validBio(bio)) return false
        photos[index] = photo
        bios[index] = bio
        result = 0
        break
      }
      default: return false
    }
    if (result !== 0) return false
    players = readPlayers()
    if (!temporary) {
      try { localStorage.setItem(playerKey, JSON.stringify(players)) }
      catch { temporary = players.temporary = true }
    }
    return true
  }
  return { games, search, edit, get players() { return players } }
}

export async function startConsole() {
  const response = await fetch(`${import.meta.env.BASE_URL}console.wasm`, { mode: 'same-origin' })
  if (!response.ok) throw new Error('Missing console')
  await init({ module_or_path: response })
  if (boot(new Int32Array(restore())) !== 0) throw new Error('Console boot failed')
  const catalog = library()
  const listeners = new Set()
  const prefs = offset => Object.fromEntries(fields.map((name, i) => [name, get(offset + (i < 6 ? i : i + 14))]))
  const read = () => ({ route: routes[get(0)], mediaId: get(1), save: get(3), draft: get(4), stage: get(66), parent: get(9),
    tab: get(5), context: get(6), paused: Boolean(get(7)), input: get(8), prefs: prefs(10),
    padContext: get(64), padAction: get(65), padPaused: get(67) === 1,
    motion: get(60), operation: get(61), game: get(62), expanded: Boolean(get(63)), players: catalog.players })
  let view = read()
  if (view.route !== 'startup') throw new Error('Unable to initialize console')
  function notify() {
    view = read()
    listeners.forEach(listener => listener())
  }
  function profile(action, value, owner) {
    if (owner !== view || !catalog.edit(action, value)) return false
    notify()
    return true
  }
  function dispatch(action, value, owner = view) {
    if (owner !== view) return 'handled'
    const effect = dispatchPayload(action, value, send, owner)
    if (effect === 'handled') return effect
    if (effect === 1) return 'exit'
    if (effect < 0) return 'handled'
    if (effect === 2) {
      const token = get(2)
      let committed = false
      try {
        localStorage.setItem(key, JSON.stringify({ schemaVersion: 3, setup: prefs(20) }))
        committed = true
      } catch { /* The user may retry, cancel, or explicitly continue without storage. */ }
      send(actions.indexOf(committed ? 'saved' : 'unsaved'), token)
    }
    notify()
    return 'handled'
  }
  return { dispatch, profile, games: catalog.games, search: catalog.search,
    snapshot: () => view, subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) } }
}
