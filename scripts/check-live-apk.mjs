import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { checkControls } from './live-controls.mjs'
import { checkMotion } from './live-motion.mjs'
import { checkFocus, checkReducedFocus } from './live-focus.mjs'
import { checkFallback } from './live-fallback.mjs'
import { checkMigration } from './live-migration.mjs'
import { checkHome, checkHomeInsets, checkLaunchResume } from './live-home.mjs'
import { checkPad } from './live-pad.mjs'

const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')('playwright')
const task2Only = process.argv.includes('--task2-only')
const apk = process.argv.slice(2).find(arg => !arg.startsWith('--')) || 'android/app/build/outputs/apk/debug/app-debug.apk'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const out = mkdtempSync('/tmp/opencode/live-apk-')
const names = execFileSync('unzip', ['-Z1', apk], { encoding: 'utf8' }).split('\n')
const files = new Map(names.filter(n => n.startsWith('assets/www/') && !n.endsWith('/')).map(n => [n.slice(11), execFileSync('unzip', ['-p', apk, n], { maxBuffer: 80 * 1024 * 1024 })]))
console.log('Package', hash(readFileSync(apk)), 'evidence', out)
if (!task2Only) {
  assert(files.has('console.wasm'), 'APK must contain the live Rust console, not the previous recorded UI')
  assert.equal(hash(files.get('console.wasm')), hash(readFileSync('crates/console-core/target/bindgen/console_core_bg.wasm')),
    'APK must contain the processed wasm-bindgen module')
  assert(WebAssembly.validate(files.get('console.wasm')))
  const setupClips = JSON.parse(readFileSync('reviews/transitions.json')).assets
  assert.equal(setupClips.length, 13)
  for (const file of ['ps5-startup.mp4', ...setupClips.map(entry => entry.file), 'instagram-logo.png', 'gta6-logo.png']) {
    assert(files.has(file), `Missing supplied media: ${file}`)
    assert.equal(hash(files.get(file)), hash(readFileSync(`public/${file}`)), file)
  }
  assert(![...files.keys()].some(n => /gta6-home|\.apk$|^sw\.js/.test(n) || n.startsWith('gta6-opening') && n !== 'gta6-opening.mp4'))
} else {
  assert(files.has('console.wasm'), 'Bundle must contain the Rust/Wasm state machine')
  assert.equal(hash(files.get('console.wasm')), hash(readFileSync('crates/console-core/target/bindgen/console_core_bg.wasm')))
  assert(WebAssembly.validate(files.get('console.wasm')))
}
const recorded = files.get('gta6-opening.mp4')
assert(recorded, 'Bundle must include the supplied recorded setup video')
assert.equal(recorded.length, 11_022_371)
assert.equal(hash(recorded), 'b4d3e88d8e1e358a8ac19fdca6aaa018a5a21139bf10044b5401586d615e7848')
const mp4Paths = names.filter(name => name.startsWith('assets/www/') && name.endsWith('.mp4'))
assert.equal(mp4Paths.length, 15)
assert.equal(new Set(mp4Paths).size, 15)
const origin = 'https://appassets.androidplatform.net/'
// MainActivity sets setMediaPlaybackRequiresUserGesture(false).
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
// A crashed/closed page must never hang the failure path: screenshots and
// diagnostics are best-effort, and browser teardown is bounded.
const closeBrowser = async () => {
  const closed = await Promise.race([
    browser.close().then(() => true).catch(() => true),
    new Promise(resolve => setTimeout(() => resolve(false), 4000)),
  ])
  if (!closed) process.exit(process.exitCode ?? 0)
}
const errors = [], requests = []
const storageKey = 'v4time-console-v3'
const legacyKey = 'gta6-emulator-system-v1'
const legacy = JSON.stringify({ schemaVersion: 1, setup: { navigation: 1, textSize: 1, subtitleSize: 2, brightness: 18 } })
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, userAgent: 'Chrome/145.0.0.0 GTA6EmulatorApp/2.2', hasTouch: true, isMobile: true })
let broken = '', hold = '', release
page.on('pageerror', e => errors.push(e.message))
await page.route('**/*', async route => {
  const url = route.request().url(), name = url.slice(origin.length)
  requests.push(name)
  if (!url.startsWith(origin) || !files.has(name)) { errors.push(url); return route.abort() }
  if (name === hold) await new Promise(resolve => { release = resolve })
  if (broken === name) return route.fulfill({ status: 503, body: 'unavailable' })
  const data = files.get(name)
  const contentType = { wasm: 'application/wasm', js: 'text/javascript', html: 'text/html', css: 'text/css', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png', mp4: 'video/mp4', woff2: 'font/woff2' }[name.split('.').pop()]
  const range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/)
  if (!range) return route.fulfill({ body: data, contentType })
  const low = Number(range[1]), high = Math.min(data.length - 1, Number(range[2] || data.length - 1))
  return route.fulfill({ status: 206, headers: { 'Content-Range': `bytes ${low}-${high}/${data.length}`, 'Accept-Ranges': 'bytes' }, body: data.subarray(low, high + 1), contentType })
})
await page.addInitScript(({ legacyKey, legacy }) => {
  const nativeFrameCallback = HTMLVideoElement.prototype.requestVideoFrameCallback
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
    // Headless Chromium presents no frame for a paused seek, so answer paused
    // requests once the seek has finished; the app still validates real media
    // state (time, duration, dimensions) against the delivered frame. Playback
    // uses the native callback path.
    if (this.matches('[data-recorded]') && this.paused) {
      const video = this
      const deliver = () => {
        if (!video.isConnected) return
        if (video.seeking || video.readyState < 2) return setTimeout(deliver, 50)
        callback(performance.now(), { mediaTime: video.currentTime, presentedFrames: 1 })
      }
      deliver()
      return -1
    }
    return nativeFrameCallback.call(this, callback)
  }
  window.__recordedMediaLog = []
  window.__recordedFrameLog = []
  const observedFrameCallback = HTMLVideoElement.prototype.requestVideoFrameCallback
  if (observedFrameCallback) HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
    const requestedAt = this.currentTime
    window.__recordedFrameLog.push({ event:'request', requestedAt })
    return observedFrameCallback.call(this, (now, frame) => {
      window.__recordedFrameLog.push({ event:'frame', requestedAt, mediaTime:frame?.mediaTime, currentTime:this.currentTime })
      callback(now, frame)
    })
  }
  const watch = node => {
    if (!(node instanceof HTMLVideoElement) || !node.matches('[data-recorded]') || node.__recordingObserved) return
    node.__recordingObserved = true
    for (const name of ['loadstart','loadedmetadata','loadeddata','seeking','seeked','playing','timeupdate','pause','ended','error'])
      node.addEventListener(name, () => window.__recordedMediaLog.push({ event:name, time:node.currentTime,
        paused:node.paused, seeking:node.seeking, ready:node.readyState,
        phase:node.closest('.recorded-scene')?.dataset.phase, route:document.querySelector('main')?.dataset.screen,
        stage:document.querySelector('main')?.dataset.stage }), true)
  }
  new MutationObserver(records => records.flatMap(record => [...record.addedNodes]).forEach(node => {
    watch(node)
    node.querySelectorAll?.('video[data-recorded]').forEach(watch)
  }))
    .observe(document, { childList:true, subtree:true })
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem(legacyKey, legacy)
    sessionStorage.setItem('seeded', 'yes')
  }
  const real = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    if (!this.closest('[data-motion]') && !this.matches('[data-recorded]')) this.defaultPlaybackRate = this.playbackRate = 8
    return real.call(this)
  }
}, { legacyKey, legacy })
page.setDefaultTimeout(16000)
const button = name => page.getByRole('button', { name, exact: true })
const tap = name => button(name).click()
const screen = name => page.locator(`[data-screen="${name}"]`).waitFor()
const back = () => page.evaluate(() => window.__gtaBack())
const stored = key => page.evaluate(k => localStorage.getItem(k), key)
const shot = name => page.screenshot({ path: `${out}/${name}.png` })
const failureShot = async name => {
  try { await page.screenshot({ path: `${out}/${name}.png`, timeout: 3000 }) }
  catch (error) { console.error(`Failure screenshot skipped (${name}):`, error?.message || error) }
}
const idle = () => page.locator('[data-motion="0"]').waitFor()
let checks = 0
function pass(name) { console.log(`PASS ${++checks} ${name}`) }
async function blackWhileLoading(name) {
  await page.waitForRequest(req => req.url() === origin + hold)
  await page.locator('video').waitFor({ state: 'attached' })
  await shot(name)
  const overlay = await checkFollow()
  const max = await page.evaluate(async ({base64, overlay: b}) => {
    const image = new Image(), canvas = document.createElement('canvas')
    image.src = 'data:image/png;base64,' + base64
    await image.decode()
    canvas.width = image.width; canvas.height = image.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    ctx.fillStyle = '#000'
    ctx.fillRect(b.x-2, b.y-2, b.width+4, b.height+4)
    return ctx.getImageData(0, 0, image.width, image.height).data.some((v,i) => i % 4 !== 3 && v !== 0)
  }, {base64:readFileSync(`${out}/${name}.png`).toString('base64'), overlay})
  assert.equal(max, false, 'All pixels must be black while loading')
  assert.equal(await page.locator('[aria-busy=true]').count(), 1)
  hold = ''; release()
}
async function checkFollow() {
  const link = page.locator('.floating-follow')
  const bounds = await link.boundingBox()
  const { width, height } = page.viewportSize()
  assert(bounds && bounds.y <= 24 && bounds.x > width * .75 && bounds.x + bounds.width <= width &&
    bounds.height >= 64 && bounds.width >= 64, `Follow must stay in the safe top-right: ${JSON.stringify(bounds)}`)
  assert(await link.evaluate(a => { const r = a.getBoundingClientRect(); return a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) }))
  assert.equal(await link.getAttribute('href'), 'https://www.instagram.com/anandhan.apk?cnvx=Nm1vM3Zwc3JwMm0z')
  return bounds
}
if (task2Only) {
  try {
    await page.goto(origin + 'index.html')
    await screen('games')
    await checkPad(page)
    pass('recorded source, decoded holds, explicit stages and safe thumb controls')
  } catch (error) {
    await failureShot('task2-failure')
    process.exitCode = 1
    throw error
  } finally { await closeBrowser() }
} else {
try {
  hold = 'ps5-startup.mp4'
  await Promise.all([blackWhileLoading('startup-load'), page.goto(origin + 'index.html')])
  await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0)
  const intro = await page.locator('video').evaluate(v => [v.duration, v.videoWidth, v.videoHeight, v.controls])
  assert(Math.abs(intro[0] - 7.549) < .03)
  assert.deepEqual(intro.slice(1), [1280,720,false])
  await screen('games')
  assert.equal(requests.filter(n => n === 'ps5-startup.mp4').length, 1)
  assert.equal(await stored(legacyKey), legacy)
  assert.equal(await stored(storageKey), null)
  assert(!requests.some(n => n.includes('loading')))
  await checkFollow()
  assert.equal(await button('Artwork view').count(), 0)
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Play Game')
  await shot('home')
  pass('packaged Wasm boot, preserved old storage, no opening preload, real focused Home')
  await checkHome(page, shot)
  assert(!requests.some(n => n.includes('loading')), 'Browsing or cancelling must not preload an opening')
  pass('Home reference geometry, game row order, touch, directional focus, Back and launch motion')
  await tap('Play Game'); await screen('connecting'); await checkFollow()
  await page.locator('.launch-notice').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
  await shot('connection')
  assert.match(await page.getByRole('status').innerText(), /nearest server/i)
  await page.evaluate(() => window.__gtaPause()); await button('Resume launch').waitFor()
  await tap('Resume launch')
  await back(); await screen('games'); assert(!requests.some(n => n.includes('loading')))
  hold = 'transitions/loading.mp4'
  await Promise.all([blackWhileLoading('opening-load'), button('Play Game').tap()]); await screen('opening')
  await page.evaluate(() => { window.retired = document.querySelector('video') })
  assert.equal(await back(), 'handled'); await screen('games')
  await page.evaluate(() => { for (const event of ['ended','error']) window.retired.dispatchEvent(new Event(event)) })
  broken = 'transitions/loading.mp4'
  await tap('Play Game'); await screen('opening-error')
  assert.match(await page.getByRole('alert').innerText(), /home/i)
  await tap('Start from beginning'); await screen('games')
  await tap('Play Game'); await screen('opening-error'); broken = ''; await tap('Retry playback')
  await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0)
  await checkFollow(); await shot('playing')
  const frame = await page.locator('video').evaluate(v => {
    const b = v.getBoundingClientRect()
    return [b.x + b.width/2, b.y + b.height/2, Math.min(b.width * 9/16, b.height), getComputedStyle(v).objectFit]
  })
  assert.deepEqual(frame, [422,195,390,'contain'])
  for (const [width,height,left,right] of [[844,390,34,0],[844,390,0,34],[640,320,0,0],[800,450,0,0]]) {
    await page.setViewportSize({width,height})
    await page.evaluate(([l,r]) => {
      document.documentElement.style.setProperty('--native-left',`${l}px`)
      document.documentElement.style.setProperty('--native-right',`${r}px`)
    },[left,right])
    const b = await page.locator('video').boundingBox()
    assert.deepEqual([b.x+b.width/2,b.y+b.height/2,b.width,b.height],[width/2,height/2,width,height])
    const f = await checkFollow()
    assert(f.x+f.width <= width-right)
  }
  await page.setViewportSize({width:844,height:390})
  await back(); await screen('games')
  await tap('Play Game'); await screen('opening'); await page.evaluate(() => window.__gtaPause())
  hold = 'transitions/loading-page.mp4'
  await Promise.all([page.waitForRequest(req => req.url() === origin + hold), tap('Resume playback')])
  await shot('handoff')
  const visibleFrame = await page.evaluate(async data => {
    const image = new Image(), frame = document.createElement('canvas')
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    frame.width = 64; frame.height = 36
    const ctx = frame.getContext('2d')
    ctx.drawImage(image, 0, 0, 64, 36)
    return ctx.getImageData(12, 8, 40, 20).data.filter((v,i) => i % 4 !== 3 && v > 5).length
  }, readFileSync(`${out}/handoff.png`).toString('base64'))
  assert(visibleFrame > 100, 'Keep the last artwork frame over the join while reading clip two')
  hold = ''; release()
  await screen('navigation')
  assert(requests.includes('transitions/loading-page.mp4'))
  await page.getByText('Minimap & Compass (Dynamic)', { exact: true }).waitFor()
  await tap('Next choice'); await idle(); await shot('navigation'); await back(); await screen('games')
  assert.equal(await stored(storageKey), null)
  pass('cancel, stale end, pause/resume, both opening clips, live draft discard')
  await tap('Game options'); await tap('Setup'); await screen('navigation')
  await page.getByText('Minimap & Compass (Dynamic)', { exact: true }).waitFor()
  await tap('Next choice'); await idle()
  const box = await button('Continue').boundingBox()
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(box.x + box.width/2, box.y + box.height/2)
  assert.equal(await page.locator('main').getAttribute('data-screen'), 'text', 'Double tap must not skip Text')
  await tap('Next choice'); await idle(); await back(); await screen('navigation'); await tap('Continue')
  await page.getByText('Medium', { exact: true }).first().waitFor()
  await tap('Next choice'); await idle(); await tap('Next choice'); await idle(); await tap('Continue'); await screen('recorded')
  assert.equal(JSON.parse(await stored(storageKey)).setup.textSize, 3)
  assert.equal(await page.getByRole('button',{name:/captions/i}).count(),0,'Subtitle-size editor is absent')
  await page.setViewportSize({width:640,height:320}); await shot('recorded-brightness')
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  await tap('Restore default')
  const savedBrightness = JSON.parse(await stored(storageKey)).setup.brightness
  await page.evaluate(key => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      Storage.prototype.setItem = write
      if (name === key) throw new DOMException('Storage full', 'QuotaExceededError')
      return write.call(this, name, value)
    }
  }, storageKey)
  await tap('Continue'); await button('Retry').waitFor()
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0', 'Failed brightness save cannot advance')
  assert.equal(JSON.parse(await stored(storageKey)).setup.brightness, savedBrightness, 'Failed write retains the durable brightness')
  assert(await page.locator('video[data-recorded]').evaluate(el => el.paused && el.currentTime >= 74.56 && el.currentTime <= 74.64),
    'Failed save leaves the decoded brightness frame held')
  await tap('Retry'); await page.locator('main[data-screen="recorded"][data-stage="1"]').waitFor()
  assert.equal(JSON.parse(await stored(storageKey)).setup.brightness, 17, 'Fresh retry commits the applied brightness')
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  await tap('Continue'); await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true' &&
    Math.abs(document.querySelector('video[data-recorded]')?.currentTime - 82.415656) < .05)
  await shot('recorded-controller')
  await tap('Settings'); await screen('settings'); await shot('settings')
  await tap('UI'); await tap('Restore defaults'); await back()
  await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  await tap('Resume'); await tap('Continue'); await screen('practice')
  assert.equal(await button('Continue to Home').count(),1)
  await button('Continue to Home').click(); await screen('games')
  await screen('games'); assert.equal(await back(), 'exit')
  await page.setViewportSize({width:844,height:390})
  assert(await stored(storageKey)); assert.equal(await stored(legacyKey), legacy)
  pass('recorded stages, explicit Continue/Back, brightness save, settings return and explicit exit')
  await page.reload(); await screen('games'); await tap('Game options'); await tap('Setup')
  await page.getByText('Minimap Always On', { exact: true }).waitFor()
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full') } })
  await tap('Previous choice'); await idle(); await tap('Continue'); await tap('Retry'); await tap('Use for this session')
  await screen('text'); await idle(); await back(); await back(); await screen('games')
  pass('cold restore and failed writes with retry and session-only choice')
  await page.reload(); await screen('games'); await tap('Search')
  await page.getByRole('searchbox').fill('zzz'); await page.getByText('No matches').waitFor(); await back()
  await tap('Local players'); await page.getByRole('textbox').fill('Anandha'); await tap('Add player'); await back()
  await tap('Media'); await tap('Opening'); await screen('player')
  await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0)
  await page.evaluate(() => window.__gtaPause())
  // MainActivity reconciles a deferred pause on return, before user input.
  await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
  assert(await page.locator('video').evaluate(v => v.paused), 'Host resume must wait for the user')
  await button('Resume playback').press('Enter')
  await page.waitForFunction(() => document.querySelector('video')?.paused === false)
  await button('Close').and(page.locator(':focus')).waitFor()
  await page.waitForFunction(() => document.querySelector('video')?.duration > 20)
  await page.waitForFunction(() => document.querySelector('video')?.ended)
  await back(); await screen('media'); await tap('Games')
  await tap('Game options'); await tap('Artwork view'); await screen('artwork'); await back(); await screen('options'); await back(); await screen('games')
  pass('search, profile roster, media and artwork')
  await checkControls(page)
  await checkReducedFocus(page)
  pass('Follow artwork, roster rename/switch, search, tabs, controls, camera, reset and reduced-motion focus')
  for (const [width,height] of [[640,320],[1280,751],[915,412]]) {
    await page.setViewportSize({width,height}); await shot(`home-${width}`)
    const obscured = await page.locator('button:visible, a:visible').evaluateAll(nodes => nodes.filter(el => {
      const r = el.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }).map(el => el.outerHTML.slice(0,100)))
    assert.deepEqual(obscured, [])
    await checkFollow()
    await page.locator('.floating-follow').press('ArrowRight')
    assert(await button('Games').evaluate(el => document.activeElement === el), 'Wrap from Follow')
    await page.keyboard.press('ArrowLeft')
    assert(await page.locator('.floating-follow').evaluate(el => document.activeElement === el), 'Wrap to Follow')
  }
  pass('all Home targets reachable at three landscape sizes')
  await page.setViewportSize({width:844,height:390})
  await page.reload(); await screen('games')
  await tap('Settings'); await tap('Display'); await tap('Adjust brightness'); await page.keyboard.press('Home')
  assert.equal(await page.getByRole('slider').inputValue(), '0')
  await tap('Camera'); await tap('Pause preview')
  const indicator = page.locator('.practice-field span')
  const direction = await indicator.innerText()
  await tap('Invert vertical: Off')
  assert.equal(await indicator.innerText(), direction, 'Paused camera must not move when settings change')
  await tap('Resume preview'); assert.notEqual(await indicator.innerText(), direction)
  await back(); await tap('Game options'); await tap('Setup'); await screen('navigation'); await idle()
  await tap('Continue'); await screen('text'); await idle(); await tap('Continue'); await screen('recorded')
  await page.locator('main[data-screen="recorded"][data-stage="0"]').waitFor()
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert.equal(await page.getByRole('slider', { name:'App brightness' }).inputValue(), '0')
  await tap('Restore default')
  assert.equal(await page.locator('video[data-recorded]').evaluate(el => getComputedStyle(el).filter), 'brightness(1)',
    'Restore default must map the saved zero brightness to full brightness exactly once')
  await tap('Continue'); await page.locator('main[data-screen="recorded"][data-stage="1"]').waitFor()
  assert.equal(JSON.parse(await stored(storageKey)).setup.brightness, 17)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  await tap('Continue'); await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  await tap('Continue'); await screen('practice'); await button('Continue to Home').click(); await screen('games')
  pass('paused camera and recorded app-brightness restore/save path')
  await page.evaluate(k => localStorage.setItem(k, '{bad'), storageKey)
  broken = 'ps5-startup.mp4'; await page.reload(); await screen('startup-error')
  broken = ''; await tap('Retry startup'); await screen('games'); await tap('Game options'); await tap('Setup'); await tap('Use for this session')
  await screen('text')
  assert.match(await page.getByRole('status').innerText(), /applied/i)
  assert.equal(await stored(storageKey), '{bad')
  await page.evaluate(() => localStorage.clear())
  await page.setViewportSize({ width:1280, height:720 })
  await page.reload(); await screen('games')
  await checkMotion(page, shot)
  pass('all 11 supplied motions at normal speed, end frames, host suspension and cancellation')
  await checkFocus(page, shot)
  await tap('Games'); await checkHomeInsets(page, shot, 'xl')
  // Simulate a missing size container in Chromium. This is a layout fallback
  // check, not a claim about a specific Android WebView version.
  const fallback = await page.addStyleTag({ content: '.hub {container-type:normal !important}' })
  assert.equal(await page.locator('.hub').evaluate(el => getComputedStyle(el).containerType), 'normal')
  await checkHomeInsets(page, shot, 'xl-fallback')
  await fallback.evaluate(el => el.remove())
  pass('keyboard focus, restored selection, session-only controls and XL Home with combined insets')
  await page.setViewportSize({width:844, height:390})
  await page.evaluate(() => localStorage.clear()); await page.reload(); await screen('games')
  await checkMigration(page)
  pass('settings and local player upgrades, unreadable profiles, failed favorite and avatar saves')
  await page.evaluate(() => localStorage.clear()); await page.reload(); await screen('games')
  await checkFallback(page, shot)
  pass('advancing playback without playing event and delayed setup frame fallback')
  await checkPad(page)
  pass('dedicated Task 2 recorded, pad ownership, lifecycle and input regressions')
  hold = 'console.wasm'
  const reload = page.reload()
  await page.waitForRequest(req => req.url() === origin + hold)
  await page.locator('.floating-follow').waitFor(); await checkFollow()
  broken = hold; hold = ''; release()
  await reload; await page.getByText('Console unavailable').waitFor(); await checkFollow()
  assert.equal(await button('Play Game').count(), 0)
  assert.deepEqual(errors, [])
  pass('startup recovery, corrupt data preserved and missing Wasm fails closed')
  broken = ''
  await tap('Reload console'); await screen('games'); await checkLaunchResume(page)
  assert.deepEqual(errors, [])
  pass('active launch time and keyboard focus survive repeated host suspension')
} catch (error) {
  await failureShot('failure')
  try {
    console.error('Page at failure', await page.evaluate(() => {
      const v = document.querySelector('video')
      return { screen: document.querySelector('main')?.dataset.screen, visible: document.visibilityState,
        phase: v?.parentNode.dataset.phase, time: v?.currentTime, duration: v?.duration, paused: v?.paused,
        ended: v?.ended, state: v?.readyState, error: v?.error?.message, text: document.body.innerText.slice(0, 350) }
      }), { errors, requests: requests.slice(-8) })
      console.error('Recorded media events', await page.evaluate(() => window.__recordedMediaLog?.slice(-80)))
      console.error('Decoded frame callbacks', await page.evaluate(() => window.__recordedFrameLog?.slice(-40)))
  } catch (pageError) {
    console.error('Page state unavailable at failure:', pageError?.message || pageError, { errors, requests: requests.slice(-8) })
  }
  process.exitCode = 1
  throw error
} finally { await closeBrowser() }
}
