import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dispatchPayload, validI32 } from '../src/live/console.js'

assert.deepEqual([-1, 0, 1, 0x7fffffff].map(validI32), [true, true, true, true])
assert.deepEqual([undefined, null, '1', 1.5, NaN, Infinity, -0x80000001, 0x80000000].map(validI32),
  [false, false, false, false, false, false, false, false])

{
  const calls = []
  const invoke = (action, value) => { calls.push([action, value]); return 0 }
  const dispatch = (action, value, owner) => dispatchPayload(action, value, invoke, owner)
  const practice = { route: 'practice', stage: -1 }
  const setup = route => ({ route, stage: route === 'recorded' ? 0 : -1 })
  for (const value of [-1, 8, 1.5, '1', NaN]) assert.equal(dispatch('virtualInput', value, practice), 'handled')
  for (const value of [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, '0']) {
    if (value === 0 || Number.isInteger(value) && value >= 0 && value <= 7)
      assert.equal(dispatch('virtualInput', value, practice), 0)
    else assert.equal(dispatch('virtualInput', value, practice), 'handled')
  }
  for (const value of [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, '1']) {
    if ([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].includes(value)) assert.equal(dispatch('tab', value, setup('settings')), 0)
    else assert.equal(dispatch('tab', value, setup('settings')), 'handled')
  }
  for (const value of [-1, 0, 30, 31, 1.1]) {
    if (Number.isInteger(value) && value >= 0 && value <= 30) assert.equal(dispatch('draft', value, setup('recorded')), 0)
    else assert.equal(dispatch('draft', value, setup('recorded')), 'handled')
  }
  for (const [route, values] of [['text', [0, 3]], ['navigation', [0, 2]]]) {
    for (const value of values) assert.equal(dispatch('draft', value, setup(route)), 0)
    assert.equal(dispatch('draft', route === 'text' ? 4 : 3, setup(route)), 'handled')
  }
  const laterRecordedStage = setup('recorded')
  laterRecordedStage.stage = 1
  assert.equal(dispatch('draft', 0, laterRecordedStage), 'handled')
  for (const value of ['settings', 'recorded', 'practice']) assert.equal(dispatch('open', value, practice), 0)
  for (const value of ['unknown', null, 12]) assert.equal(dispatch('open', value, practice), 'handled')
  assert.deepEqual(calls, [
    ...Array.from({ length: 8 }, (_, value) => [40, value]),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(value => [15, value]),
    ...[0, 30].map(value => [9, value]),
    [9, 0], [9, 3], [9, 0], [9, 2],
    [14, 12], [14, 20], [14, 21],
  ])
  assert.equal(dispatch('unrecognized', 0, practice), 'handled')
}

const bindings = new URL('../crates/console-core/target/bindgen/console_core.js', import.meta.url)
const file = new URL('console_core_bg.wasm', bindings)
assert.ok(existsSync(file) && existsSync(bindings), 'missing console bindings; run npm run build:app first')
const core = new WebAssembly.Module(readFileSync(file))
// The only import is local support provided by the generated web bindings.
assert.deepEqual(WebAssembly.Module.imports(core), [
  { module: './console_core_bg.js', name: '__wbindgen_init_externref_table', kind: 'function' },
])
let instance = 0

const defaults = [0, 0, 0, 17, 0, 0, 100, 0, 0, 0, 0, 1, 0]
const maxima = [2, 3, 3, 30, 1, 1, 100, 1, 1, 1, 1, 2, 1]

async function launch(record = defaults) {
  // The web bindings cache one instance per module, like a fresh document per boot.
  const api = await import(`${bindings}?instance=${++instance}`)
  api.initSync({ module: core })
  const { boot, get, send } = api
  assert.equal(get(0), -1)
  assert.equal(send(0, 0), -1)
  assert.equal(boot(new Int32Array(record)), 0)
  assert.equal(get(0), 0)
  assert.ok(get(1) > 0)
  assert.equal(get(26), -1)

  const prefs = (start = 10) => defaults.map((_, i) => get(start + (i < 6 ? i : i + 14)))
  const snapshot = () => Array.from({ length: 68 }, (_, field) => get(field))
  function act(action, value = 0, route) {
    assert.equal(send(action, value), 0, `action ${action}(${value})`)
    if (route !== undefined) assert.equal(get(0), route)
  }
  function reject(action, value = 0) {
    const before = snapshot()
    assert.equal(send(action, value), -1, `expected rejection of ${action}(${value}) on ${get(0)}`)
    assert.deepEqual(snapshot(), before)
  }
  const tokens = new Set()
  function save(action, value, expected) {
    const applied = prefs()
    assert.equal(send(action, value), 2)
    const token = get(2)
    assert.ok(token > 0 && !tokens.has(token))
    tokens.add(token)
    assert.equal(get(3), 1)
    assert.deepEqual(prefs(), applied)
    assert.deepEqual(prefs(20), expected)
    return token
  }
  function play() {
    act(1, 0, 19)
    assert.ok(get(61) > 0)
    act(27, get(61), 2)
  }
  function finish(clip) {
    assert.equal(get(60), clip)
    const id = get(61)
    assert.ok(id > 0 && !tokens.has(id))
    tokens.add(id)
    reject(28, id + 1)
    reject(7); reject(6); reject(8); reject(9)
    act(28, id)
    assert.deepEqual([get(60), get(61)], [0, 0])
    reject(28, id)
  }
  return { api, boot, get, send, prefs, act, reject, save, play, finish }
}

async function games(record) {
  const app = await launch(record)
  app.act(2, app.get(1), 1)
  return app
}

// A callback carries its original attempt ID, even after a failure, retry or Back.
{
  const { get, send, act, reject, play, finish } = await launch()
  const intro = get(1)
  reject(1)
  act(3, intro, 7)
  reject(2, intro)
  act(4, 0, 0)
  const retry = get(1)
  assert.notEqual(retry, intro)
  reject(3, intro)
  act(0, 0, 1)
  reject(2, retry)
  act(1, 0, 19)
  const old = get(61)
  reject(1); reject(27, 0); reject(28, old)
  act(0, 0, 1)
  act(1, 0, 19)
  reject(27, old)
  act(27, get(61), 2)
  const first = get(1)
  reject(1)
  act(3, first, 8)
  act(4, 0, 2)
  const second = get(1)
  reject(3, first)
  act(0, 0, 1)
  reject(2, second)
  play()
  const third = get(1)
  assert.equal(new Set([intro, retry, first, second, third]).size, 5)
  reject(2, second)
  act(2, third, 3)
  reject(2, third)
  act(7)
  finish(1)
  assert.equal(get(4), 1)
  act(0, 0, 1)
  assert.equal(get(10), 0)
  assert.equal(send(0, 0), 1)
}

// Setup drafts, save authorization, stale acknowledgements, and stage history.
{
  const { get, boot, prefs, act, reject, save, finish } = await games()
  act(14, 15, 15); act(5, 0, 3)
  const applied = [...defaults]
  assert.equal(get(4), 0)
  reject(9, -1); reject(9, 3)
  act(9, 2); applied[0] = 2
  const nav = save(8, 0, applied)
  assert.equal(boot(new Int32Array(maxima)), -1)
  reject(0); reject(8); reject(10, nav + 1); reject(13)
  act(11, nav, 3)
  assert.deepEqual([get(0), get(3), get(4)], [3, 2, 2])
  reject(10, nav)
  const navRetry = save(12, 0, applied)
  reject(10, nav); reject(11, nav)
  act(10, navRetry, 4)
  assert.equal(get(0), 4)
  finish(5)

  assert.equal(get(4), 0)
  reject(9, -1); reject(9, 4)
  act(9, 3); applied[1] = 3
  act(10, save(8, 0, applied), 20)
  assert.deepEqual([get(0), get(66), get(4), get(3)], [20, 0, 17, 0])
  assert.deepEqual(prefs(), applied)
  reject(14, 5); reject(14, 6); reject(14, 9); reject(21, 3)
  reject(39, 1); reject(40, 0); reject(8); reject(13)

  act(9, 30)
  reject(9, -1); reject(9, 31)
  const brightness = applied.with(3, 30)
  const first = save(39, 0, brightness)
  assert.deepEqual(prefs(), applied)
  assert.deepEqual([get(0), get(66), get(4), get(23)], [20, 0, 30, 30])
  reject(0); reject(8); reject(9, 17); reject(13); reject(39)
  act(11, first)
  assert.deepEqual([get(0), get(66), get(3), get(4)], [20, 0, 2, 30])
  const retry = save(12, 0, brightness)
  reject(10, first)
  act(10, retry)
  assert.deepEqual([get(0), get(66), get(3), get(4)], [20, 1, 0, -1])
  assert.deepEqual(prefs(), brightness)
  reject(10, retry)
  act(0, 0, 20)
  assert.deepEqual([get(0), get(66), get(4)], [20, 0, 30])
  act(0, 0, 4)
  assert.deepEqual([get(0), get(4)], [4, 3])
  act(0, 0, 3)
  assert.deepEqual([get(0), get(4)], [3, 2])
  act(0, 0, 1)
  assert.equal(get(0), 1)
  assert.deepEqual((await games(brightness)).prefs(), brightness)
}

// Back after a failed recorded brightness save returns to Text without applying
// the draft, and acknowledgements from the dismissed save stay retired.
{
  const { get, act, reject, save, finish, prefs } = await games()
  act(14, 15, 15); act(5, 0, 3)
  act(10, save(8, 0, defaults), 4); finish(5)
  act(10, save(8, 0, defaults), 20)
  act(9, 23)
  const token = save(39, 0, defaults.with(3, 23))
  act(11, token)
  assert.deepEqual([get(0), get(66), get(3), get(4)], [20, 0, 2, 23])
  act(0, 0, 4)
  assert.deepEqual([get(0), get(3), get(4), get(13)], [4, 0, 0, 17])
  assert.deepEqual(prefs(), defaults)
  reject(10, token); reject(11, token)
  act(0, 0, 3)
  assert.equal(get(0), 3)
}

// A failed save can be cancelled or explicitly applied without any further writes.
{
  const { get, act, reject, save, play, finish } = await games()
  play()
  const opening = get(1)
  act(2, opening, 3)
  act(7)
  finish(1)
  const desired = defaults.with(0, 1)
  const cancelled = save(8, 0, desired)
  assert.notEqual(opening, cancelled)
  reject(10, opening)
  act(11, cancelled)
  act(0, 0, 1)
  reject(10, cancelled)
  play()
  act(2, get(1), 3)
  assert.equal(get(4), 0)
  act(7)
  finish(1)
  act(11, save(8, 0, desired))
  act(13, 0, 4)
  finish(5)
  assert.equal(get(10), 1)
  assert.equal(get(3), 3)
  reject(8)
  act(13, 0, 20)
  assert.deepEqual([get(0), get(66), get(3), get(4)], [20, 0, 3, 17])
  act(13, 0, 20)
  assert.deepEqual([get(0), get(66), get(4)], [20, 1, -1])
  act(39, 0, 20); act(39, 0, 21)
  assert.equal(get(0), 21)
  act(8, 0, 1)
  act(14, 12)
  act(22, 14)
  assert.equal(get(13), 14)
  assert.equal(get(3), 3)
}

// Session-only Settings choices and recorded progression do not persist.
{
  const { get, act, reject, save, play, finish } = await games()
  act(14, 12)
  const write = save(19, 2, defaults.with(0, 2))
  act(11, write)
  reject(0, 1)
  act(13, 0, 12)
  reject(10, write)
  act(0, 0, 1)
  play()
  act(2, get(1), 3)
  assert.equal(get(4), 2)
  act(13, 0, 4); finish(5)
  act(13, 0, 20); act(13, 0, 20); act(39, 0, 20); act(39, 0, 21)
  assert.equal(get(0), 21)
  act(8, 0, 1)
  assert.equal(get(3), 3)
}

// A malformed field invalidates the whole restore, including the explicit -1 sentinel.
for (const [i, max] of maxima.entries()) {
  for (const invalid of [-1, max + 1]) {
    const { get, prefs, act, reject } = await games(maxima.with(i, invalid))
    assert.deepEqual(prefs(), defaults)
    assert.equal(get(3), 3)
    act(14, 15)
    act(5)
    reject(8)
    act(13, 0, 4)
    assert.equal(get(3), 3)
  }
}

for (const malformed of [[], [-1], maxima.slice(0,12), [...maxima,0]]) {
  const { get, prefs } = await games(malformed)
  assert.deepEqual(prefs(), defaults)
  assert.equal(get(3), 3, 'Wrong-length settings must be session-only')
}

// Every settings group is independent; reset-all also changes future navigation drafts.
for (const [tab, fields] of [[4], [4], [4], [3], [1, 10, 11], [5], null, [6, 7], [8, 9, 12], [0]].entries()) {
  const initial = maxima.with(6, 33)
  const { get, prefs, act, reject, save, play } = await games(initial)
  act(14, 12)
  assert.equal(get(5), 6)
  reject(25)
  reject(26)
  if (!fields) continue
  assert.equal(get(9), 0)
  act(15, tab)
  act(16, 4)
  act(18, 3)
  act(17)
  assert.deepEqual([get(5), get(6), get(7), get(8)], [tab, 4, 1, 3])
  reject(15, 10)
  reject(16, 5)
  reject(18, 4)
  const reset = initial.map((v, i) => fields.includes(i) ? defaults[i] : v)
  act(11, save(25, 0, reset))
  reject(26)
  act(10, save(12, 0, reset), 12)
  assert.deepEqual(prefs(), reset)
  const resetAll = defaults.with(2, initial[2])
  act(10, save(26, 0, resetAll), 12)
  assert.deepEqual(prefs(), resetAll)
  for (const i of fields) {
    const action = i < 6 ? 19 + i : 24 + i
    reject(action, -1)
    reject(action, maxima[i] + 1)
    act(10, save(action, initial[i], prefs().with(i, initial[i])))
  }
  act(0, 0, 1)
  play()
  act(2, get(1), 3)
  assert.equal(get(4), tab === 9 ? 2 : 0)
}

// Only the documented routes can be opened. A replay is never a setup handoff.
{
  const { act, reject, play } = await games()
  for (const action of [-1, 5, 8, 15, 19, 25, 26, 27]) reject(action)
  for (const invalid of [-1, 1, 3, 5, 6, 9, 19, 20, 21]) reject(14, invalid)
  for (let panel = 10; panel <= 18; panel++) {
    act(14, panel, panel)
    reject(14, 13)
    if ([10, 11, 15].includes(panel)) {
      act(14, 18, 18)
      reject(2, 1)
      act(0, 0, panel)
    }
    if ([11, 15].includes(panel)) {
      act(14, 14, 14)
      act(0, 0, panel)
    }
    act(0, 0, 1)
  }
  act(14, 11)
  act(14, 14)
  act(1, 0, 19); act(0, 0, 14)
  play()
  act(0, 0, 14)
  act(0, 0, 11)
  act(0, 0, 1)
}

// A motion never changes the source until a matching completion. Back only cancels it.
{
  const { act, reject, get, finish, save } = await games()
  act(14, 15); act(5)
  function step(clip, direction, from, to) {
    act(direction); const old = get(61)
    assert.deepEqual([get(60),get(4)], [clip, from])
    act(0); assert.deepEqual([get(60),get(4)], [0, from])
    act(direction); reject(28, old); finish(clip)
    assert.equal(get(4), to)
  }
  step(1,7,0,1); step(3,7,1,2); step(4,6,2,1); step(2,6,1,0)
  act(10,save(8,0,defaults),4); finish(5)
  step(6,7,0,1); step(8,7,1,2); step(10,7,2,3)
  step(11,6,3,2); step(9,6,2,1); step(7,6,1,0)
  act(10,save(8,0,defaults),20); assert.equal(get(66),0)
  act(0,0,4); assert.equal(get(60),0)
}
for (const prefs of [defaults.with(1,2), defaults.with(8,1)]) {
  const { act, get, save } = await games(prefs)
  act(14,15); act(5); act(10,save(8,0,prefs),4)
  assert.deepEqual([get(60), get(4)], [0, prefs[1]])
  if (prefs[8]) { act(7); assert.deepEqual([get(60), get(4)], [0,1]) }
}

// The Home row must consume Back before Android is allowed to exit.
{
  const { act, get, reject, send } = await games()
  assert.equal(get(63), 0)
  reject(38,-1); reject(38,2)
  act(38,1,1); assert.equal(get(63),1)
  act(37,1,14); reject(38,0); act(0,0,1); assert.equal(get(63),1)
  act(14,11); act(37,0,14); act(1,0,19); act(0,0,14)
  act(0,0,11); act(0,0,1); assert.equal(get(63),1)
  act(0,0,1); assert.equal(get(63),0)
  act(38,1); act(38,0); assert.equal(get(63),0)
  act(38,1); act(1,0,19); reject(38,1); act(0,0,1); assert.equal(get(63),0)
  act(38,1); act(14,15); act(5,0,3); act(0,0,1); assert.equal(get(63),0)
  assert.equal(send(0,0),1)
}

// Select a game by alias, then check that only the opening has a Play route.
{
  const { api, act, reject, get } = await games()
  assert.equal(api.game_field(0,0), 'Grand Theft Auto VI', 'catalog fields must cross the bridge as strings')
  const count = api.game_count()
  assert.equal(count,20)
  assert.equal(api.game_field(count,0),'')
  assert.equal(api.game_field(0,3),'')
  assert.equal(api.player_name(0),'')
  assert.deepEqual([...api.search('  ')],Array.from({length:count},(_,i)=>i))
  assert.deepEqual([...api.search('...')],[])
  const titles = Array.from({length:count},(_,i) => {
    assert(api.game_field(i,1).length > 0 && api.game_field(i,2).length > 0)
    return api.game_field(i,0)
  })
  // Each persisted favorite bit still points to its original title after an upgrade.
  assert.deepEqual(titles.slice(0,12), ['Grand Theft Auto VI', 'Grand Theft Auto V', 'Red Dead Redemption 2',
    'Minecraft', 'Gran Turismo 7', 'Horizon Forbidden West', 'Astro Bot', 'Elden Ring', 'Rocket League',
    'Ghost of Tsushima', 'God of War Ragnarök', 'Marvel’s Spider-Man 2'])
  reject(37,-1); reject(37,count)
  for (const [query, title] of [['gta5','Grand Theft Auto V'], ['sims4','The Sims 4'],
    ['cod wwii','Call of Duty: WWII'], ['bf2042','Battlefield 2042']]) {
    const index = titles.indexOf(title)
    assert(api.search(query).includes(index),title)
    act(37,index,14); assert.equal(get(62),index); reject(1); act(0,0,1)
  }
  act(37,0,14); act(1,0,19)
  const cancelled = get(61)
  act(0,0,14); reject(27,cancelled); act(0,0,1)
  for (const q of ['gta6','G.T.A 6',' GTA vi ','Grand Theft Auto 6','theft']) {
    assert(api.search(q).includes(0),q)
  }
  for (const [q,title] of [['RDR2','Red Dead Redemption 2'],['minecraft','Minecraft'],['gta 5','Grand Theft Auto V']]) {
    assert.deepEqual([...api.search(q)], [titles.indexOf(title)])
  }
  act(14,11); reject(37,-1); reject(37,count); act(37,1,14); assert.equal(get(62),1); reject(1)
  act(0,0,11); act(0,0,1); act(14,14); assert.equal(get(62),0); act(0)
  act(14,15); act(14,17); act(0,0,15); act(0)
  assert.equal(api.player_active(),-1)
  for (const invalid of ['', '  ', '✨'.repeat(21), '😀'.repeat(11)]) {
    assert.equal(api.player_create(invalid),-1)
  }
  assert.equal(api.player_restore('பாலா',6,0),-1); assert.equal(api.player_restore('பாலா',0,2**count),-1)
  assert.equal(api.player_restore('பாலா',3,1),0); assert.equal(api.player_switch(0),0)
  assert.equal(api.player_create('  Mira  '),0); assert.equal(api.player_name(1),'Mira')
  assert.equal(api.player_active(),1); assert.equal(api.player_favorite(2),0); assert.equal(api.player_style(5),0)
  assert.equal(api.player_switch(-1),-1); assert.equal(api.player_style(6),-1); assert.equal(api.player_favorite(count),-1)
  assert.equal(api.player_rename(2,'Sam'),-1); assert.equal(api.player_rename(1,'Sam'),0)
  assert.deepEqual([api.player_name(0),api.player_name(1),api.player_favorites(1),api.player_avatar(1)], ['பாலா','Sam',4,5])
  assert.equal(api.player_switch(0),0); assert.equal(api.player_favorites(0),1); assert.equal(api.player_avatar(0),3)
  const last = titles.indexOf('Battlefield 2042')
  assert(last >= 12)
  assert.equal(api.player_favorite(last),0); assert.equal(api.player_favorites(0),1 + 2 ** last)
  assert.equal(api.player_favorites(1),4); assert.equal(api.player_favorite(last),0)
  assert.equal(api.player_favorite(0),0); assert.equal(api.player_favorites(0),0)
  assert.equal(api.player_create('😀'.repeat(10)),0)
  assert.equal(api.player_name(2),'😀'.repeat(10))
  assert.equal((await games()).api.player_count(),0, 'a fresh boot has its own roster')
  assert.equal(api.player_count(),3)
  act(14,13); act(37,0,14); act(0,0,13)
}
// Recorded setup exposes explicit stage/history transitions and a separate
// practice-pad state. These cases were captured red against the pinned 2.1 Wasm.
{
  const { act, reject, get, save, prefs, finish } = await games()
  act(14, 15, 15)
  act(5, 0, 3)
  act(10, save(8, 0, defaults), 4)
  finish(5)
  act(10, save(8, 0, defaults), 20)
  assert.deepEqual([get(0), get(66), get(4), get(3)], [20, 0, 17, 0])

  act(9, 30)
  reject(9, -1); reject(9, 31)
  reject(39, 1); reject(40, 0); reject(8)
  const changed = defaults.with(3, 30)
  const first = save(39, 0, changed)
  assert.deepEqual(prefs(), defaults)
  reject(0); reject(8); reject(9, 17); reject(13); reject(39)
  act(11, first)
  assert.deepEqual([get(0), get(66), get(3), get(4)], [20, 0, 2, 30])
  const retry = save(12, 0, changed)
  reject(10, first)
  act(10, retry)
  assert.deepEqual([get(0), get(66), get(3), get(4), prefs()[3]], [20, 1, 0, -1, 30])
  reject(10, retry)

  act(0, 0, 20)
  assert.deepEqual([get(0), get(66), get(4)], [20, 0, 30])
  act(0, 0, 4)
  assert.deepEqual([get(0), get(4)], [4, 0])
  act(0, 0, 3)
  assert.deepEqual([get(0), get(4)], [3, 0])
  act(0, 0, 1)
  assert.equal(get(0), 1)
}

{
  const { act, reject, get, save, finish } = await games()
  act(14, 15, 15); act(5, 0, 3)
  act(10, save(8, 0, defaults), 4)
  finish(5)
  act(10, save(8, 0, defaults), 20)
  act(10, save(39, 0, defaults), 20)
  assert.deepEqual([get(0), get(66), get(3), get(4)], [20, 1, 0, -1])
  act(39, 0, 20)
  assert.deepEqual([get(0), get(66), get(4)], [20, 2, -1])
  reject(9, 18); reject(39, 1); reject(40, 0)
  act(39, 0, 21)
  assert.deepEqual([get(0), get(64), get(65), get(4)], [21, 0, -1, -1])
  for (const [input, context] of [[0,4],[1,0],[2,1],[3,0],[4,0]]) {
    act(40, input)
    assert.deepEqual([get(64), get(65)], [context, input])
  }
  act(40, 7); assert.deepEqual([get(67), get(7)], [1, 0])
  reject(40, -1); reject(40, 0); reject(40, 4); reject(40, 6); reject(40, 8)
  reject(40, 16); reject(40, 17); reject(40, 18); reject(40, 0x7fffffff)
  act(40, 7); assert.deepEqual([get(67), get(7)], [0, 0])
  act(40, 4); assert.equal(get(0), 21)
  act(40, 5); assert.equal(get(0), 20); assert.equal(get(66), 2)
  act(0, 0, 20); assert.deepEqual([get(0), get(66)], [20, 1])
  act(0, 0, 20); assert.deepEqual([get(0), get(66)], [20, 0])
  act(0, 0, 4); act(0, 0, 3); act(0, 0, 1)
}

console.log('Live console Wasm: launch, 11 motions, media, recorded stages, pad, preferences, storage and profiles passed')
