import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'

const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')('playwright')
const apk = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const out = mkdtempSync('/tmp/opencode/live-apk-')
const names = execFileSync('unzip', ['-Z1', apk], { encoding: 'utf8' }).split('\n')
const files = new Map(names.filter(n => n.startsWith('assets/www/') && !n.endsWith('/')).map(n => [n.slice(11), execFileSync('unzip', ['-p', apk, n], { maxBuffer: 80 * 1024 * 1024 })]))
console.log('APK', hash(readFileSync(apk)), 'evidence', out)
assert(files.has('console.wasm'), 'APK must contain the live Rust console, not the previous recorded UI')
assert.equal(hash(files.get('console.wasm')), hash(readFileSync('crates/console-core/target/wasm32-unknown-unknown/release/console_core.wasm')))
assert(WebAssembly.validate(files.get('console.wasm')))
for (const file of ['ps5-startup.mp4', 'transitions/loading.mp4', 'transitions/loading-page.mp4', 'instagram-logo.png', 'gta6-logo.png']) {
  assert.equal(hash(files.get(file)), hash(readFileSync(`public/${file}`)), file)
}
assert(![...files.keys()].some(n => /gta6-home|gta6-opening|\.apk$|^sw\.js/.test(n)))
const origin = 'https://appassets.androidplatform.net/'
const browser = await chromium.launch()
const errors = [], requests = []
const storageKey = 'v4time-console-v2'
const legacyKey = 'gta6-emulator-system-v1'
const legacy = JSON.stringify({ schemaVersion: 1, setup: { navigation: 1, textSize: 1, subtitleSize: 2, brightness: 18 } })
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, userAgent: 'Chrome/145.0.0.0 GTA6EmulatorApp/1.9', hasTouch: true, isMobile: true })
let broken = ''
page.on('pageerror', e => errors.push(e.message))
await page.route('**/*', async route => {
  const url = route.request().url(), name = url.slice(origin.length)
  requests.push(name)
  if (!url.startsWith(origin) || !files.has(name)) { errors.push(url); return route.abort() }
  if (broken === name) return route.fulfill({ status: 503, body: 'unavailable' })
  const data = files.get(name)
  const contentType = { wasm: 'application/wasm', js: 'text/javascript', html: 'text/html', css: 'text/css', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png', mp4: 'video/mp4', woff2: 'font/woff2' }[name.split('.').pop()]
  const range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/)
  if (!range) return route.fulfill({ body: data, contentType })
  const low = Number(range[1]), high = Math.min(data.length - 1, Number(range[2] || data.length - 1))
  return route.fulfill({ status: 206, headers: { 'Content-Range': `bytes ${low}-${high}/${data.length}`, 'Accept-Ranges': 'bytes' }, body: data.subarray(low, high + 1), contentType })
})
await page.addInitScript(({ legacyKey, legacy }) => {
  if (!localStorage.getItem(legacyKey)) localStorage.setItem(legacyKey, legacy)
  const real = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () { this.playbackRate = 10; return real.call(this) }
}, { legacyKey, legacy })
page.setDefaultTimeout(16000)
const button = name => page.getByRole('button', { name, exact: true })
const tap = name => button(name).click()
const screen = name => page.locator(`[data-screen="${name}"]`).waitFor()
const back = () => page.evaluate(() => window.__gtaBack())
const stored = key => page.evaluate(k => localStorage.getItem(k), key)
const shot = name => page.screenshot({ path: `${out}/${name}.png` })
let checks = 0
function pass(name) { console.log(`PASS ${++checks} ${name}`) }
try {
  await page.goto(origin + 'index.html')
  await screen('games')
  assert.equal(await stored(legacyKey), legacy)
  assert.equal(await stored(storageKey), null)
  assert(!requests.some(n => n.includes('loading')))
  assert.equal(await page.locator('a').getAttribute('href'), 'https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z')
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Play Game')
  await shot('home')
  pass('packaged Wasm boot, preserved old storage, no opening preload, real focused Home')
  await tap('Play Game'); await screen('opening')
  await page.evaluate(() => { window.retired = document.querySelector('video') })
  assert.equal(await back(), 'handled'); await screen('games')
  await page.evaluate(() => window.retired.dispatchEvent(new Event('ended')))
  await tap('Play Game'); await screen('opening'); await page.evaluate(() => window.__gtaPause())
  await tap('Resume playback'); await screen('navigation')
  assert(requests.includes('transitions/loading-page.mp4'))
  await page.getByText('Minimap & Compass (Dynamic)', { exact: true }).waitFor()
  await tap('Next choice'); await shot('navigation'); await back(); await screen('games')
  assert.equal(await stored(storageKey), null)
  pass('cancel, stale end, pause/resume, both opening clips, live draft discard')
  await tap('Game options'); await tap('Setup'); await screen('navigation')
  await page.getByText('Minimap & Compass (Dynamic)', { exact: true }).waitFor()
  await tap('Next choice'); await tap('Continue'); await screen('text')
  await tap('Next choice'); await back(); await screen('navigation'); await tap('Continue')
  await page.getByText('Medium', { exact: true }).first().waitFor()
  await tap('Next choice'); await tap('Next choice'); await tap('Continue'); await screen('subtitles')
  await tap('Next choice'); await tap('Continue'); await screen('brightness')
  await tap('Restore default'); await tap('Continue'); await screen('finish')
  await tap('Settings'); await screen('settings'); await shot('settings'); await tap('UI')
  await tap('Restore defaults'); await back(); await screen('finish'); await tap('Finish')
  await screen('games'); assert.equal(await back(), 'exit')
  assert(await stored(storageKey)); assert.equal(await stored(legacyKey), legacy)
  pass('setup stages, scoped restore, settings returns to Finish, explicit exit')
  await page.reload(); await screen('games'); await tap('Game options'); await tap('Setup')
  await page.getByText('Minimap Always On', { exact: true }).waitFor()
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full') } })
  await tap('Previous choice'); await tap('Continue'); await tap('Retry'); await tap('Use for this session')
  await screen('text'); await back(); await back(); await screen('games')
  pass('cold restore and failed writes with retry and session-only choice')
  await page.reload(); await screen('games'); await tap('Search')
  await page.getByRole('searchbox').fill('zzz'); await page.getByText('No matches').waitFor(); await back()
  await tap('Local players'); await page.getByRole('textbox').fill('Anandha'); await tap('Add player'); await back()
  await tap('Media'); await tap('Opening'); await screen('player')
  await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0)
  await page.evaluate(() => window.__gtaPause())
  await tap('Resume playback')
  await page.waitForFunction(() => !document.querySelector('video').paused)
  await page.waitForFunction(() => document.querySelector('video')?.duration > 20)
  await page.waitForFunction(() => document.querySelector('video')?.ended)
  await back(); await screen('media'); await tap('Games')
  await tap('Artwork view'); await screen('artwork'); await back(); await screen('games')
  pass('search, profile roster, media and artwork')
  for (const [width,height] of [[640,320],[1280,751],[915,412]]) {
    await page.setViewportSize({width,height}); await shot(`home-${width}`)
    const obscured = await page.locator('button, a').evaluateAll(nodes => nodes.filter(el => {
      const r = el.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }).map(el => el.outerHTML.slice(0,100)))
    assert.deepEqual(obscured, [])
  }
  pass('all Home targets reachable at three landscape sizes')
  await page.evaluate(k => localStorage.setItem(k, '{bad'), storageKey)
  broken = 'ps5-startup.mp4'; await page.reload(); await screen('startup-error')
  broken = ''; await tap('Retry startup'); await screen('games'); await tap('Game options'); await tap('Setup'); await tap('Use for this session')
  assert.equal(await stored(storageKey), '{bad')
  broken = 'console.wasm'; await page.reload(); await page.getByText('Console unavailable').waitFor()
  assert.equal(await button('Play Game').count(), 0)
  assert.deepEqual(errors, [])
  pass('startup recovery, corrupt data preserved and missing Wasm fails closed')
} finally { await browser.close() }
