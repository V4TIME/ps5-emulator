import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const file = new URL('../crates/console-core/target/wasm32-unknown-unknown/release/console_core.wasm', import.meta.url)
assert.ok(existsSync(file), 'missing console_core.wasm; build the release cdylib first')
const core = new WebAssembly.Module(readFileSync(file))
assert.deepEqual(WebAssembly.Module.imports(core), [])

const defaults = [0, 0, 0, 17, 0, 0]
const maxima = [2, 3, 3, 30, 1, 1]

function launch(record = defaults) {
  const { boot, get, send } = new WebAssembly.Instance(core).exports
  assert.equal(get(0), -1)
  assert.equal(send(0, 0), -1)
  assert.equal(boot(...record), 0)
  assert.equal(get(0), 0)
  assert.ok(get(1) > 0)
  assert.equal(get(26), -1)

  const prefs = (start = 10) => defaults.map((_, i) => get(start + i))
  const snapshot = () => Array.from({ length: 26 }, (_, field) => get(field))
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
  return { boot, get, send, prefs, act, reject, save }
}

function games(record) {
  const app = launch(record)
  app.act(2, app.get(1), 1)
  return app
}

// A callback carries its original attempt ID, even after a failure, retry or Back.
{
  const { get, send, act, reject } = launch()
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
  act(1, 0, 2)
  const first = get(1)
  reject(1)
  act(3, first, 8)
  act(4, 0, 2)
  const second = get(1)
  reject(3, first)
  act(0, 0, 1)
  reject(2, second)
  act(1, 0, 2)
  const third = get(1)
  assert.equal(new Set([intro, retry, first, second, third]).size, 5)
  reject(2, second)
  act(2, third, 3)
  reject(2, third)
  act(7)
  assert.equal(get(4), 1)
  act(0, 0, 1)
  assert.equal(get(10), 0)
  assert.equal(send(0, 0), 1)
}

// Setup drafts, save authorization, stale acknowledgements, and backwards review.
{
  const { get, boot, prefs, act, reject, save } = games()
  act(14, 15, 15)
  act(5, 0, 3)
  const applied = [...defaults]
  for (const [i, next] of [4, 5, 6, 9].entries()) {
    assert.equal(get(4), defaults[i])
    act(9, 0)
    reject(6)
    reject(9, -1)
    reject(9, maxima[i] + 1)
    act(9, maxima[i])
    reject(7)
    act(6)
    assert.equal(get(4), maxima[i] - 1)
    act(7)
    assert.equal(get(4), maxima[i])
    assert.deepEqual(prefs(), applied)
    applied[i] = maxima[i]
    reject(13)
    const token = save(8, 0, applied)
    assert.equal(boot(...maxima), -1)
    reject(0)
    reject(8)
    reject(10, token + 1)
    reject(13)
    act(11, token, 3 + i)
    assert.equal(get(3), 2)
    assert.equal(get(4), maxima[i])
    assert.equal(get(20), -1)
    reject(9, 0)
    reject(10, token)
    const retry = save(12, 0, applied)
    reject(10, token)
    reject(11, token)
    act(10, retry, next)
    assert.equal(get(3), 0)
    assert.deepEqual(prefs(), applied)
    reject(10, retry)
    if (i === 0) {
      act(7)
      act(0, 0, 3)
      assert.equal(get(4), 2)
      act(10, save(8, 0, applied), 4)
      assert.equal(get(4), 0)
    }
  }
  act(14, 12, 12)
  assert.equal(get(9), 9)
  act(11, save(22, 9, applied.with(3, 9)))
  act(0, 0, 12)
  assert.equal(get(3), 0)
  assert.deepEqual(prefs(), applied)
  act(0, 0, 9)
  act(0, 0, 6)
  assert.equal(get(4), 30)
  act(10, save(8, 0, applied), 9)
  act(8, 0, 1)
  assert.deepEqual(games(applied).prefs(), applied)
}

// A failed save can be cancelled or explicitly applied without any further writes.
{
  const { get, act, reject, save } = games()
  act(1)
  const opening = get(1)
  act(2, opening, 3)
  act(7)
  const desired = [1, 0, 0, 17, 0, 0]
  const cancelled = save(8, 0, desired)
  assert.notEqual(opening, cancelled)
  reject(10, opening)
  act(11, cancelled)
  act(0, 0, 1)
  reject(10, cancelled)
  act(1)
  act(2, get(1), 3)
  assert.equal(get(4), 0)
  act(7)
  act(11, save(8, 0, desired))
  act(13, 0, 4)
  assert.equal(get(10), 1)
  assert.equal(get(3), 3)
  reject(8)
  act(13, 0, 5)
  act(0, 0, 4)
  act(0, 0, 3)
  assert.equal(get(4), 1)
  act(0, 0, 1)
  act(14, 12)
  act(22, 14)
  assert.equal(get(13), 14)
  assert.equal(get(3), 3)
}

// Session-only choice after a Settings failure also controls the next opening.
{
  const { get, act, reject, save } = games()
  act(14, 12)
  const write = save(19, 2, [2, 0, 0, 17, 0, 0])
  act(11, write)
  reject(0, 1)
  act(13, 0, 12)
  reject(10, write)
  act(0, 0, 1)
  act(1)
  act(2, get(1), 3)
  assert.equal(get(4), 2)
  for (const route of [4, 5, 6, 9]) act(13, 0, route)
  act(8, 0, 1)
  assert.equal(get(3), 3)
}

// A malformed field invalidates the whole restore, including the explicit -1 sentinel.
for (const [i, max] of maxima.entries()) {
  for (const invalid of [-1, max + 1]) {
    const { get, prefs, act, reject } = games(maxima.with(i, invalid))
    assert.deepEqual(prefs(), defaults)
    assert.equal(get(3), 3)
    act(14, 15)
    act(5)
    reject(8)
    act(13, 0, 4)
    assert.equal(get(3), 3)
  }
}

// Every settings group is independent; reset-all also changes future navigation drafts.
for (const [tab, fields] of [[4], [4], [4], [3], [1, 2], [5]].entries()) {
  const { get, prefs, act, reject, save } = games(maxima)
  act(14, 12)
  assert.equal(get(5), 3)
  assert.equal(get(9), 0)
  act(15, tab)
  act(16, 4)
  act(18, 3)
  act(17)
  assert.deepEqual([get(5), get(6), get(7), get(8)], [tab, 4, 1, 3])
  reject(15, 6)
  reject(16, 5)
  reject(18, 4)
  const reset = maxima.map((v, i) => fields.includes(i) ? defaults[i] : v)
  act(11, save(25, 0, reset))
  reject(26)
  act(10, save(12, 0, reset), 12)
  assert.deepEqual(prefs(), reset)
  act(10, save(26, 0, defaults), 12)
  assert.deepEqual(prefs(), defaults)
  reject(19 + tab, -1)
  reject(19 + tab, maxima[tab] + 1)
  act(10, save(19 + tab, maxima[tab], defaults.with(tab, maxima[tab])))
  act(0, 0, 1)
  act(1)
  act(2, get(1), 3)
  assert.equal(get(4), tab === 0 ? 2 : 0)
}

// Only the documented routes can be opened. A replay is never a setup handoff.
{
  const { act, reject } = games()
  for (const action of [-1, 5, 8, 15, 19, 25, 26, 27]) reject(action)
  for (const invalid of [-1, 1, 3, 9, 19]) reject(14, invalid)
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
  act(1, 0, 2)
  act(0, 0, 14)
  act(0, 0, 11)
  act(0, 0, 1)
}

console.log('Live console Wasm: media, setup, storage, settings and panel checks passed')
