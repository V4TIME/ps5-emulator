// The integer ABI is shared with crates/console-core/src/live.rs.
const routes = ['startup', 'games', 'opening', 'navigation', 'text', 'subtitles', 'brightness',
  'startup-error', 'opening-error', 'finish', 'media', 'search', 'settings', 'profile', 'details',
  'options', 'roster', 'artwork', 'player', 'connecting']
const extra = ['volume', 'mute', 'reduceMotion', 'contrast', 'clock12', 'captionShade', 'focusBold']
const actions = ['back', 'play', 'ended', 'failed', 'retryMedia', 'setup', 'prev', 'next', 'continue',
  'draft', 'saved', 'unsaved', 'retry', 'session', 'open', 'tab', 'context', 'pause', 'input',
  'nav', 'text', 'subs', 'brightness', 'scheme', 'invert', 'resetGroup', 'resetAll',
  'connected', 'motionDone', null, ...extra, 'game', 'expand']
const key = 'v4time-console-v3'
const fields = ['navigation', 'textSize', 'subtitleSize', 'brightness', 'scheme', 'invert', ...extra]
const defaults = [0, 0, 0, 17, 0, 0, 100, 0, 0, 0, 0, 1, 0]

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

// Rust owns catalog strings, matching, profile edits and favorites. Decode the
// current result before another call can grow Wasm memory or reuse the buffer.
function library(core) {
  const decoder = new TextDecoder()
  const text = length => decoder.decode(new Uint8Array(core.memory.buffer, core.game_ptr(), length))
  const games = Array.from({ length: core.game_count() }, (_, i) => ({
    title: text(core.game_field(i, 0)), genre: text(core.game_field(i, 1)), description: text(core.game_field(i, 2)),
  }))
  function input(value) {
    core.query_clear()
    for (const char of value) core.query_push(char.codePointAt(0))
  }
  function search(query) {
    input(query)
    return games.flatMap((_, i) => core.game_matches(i) === 1 ? [i] : [])
  }

  const playerKey = 'v4time-local-players-v2'
  let temporary = false
  try {
    const current = localStorage.getItem(playerKey)
    const source = current ?? localStorage.getItem('v4time-local-players-v1')
    if (source !== null) {
      const { names, active, avatars, favorites } = JSON.parse(source)
      const valid = (n, limit) => Number.isInteger(n) && n >= 0 && n < limit
      // player_restore appends immediately. Reject controls and unpaired surrogates before importing anyone.
      const validName = n => typeof n === 'string' && n.length <= 20 && n.trim() && !/[\p{Cc}\p{Cs}]/u.test(n)
      if (!Array.isArray(names) || !valid(active, names.length) ||
        !names.every(validName) ||
        (current !== null && (!Array.isArray(avatars) || avatars.length !== names.length || !avatars.every(n => valid(n, 6)) ||
          !Array.isArray(favorites) || favorites.length !== names.length || !favorites.every(n => valid(n, 2 ** games.length))))) {
        throw new Error('Unreadable local profiles')
      }
      names.forEach((name, index) => {
        input(name)
        if (core.player_restore(current === null ? index % 6 : avatars[index], current === null ? 0 : favorites[index]) !== 0)
          throw new Error('Invalid saved player')
      })
      if (core.player_switch(active) !== 0) throw new Error('Invalid active player')
    }
  } catch { temporary = true }
  function readPlayers() {
    const indexes = Array.from({ length: core.player_count() }, (_, i) => i)
    return { active: core.player_active(), temporary,
      names: indexes.map(i => text(core.player_name(i))),
      avatars: indexes.map(i => core.player_avatar(i)), favorites: indexes.map(i => core.player_favorites(i)) }
  }
  let players = readPlayers()
  function edit(action, value) {
    let result
    switch (action) {
      case 'create': input(value); result = core.player_create(); break
      case 'rename': input(value.name); result = core.player_rename(value.index); break
      case 'switch': result = core.player_switch(value); break
      case 'style': result = core.player_style(value); break
      case 'favorite': result = core.player_favorite(value); break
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
  const response = await fetch(`${import.meta.env.BASE_URL}console.wasm`)
  if (!response.ok) throw new Error('Missing console')
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
  const { boot, get, send } = instance.exports
  if (boot(...restore()) !== 0) throw new Error('Console boot failed')
  const catalog = library(instance.exports)
  const listeners = new Set()
  const prefs = offset => Object.fromEntries(fields.map((name, i) => [name, get(offset + (i < 6 ? i : i + 14))]))
  const read = () => ({ route: routes[get(0)], mediaId: get(1), save: get(3), draft: get(4),
    tab: get(5), context: get(6), paused: Boolean(get(7)), input: get(8), prefs: prefs(10),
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
  function dispatch(action, value = 0, owner = view) {
    if (owner !== view) return 'handled'
    const effect = send(actions.indexOf(action), action === 'open' ? routes.indexOf(value) : value)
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
