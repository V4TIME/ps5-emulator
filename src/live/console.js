// The integer ABI is shared with crates/console-core/src/live.rs.
const routes = ['startup', 'games', 'opening', 'navigation', 'text', 'subtitles', 'brightness',
  'startup-error', 'opening-error', 'finish', 'media', 'search', 'settings', 'profile', 'details',
  'options', 'roster', 'artwork', 'player']
const actions = ['back', 'play', 'ended', 'failed', 'retryMedia', 'setup', 'prev', 'next', 'continue',
  'draft', 'saved', 'unsaved', 'retry', 'session', 'open', 'tab', 'context', 'pause', 'input',
  'nav', 'text', 'subs', 'brightness', 'scheme', 'invert', 'resetGroup', 'resetAll']
const key = 'v4time-console-v2'
const fields = ['navigation', 'textSize', 'subtitleSize', 'brightness', 'scheme', 'invert']
const defaults = [0, 0, 0, 17, 0, 0]

function restore() {
  try {
    const raw = localStorage.getItem(key)
    const source = raw ?? localStorage.getItem('gta6-emulator-system-v1')
    if (source === null) return defaults
    const record = JSON.parse(source)
    if (record?.schemaVersion !== (raw === null ? 1 : 2) || !record.setup ||
        typeof record.setup !== 'object' || Array.isArray(record.setup)) return [-1]
    // Never coerce a float, string or integer outside i32 before validation in Rust.
    return fields.map((name, i) => {
      const n = record.setup[name]
      if (raw === null && n === undefined) return defaults[i]
      return Number.isInteger(n) && n >= 0 && n <= 0x7fffffff ? n : -1
    })
  } catch { return [-1] }
}

export async function startConsole() {
  const response = await fetch(`${import.meta.env.BASE_URL}console.wasm`)
  if (!response.ok) throw new Error('Missing console')
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
  const { boot, get, send } = instance.exports
  boot(...restore())
  const listeners = new Set()
  const prefs = offset => Object.fromEntries(fields.map((name, i) => [name, get(offset + i)]))
  const read = () => ({ route: routes[get(0)], mediaId: get(1), save: get(3), draft: get(4),
    tab: get(5), context: get(6), paused: Boolean(get(7)), input: get(8), prefs: prefs(10) })
  let view = read()
  if (view.route !== 'startup') throw new Error('Unable to initialize console')
  function dispatch(action, value = 0, owner = view) {
    if (owner !== view) return 'handled'
    const effect = send(actions.indexOf(action), action === 'open' ? routes.indexOf(value) : value)
    if (effect === 1) return 'exit'
    if (effect < 0) return 'handled'
    if (effect === 2) {
      const token = get(2)
      let committed = false
      try {
        localStorage.setItem(key, JSON.stringify({ schemaVersion: 2, setup: prefs(20) }))
        committed = true
      } catch { /* The user may retry, cancel, or explicitly continue without storage. */ }
      send(actions.indexOf(committed ? 'saved' : 'unsaved'), token)
    }
    view = read()
    listeners.forEach(listener => listener())
    return 'handled'
  }
  return { dispatch, snapshot: () => view, subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) } }
}
