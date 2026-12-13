import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

// Independent acceptance checks: no application constants, HTTP listener, or live profile requests.
// The default hash identifies the user-confirmed original, not the candidate APK.
// Run: APK_PATH=<candidate.apk> node scripts/check-startup.mjs
// STARTUP_ASSET overrides automatic detection when more than one additional MP4 is bundled.
const FOLLOW_URL = 'https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z'
const FOLLOW_NAME = 'Instagram profile for anandha.apk (opens another app)'
const ORIGIN = 'https://appassets.androidplatform.net'
const apk = resolve(process.env.APK_PATH || 'public/ps5-emulator.apk')
const apkBytes = await readFile(apk)
const sha256 = createHash('sha256').update(apkBytes).digest('hex')
const expectedStartupHash = process.env.STARTUP_SHA256 || 'f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9'
const filter = process.env.AUDIT_FILTER
let out
if (process.env.AUDIT_OUT) {
  out = resolve(process.env.AUDIT_OUT)
  await mkdir(out, { recursive: true })
  assert.equal((await readdir(out)).length, 0, 'AUDIT_OUT must be fresh; do not overwrite previous evidence')
} else {
  await mkdir('/tmp/opencode', { recursive: true })
  out = await mkdtemp('/tmp/opencode/gta6-startup-audit-')
}
const raw = execFileSync('python3', ['-c', `import base64,io,json,sys,zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
 print(json.dumps({n[11:]:base64.b64encode(z.read(n)).decode() for n in z.namelist() if n.startswith('assets/www/') and not n.endswith('/')}))`], {
  input: apkBytes,
  maxBuffer: Math.max(64 * 1024 * 1024, apkBytes.length * 2 + 16 * 1024 * 1024),
})
const files = Object.fromEntries(Object.entries(JSON.parse(raw)).map(([name, data]) => [name, Buffer.from(data, 'base64')]))
const startupCandidates = Object.keys(files).filter(name => name.endsWith('.mp4') && name !== 'gta6-opening.mp4')
const startupAsset = process.env.STARTUP_ASSET || (startupCandidates.length === 1 ? startupCandidates[0] : 'ps5-startup.mp4')
const gameMedia = path => path.endsWith('.mp4') && path !== startupAsset
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')('playwright')
// Model the native wrapper's media-gesture policy; denial is injected explicitly in its own case.
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const results = []
const observations = []
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', webmanifest: 'application/manifest+json' }
const boot = page => page.locator('section[data-phase="startup"]')
const bootVideo = page => page.locator('video[data-player="startup"]')
const home = page => page.locator('[data-scene="home"][data-status="paused"]')
const bootStatus = (page, value) => page.locator(`section[data-phase="startup"][data-status="${value}"]`).waitFor()
const waitHome = page => home(page).waitFor({ timeout: 15000 })
const settlePaint = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))

async function test(name, run) {
  if (filter && !name.includes(filter)) return
  const start = Date.now()
  try {
    await run()
    results.push({ name, status: 'PASS', ms: Date.now() - start })
    console.log(`PASS ${name}`)
  } catch (error) {
    results.push({ name, status: 'FAIL', ms: Date.now() - start, error: error.stack })
    console.error(`FAIL ${name}: ${error.message}`)
  }
}

async function usingApp(options, run) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }, deviceScaleFactor: options.dpr || 1,
    serviceWorkers: 'block', hasTouch: !!options.touch, isMobile: !!options.touch,
    ...(options.native === false ? {} : { userAgent: 'Mozilla/5.0 Chrome/145.0.0.0 GTA6EmulatorApp/1.8' }),
  })
  const errors = [], external = [], profiles = [], requests = []
  let mediaMode = options.mediaMode
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)))
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== ORIGIN) {
      if (options.profile && url.href === FOLLOW_URL) {
        profiles.push({ url: url.href, navigation: route.request().isNavigationRequest() })
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Offline profile interception</title>' })
      }
      external.push(url.href)
      return route.abort()
    }
    const path = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html'
    requests.push(path)
    let body = files[path]
    if (path === startupAsset) {
      if (mediaMode === 'http-error') return route.fulfill({ status: 503, body: 'Injected startup read failure' })
      if (mediaMode === 'empty') body = Buffer.alloc(0)
      if (mediaMode === 'corrupt') body = Buffer.from('Injected invalid startup MP4')
    }
    if (!body) return route.fulfill({ status: 404, body: 'Not found' })
    const contentType = mime[path.split('.').at(-1)] || 'application/octet-stream'
    const headers = { 'Accept-Ranges': 'bytes' }
    const range = route.request().headers().range
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range)
      assert(match, `Unsupported test request Range: ${range}`)
      const start = Number(match[1]), end = match[2] ? Math.min(Number(match[2]), body.length - 1) : body.length - 1
      if (start > end) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${body.length}` }, body: '' })
      return route.fulfill({ status: 206, contentType, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${body.length}` }, body: body.subarray(start, end + 1) })
    }
    return route.fulfill({ status: 200, contentType, headers, body })
  })
  await context.addInitScript(({ startupAsset, options }) => {
    // Playwright also initializes about:blank, where localStorage is forbidden.
    if (location.origin !== 'https://appassets.androidplatform.net') return
    const audit = window.__startupAudit = { bootPlays: [], gamePlays: [], bootFetches: 0, gameFetches: 0, aborts: 0, bootMounts: 0, homeMounts: 0, states: [], events: [], chronology: [] }
    window.__startupPlayMode = options.playMode
    const seenBoot = new WeakSet(), seenHome = new WeakSet()
    const inspect = () => {
      for (const section of document.querySelectorAll('section[data-phase="startup"]')) {
        if (!seenBoot.has(section)) {
          seenBoot.add(section); audit.bootMounts++; audit.chronology.push('startup')
        }
        if (audit.states.at(-1) !== section.dataset.status) audit.states.push(section.dataset.status)
      }
      for (const section of document.querySelectorAll('[data-scene="home"]')) {
        if (!seenHome.has(section)) {
          seenHome.add(section); audit.homeMounts++; audit.chronology.push('home')
        }
      }
      const video = document.querySelector('video[data-player="startup"]')
      if (video) window.__detachedStartupVideo = video
    }
    new MutationObserver(inspect).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-status', 'data-phase', 'data-scene'] })
    for (const type of ['playing', 'pause', 'ended']) document.addEventListener(type, event => {
      const video = event.target
      if (!(video instanceof HTMLMediaElement)) return
      audit.events.push({ player: video.dataset.player === 'startup' ? 'startup' : 'game', type, time: video.currentTime, ended: video.ended })
      if (options.pauseOnEnded && type === 'ended' && video.dataset.player === 'startup') {
        window.__gtaPause?.()
        event.stopImmediatePropagation()
      }
      if (options.suppressEnded && type === 'ended' && video.dataset.player === 'startup') event.stopImmediatePropagation()
    }, true)
    const originalPlay = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      const startup = this.dataset.player === 'startup'
      audit[startup ? 'bootPlays' : 'gamePlays'].push({ time: this.currentTime, active: navigator.userActivation.isActive })
      if (startup) {
        if (options.rate) this.defaultPlaybackRate = this.playbackRate = options.rate
        if (window.__startupPlayMode === 'denied') return Promise.reject(new DOMException('Injected startup autoplay denial', 'NotAllowedError'))
        if (window.__startupPlayMode === 'never') { this.dispatchEvent(new Event('canplay')); return new Promise(() => {}) }
      }
      return originalPlay.call(this)
    }
    const originalFetch = window.fetch.bind(window)
    const releases = []
    window.__releaseStartupFetches = async () => Promise.all(releases.splice(0).map(release => release()))
    window.fetch = (input, init) => {
      const path = new URL(typeof input === 'string' ? input : input.url, location.href).pathname.replace(/^\//, '')
      if (path.endsWith('.mp4') && path !== startupAsset) audit.gameFetches++
      if (path !== startupAsset) return originalFetch(input, init)
      audit.bootFetches++
      if (!options.fetchMode) return originalFetch(input, init)
      const pending = body => new Promise((resolve, reject) => {
        const signal = init?.signal || input?.signal
        const abort = () => {
          audit.aborts++
          if (options.fetchMode !== 'ignore-abort') reject(new DOMException('Injected aborted startup fetch', 'AbortError'))
        }
        if (signal?.aborted) abort()
        else signal?.addEventListener('abort', abort, { once: true })
        releases.push(async () => {
          // The deliberately uncooperative operation may finish after its caller is cancelled.
          const response = await originalFetch(input, { ...init, signal: undefined })
          resolve(body ? await response.blob() : response)
        })
      })
      if (options.fetchMode === 'pending-body') return Promise.resolve({ ok: true, blob: () => pending(true) })
      return pending(false)
    }
    if (options.maxText) localStorage.setItem('gta6-emulator-system-v1', JSON.stringify({ schemaVersion: 1, setup: { navigation: 0, textSize: 3, subtitleSize: 0, brightness: 17 } }))
    if (options.storageWarning) Storage.prototype.setItem = () => { throw new DOMException('Injected storage quota', 'QuotaExceededError') }
  }, { startupAsset, options })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  if (options.clock) await page.clock.install()
  try {
    await page.goto(`${ORIGIN}/index.html`)
    await boot(page).waitFor({ timeout: 4000 })
    await run(page, { context, requests, profiles, mode: value => { mediaMode = value } })
    assert.deepEqual(errors, [], 'Uncaught page errors')
    assert.deepEqual(external, [], 'Unexpected external requests (all were aborted, never sent)')
    const states = await page.evaluate(() => window.__startupAudit.states)
    assert(states.every(state => ['loading', 'playing', 'paused', 'error'].includes(state)), `Unexpected startup states: ${states}`)
  } catch (error) {
    const state = await page.evaluate(() => ({
      startup: document.querySelector('[data-phase="startup"]')?.dataset,
      scene: document.querySelector('[data-scene]')?.dataset,
      videos: [...document.querySelectorAll('video')].map(v => ({ player: v.dataset.player, time: v.currentTime, paused: v.paused, ready: v.readyState, error: v.error?.message })),
      audit: window.__startupAudit,
    })).catch(() => ({}))
    error.message += `\nState: ${JSON.stringify(state)}`
    await page.screenshot({ path: `${out}/failure-${observations.length + 1}.png` }).catch(() => {})
    throw error
  } finally {
    observations.push({ options, requests, profiles, errors, external, audit: await page.evaluate(() => window.__startupAudit).catch(() => null) })
    await context.close()
  }
}

async function assertNoReplay(page) {
  await settlePaint(page)
  assert.equal(await boot(page).count(), 0, 'Startup must be unmounted after home')
  const audit = await page.evaluate(() => window.__startupAudit)
  assert.equal(audit.homeMounts, 1, 'Home must mount exactly once')
  assert.equal(audit.bootMounts, 1, 'Startup must not remount in this app load')
}

async function finishToHome(page) {
  assert.equal(await page.evaluate(() => window.__gtaBack?.()), 'handled', 'Startup Back must be handled, not Activity exit')
  await waitHome(page)
  await assertNoReplay(page)
}

async function lateStartupEvents(page) {
  await page.evaluate(() => {
    const v = window.__detachedStartupVideo
    if (v) for (const type of ['canplay', 'loadeddata', 'playing', 'ended', 'error']) v.dispatchEvent(new Event(type))
  })
}

try {
  await test('cold startup uses the supplied local clip, precedes home, and naturally ends exactly once', () => usingApp({}, async (page, { requests }) => {
    assert(expectedStartupHash && /^[a-f0-9]{64}$/.test(expectedStartupHash), 'Provide independently confirmed STARTUP_SHA256 for the supplied PS5 clip')
    assert(files[startupAsset], `Startup asset missing from APK: ${startupAsset}`)
    assert.equal(createHash('sha256').update(files[startupAsset]).digest('hex'), expectedStartupHash, 'Bundled startup must equal the confirmed original bytes')
    assert.equal(await page.locator('[data-scene]').count(), 0, 'OpeningScreen must not mount underneath startup')
    const video = bootVideo(page)
    assert.equal(await video.count(), 1)
    assert.equal(await video.getAttribute('poster'), null)
    assert.equal(await video.evaluate(v => v.controls), false)
    assert.equal(await page.getByRole('button', { name: /skip/i }).count(), 0, 'No Skip overlay is permitted')
    await bootStatus(page, 'playing')
    const metadata = await video.evaluate(v => ({ duration: v.duration, rate: v.playbackRate, width: v.videoWidth, height: v.videoHeight }))
    assert(Math.abs(metadata.duration - 7.549) < 0.03, JSON.stringify(metadata))
    assert.equal(metadata.rate, 1, 'The natural-end case must run at normal speed')
    assert.equal(metadata.width, 1280, 'Latest supplied startup retains its decoded width')
    assert.equal(metadata.height, 720, 'Latest supplied startup retains its decoded height')
    assert(!requests.some(gameMedia), 'Do not fetch any game transition or recording before startup finishes')
    await waitHome(page)
    const audit = await page.evaluate(() => window.__startupAudit)
    assert.deepEqual(audit.chronology, ['startup', 'home'])
    assert(audit.events.some(event => event.player === 'startup' && event.type === 'ended' && event.ended), 'Observe a real natural ended event')
    assert.equal(audit.gamePlays.length, 0)
    assert.equal(audit.gameFetches, 0, 'Native JPEG home must still be independent of game media loading')
    const image = page.locator('.recording-home')
    await image.waitFor()
    await image.evaluate(el => el.decode())
    assert(await image.evaluate(el => el.complete && el.naturalWidth === 1280 && el.naturalHeight === 751))
    await lateStartupEvents(page)
    await page.evaluate(() => { window.__gtaPause?.(); window.__gtaResume?.() })
    await assertNoReplay(page)
    assert(await page.evaluate(() => !window.__detachedStartupVideo || window.__detachedStartupVideo.paused))
    await page.screenshot({ path: `${out}/natural-home.png` })
  }))

  await test('late ended while startup has no source cannot bypass loading', () => usingApp({ fetchMode: 'ignore-abort', clock: true }, async page => {
    await page.waitForFunction(() => window.__startupAudit.bootFetches > 0)
    await bootVideo(page).evaluate(v => v.dispatchEvent(new Event('ended')))
    await page.clock.runFor(500)
    await bootStatus(page, 'loading')
    assert.equal(await page.locator('[data-scene]').count(), 0)
    assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), 0)
    await finishToHome(page)
    await page.evaluate(() => window.__releaseStartupFetches())
    await assertNoReplay(page)
  }))

  await test('near-end timestamp and a stale ended event cannot cut the final startup frames', () => usingApp({ clock: true }, async page => {
    await bootStatus(page, 'playing')
    await bootVideo(page).evaluate(v => {
      v.addEventListener('pause', event => event.stopImmediatePropagation(), true)
      v.pause()
      Object.defineProperty(v, 'paused', { configurable: true, value: false })
      Object.defineProperty(v, 'currentTime', { configurable: true, value: v.duration - 0.01 })
      v.dispatchEvent(new Event('ended'))
    })
    await page.clock.runFor(500)
    await bootStatus(page, 'playing')
    assert.equal(await page.locator('[data-scene]').count(), 0, 'Do not treat duration minus 30 ms as completion')
    await bootVideo(page).evaluate(v => { delete v.paused; delete v.currentTime })
    await finishToHome(page)
  }))

  await test('missing ended delivery still completes from genuine finished-media facts', () => usingApp({ suppressEnded: true }, async page => {
    await bootStatus(page, 'playing')
    await waitHome(page)
    assert(await page.evaluate(() => window.__startupAudit.events.some(event => event.player === 'startup' && event.type === 'ended' && event.ended)), 'Exercise real natural end while withholding its component handler')
    await assertNoReplay(page)
    assert.equal(await page.evaluate(() => window.__startupAudit.gamePlays.length), 0)
  }))

  await test('pause at natural end recovers without replaying the startup on Resume', () => usingApp({ pauseOnEnded: true }, async page => {
    await bootStatus(page, 'playing')
    await page.locator('section[data-phase="startup"][data-status="paused"]').waitFor({ timeout: 15000 })
    const calls = await page.evaluate(() => window.__startupAudit.bootPlays.length)
    assert.equal(calls, 1)
    await page.getByRole('button', { name: 'Resume startup', exact: true }).click()
    await waitHome(page)
    assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), calls, 'Resume at actual end must not replay the whole intro')
    await assertNoReplay(page)
  }))

  await test('decoder error received while hidden pauses startup without a false failure', () => usingApp({ clock: true }, async page => {
    await bootStatus(page, 'playing')
    await bootVideo(page).evaluate(v => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      Object.defineProperty(v, 'error', { configurable: true, value: { code: 3 } })
      v.dispatchEvent(new Event('error'))
      delete v.error
    })
    await bootStatus(page, 'paused')
    const calls = await page.evaluate(() => window.__startupAudit.bootPlays.length)
    await page.clock.runFor(25000)
    assert.equal(await page.getByRole('alert').count(), 0)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false })
      window.__gtaResume?.()
    })
    await bootStatus(page, 'paused')
    assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), calls)
    await page.getByRole('button', { name: 'Continue to home', exact: true }).click()
    await waitHome(page)
    await assertNoReplay(page)
  }))

  for (const action of ['native Back', 'Escape']) {
    await test(`${action} during pending startup cancels and ignores late fetch completion`, () => usingApp({ fetchMode: 'ignore-abort' }, async page => {
      await page.waitForFunction(() => window.__startupAudit.bootFetches > 0)
      assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), 0)
      if (action === 'native Back') await finishToHome(page)
      else { await page.keyboard.press('Escape'); await waitHome(page) }
      assert(await page.evaluate(() => window.__startupAudit.aborts > 0), 'Abort pending startup work')
      await page.evaluate(() => window.__releaseStartupFetches())
      await lateStartupEvents(page)
      await assertNoReplay(page)
      assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), 0, 'Late startup bytes must not autoplay')
      assert.equal(await page.evaluate(() => window.__gtaBack?.()), 'exit', 'Home now owns Back')
      await page.getByRole('button', { name: 'Play Game', exact: true }).click()
      await page.waitForFunction(() => window.__startupAudit.gamePlays.length === 1)
      assert.equal(await boot(page).count(), 0)
      assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), 0)
      await page.evaluate(() => window.__gtaBack?.())
      await waitHome(page)
    }))
  }

  await test('autoplay denial waits for actual Play startup activation without replaying home input', () => usingApp({ native: false, playMode: 'denied', clock: true }, async page => {
    const play = page.getByRole('button', { name: 'Play startup', exact: true })
    await play.waitFor()
    await bootStatus(page, 'paused')
    const before = await page.evaluate(() => window.__startupAudit.bootPlays.length)
    assert(before > 0, 'Exercise an attempted autoplay denial')
    await page.clock.runFor(2000)
    assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), before, 'Autoplay denial must not retry itself')
    assert(await bootVideo(page).evaluate(v => v.paused))
    await page.evaluate(() => { window.__startupPlayMode = undefined })
    await play.focus()
    await page.keyboard.press('Enter')
    await bootStatus(page, 'playing')
    const audit = await page.evaluate(() => window.__startupAudit)
    assert.equal(audit.bootPlays.length, before + 1)
    assert(audit.bootPlays.at(-1).active, 'The successful retry must follow a real user activation')
    assert.equal(audit.gamePlays.length, 0)
    await finishToHome(page)
    assert.equal(await page.evaluate(() => window.__startupAudit.gamePlays.length), 0)
  }))

  for (const recover of ['Resume startup', 'Continue to home']) {
    await test(`background startup stays paused on foreground and ${recover} works`, () => usingApp({ clock: true }, async page => {
      await bootStatus(page, 'playing')
      await page.evaluate(() => {
        window.__gtaPause?.()
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await bootStatus(page, 'paused')
      const before = await bootVideo(page).evaluate(v => ({ time: v.currentTime, paused: v.paused }))
      assert(before.paused)
      const calls = await page.evaluate(() => window.__startupAudit.bootPlays.length)
      await page.clock.runFor(25000)
      assert.equal(await page.getByRole('alert').count(), 0, 'Hidden time must not exhaust the active foreground watchdog')
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: false })
        document.dispatchEvent(new Event('visibilitychange'))
        window.__gtaPause?.(); window.__gtaResume?.(); window.__gtaResume?.()
      })
      await bootStatus(page, 'paused')
      assert(await bootVideo(page).evaluate(v => v.paused))
      assert(Math.abs(await bootVideo(page).evaluate(v => v.currentTime) - before.time) < 0.1)
      assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), calls, 'Foreground must not autoplay')
      await page.getByRole('button', { name: 'Resume startup', exact: true }).waitFor()
      await page.getByRole('button', { name: 'Continue to home', exact: true }).waitFor()
      await page.getByRole('button', { name: recover, exact: true }).click()
      if (recover === 'Resume startup') {
        await bootStatus(page, 'playing')
        assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), calls + 1)
        await finishToHome(page)
      } else {
        await waitHome(page)
        assert.equal(await page.evaluate(() => window.__startupAudit.bootPlays.length), calls)
        await assertNoReplay(page)
      }
    }))
  }

  for (const fault of ['http-error', 'empty', 'corrupt', 'pending-fetch', 'pending-body', 'never-play', 'silent-stall', 'decode-not-ready']) {
    await test(`${fault} startup is bounded and offers usable Retry startup and Continue to home`, () => usingApp({
      clock: true, mediaMode: ['http-error', 'empty', 'corrupt'].includes(fault) ? fault : undefined,
      fetchMode: fault.startsWith('pending-') ? fault : undefined, playMode: fault === 'never-play' ? 'never' : undefined,
    }, async (page, { mode }) => {
      if (fault === 'decode-not-ready') {
        await bootStatus(page, 'playing')
        await bootVideo(page).evaluate(v => { Object.defineProperty(v, 'readyState', { configurable: true, value: 1 }) })
      } else if (fault === 'silent-stall') {
        await bootStatus(page, 'playing')
        await bootVideo(page).evaluate(v => {
          for (const type of ['pause', 'waiting', 'stalled']) v.addEventListener(type, event => event.stopImmediatePropagation(), true)
          const time = v.currentTime
          v.pause()
          Object.defineProperty(v, 'paused', { configurable: true, value: false })
          Object.defineProperty(v, 'currentTime', { configurable: true, value: time })
        })
      } else if (fault === 'never-play') await page.waitForFunction(() => window.__startupAudit.bootPlays.length > 0)
      else await page.waitForFunction(() => window.__startupAudit.bootFetches > 0)
      await page.clock.runFor(22000)
      await bootStatus(page, 'error')
      await page.getByRole('button', { name: 'Retry startup', exact: true }).waitFor()
      const continueHome = page.getByRole('button', { name: 'Continue to home', exact: true })
      await continueHome.waitFor()
      assert.equal(await page.locator('[data-scene]').count(), 0)
      if (fault === 'silent-stall') await bootVideo(page).evaluate(v => { delete v.paused; delete v.currentTime })
      if (fault === 'decode-not-ready') await bootVideo(page).evaluate(v => { delete v.readyState })
      if (fault === 'http-error') {
        mode('valid')
        await page.getByRole('button', { name: 'Retry startup', exact: true }).click()
        await bootStatus(page, 'playing')
        await finishToHome(page)
      } else {
        await continueHome.click()
        await waitHome(page)
        await assertNoReplay(page)
      }
      await lateStartupEvents(page)
      await assertNoReplay(page)
      assert.equal(await page.evaluate(() => window.__startupAudit.gamePlays.length), 0)
    }))
  }

  await test('Follow is logo-first Instagram-gradient branding and text, logo and keyboard activation open only the exact profile', () => usingApp({ native: false, profile: true }, async (page, { profiles }) => {
    await finishToHome(page)
    const link = page.getByRole('link', { name: FOLLOW_NAME, exact: true })
    await link.waitFor()
    assert.equal(await page.locator('a[href*="instagram.com"]').count(), 1, 'Expose one profile link, not nested/duplicate click targets')
    assert.equal(await link.getAttribute('href'), FOLLOW_URL)
    assert.equal(await link.getAttribute('target'), '_blank')
    const rel = (await link.getAttribute('rel') || '').split(/\s+/)
    assert(rel.includes('noopener') && rel.includes('noreferrer'))
    const image = link.locator('img')
    const label = link.locator('span')
    assert.equal(await image.count(), 1)
    assert.equal(await label.innerText(), 'FOLLOW ME')
    assert(await image.isVisible() && await label.isVisible(), 'Both the supplied icon and FOLLOW ME text must be visible click targets')
    assert.equal(new URL(await image.getAttribute('src'), `${ORIGIN}/`).pathname, '/instagram-logo.png')
    await image.evaluate(el => el.decode())
    const appearance = await link.evaluate(el => {
      const image = el.querySelector('img')
      const label = el.querySelector('span')
      const style = label && getComputedStyle(label)
      return {
        logoFirst: !!image && !!label && !!(image.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING),
        background: style?.backgroundImage || '',
        backgroundClip: style?.backgroundClip || '',
        webkitBackgroundClip: style?.webkitBackgroundClip || '',
        textFill: style?.webkitTextFillColor || '',
      }
    })
    assert(appearance.logoFirst, 'Supplied Instagram logo must precede FOLLOW ME text')
    assert(/gradient\(/i.test(appearance.background), `FOLLOW ME needs an Instagram-colour gradient: ${JSON.stringify(appearance)}`)
    assert(['254, 218, 117', '250, 126, 30', '214, 41, 118', '150, 47, 191', '79, 91, 213']
      .every(stop => appearance.background.includes(stop)), 'Text gradient must use the Instagram warm-to-purple palette')
    assert(appearance.backgroundClip === 'text' || appearance.webkitBackgroundClip === 'text', 'Clip the Instagram gradient to the label glyphs')
    assert(/rgba\(0, 0, 0, 0\)|transparent/.test(appearance.textFill), 'The glyph fill must reveal the Instagram gradient')
    const before = await page.evaluate(() => ({ boot: window.__startupAudit.bootPlays.length,
      game: window.__startupAudit.gamePlays.length, gameFetches: window.__startupAudit.gameFetches }))
    for (const target of [link.locator('span'), image]) {
      const popupPromise = page.waitForEvent('popup')
      await target.click()
      const popup = await popupPromise
      await popup.waitForLoadState('domcontentloaded')
      assert.equal(popup.url(), FOLLOW_URL)
      assert.equal(await popup.evaluate(() => window.opener), null)
      await popup.close()
      await waitHome(page)
    }
    await link.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    const focus = await link.evaluate(el => ({ active: el === document.activeElement,
      visible: el.matches(':focus-visible'), outline: getComputedStyle(el).outlineStyle,
      width: getComputedStyle(el).outlineWidth }))
    assert(focus.active && focus.visible && focus.outline !== 'none' && focus.width !== '0px',
      `Link remains keyboard focusable with a visible focus indicator: ${JSON.stringify(focus)}`)
    const popupPromise = page.waitForEvent('popup')
    await page.keyboard.press('Enter')
    const popup = await popupPromise
    await popup.waitForLoadState('domcontentloaded')
    assert.equal(popup.url(), FOLLOW_URL, 'Keyboard Enter opens the same exact target')
    await popup.close()
    assert.deepEqual(profiles, Array.from({ length: 3 }, () => ({ url: FOLLOW_URL, navigation: true })),
      'Text, logo and keyboard navigations are intercepted and fulfilled locally')
    assert.deepEqual(await page.evaluate(() => ({ boot: window.__startupAudit.bootPlays.length,
      game: window.__startupAudit.gamePlays.length, gameFetches: window.__startupAudit.gameFetches })), before)
    await waitHome(page)
    await assertNoReplay(page)
  }))

  await test('Native Follow target stays in the same tab and never contacts the external profile', () => usingApp({ profile: true }, async (page, { profiles, requests }) => {
    for (const child of ['span', 'img']) {
      if (child !== 'span') {
        await page.goto(`${ORIGIN}/index.html`)
        await boot(page).waitFor({ timeout: 4000 })
        await finishToHome(page)
      } else await finishToHome(page)
      const link = page.getByRole('link', { name: FOLLOW_NAME, exact: true })
      await link.waitFor()
      assert.equal(await link.getAttribute('href'), FOLLOW_URL)
      assert.equal(await link.getAttribute('target'), '_self', 'Native wrapper must request same-tab external handoff')
      const audit = await page.evaluate(() => window.__startupAudit)
      assert(audit.states.length > 0 && audit.states.every(state => ['loading', 'playing', 'paused', 'error'].includes(state)),
        'Validate app instrumentation before same-tab navigation destroys its document')
      assert.equal(audit.gameFetches, 0)
      assert.equal(audit.gamePlays.length, 0)
      await link.locator(child).click()
      await page.waitForURL(FOLLOW_URL)
      assert.equal(page.url(), FOLLOW_URL)
    }
    assert.deepEqual(profiles, Array.from({ length: 2 }, () => ({ url: FOLLOW_URL, navigation: true })),
      'Both native-UA child targets resolve only to the approved URL through local interception')
    // The external fixture has no app audit; restore the app for usingApp's postconditions.
    await page.goto(`${ORIGIN}/index.html`)
    await boot(page).waitFor({ timeout: 4000 })
    await finishToHome(page)
    assert(!requests.some(gameMedia), 'Follow activation must not request any game transition or recording')
  }))

  for (const [width, height] of [[800, 360], [1280, 720]]) {
    await test(`reserved Follow header preserves JPEG controls at ${width}x${height}, maximum text and storage warning`, () => usingApp({ maxText: true, storageWarning: true, touch: true, dpr: 2 }, async page => {
      await finishToHome(page)
      await page.setViewportSize({ width, height })
      const link = page.getByRole('link', { name: FOLLOW_NAME, exact: true })
      await link.waitFor()
      assert.match(await link.textContent(), /FOLLOW ME/)
      await page.locator('.settings-warning').waitFor()
      assert.equal(await page.locator('[data-scene="home"]').getAttribute('data-text-size'), '3')
      const geometry = await link.evaluate(el => {
        const rect = node => { const b = node.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, right: b.right, bottom: b.bottom } }
        const header = el.closest('header, [role="banner"]')
        return { link: rect(el), header: header && rect(header), frame: rect(document.querySelector('.opening-frame')), content: rect(document.querySelector('.recording-content')), warning: rect(document.querySelector('.settings-warning')) }
      })
      assert(geometry.header, 'Use a reserved semantic header, not an overlay on artwork')
      const { header, frame, content, warning } = geometry
      const intersects = (a, b) => a.x < b.right - 0.5 && a.right > b.x + 0.5 && a.y < b.bottom - 0.5 && a.bottom > b.y + 0.5
      assert(geometry.link.x >= width / 2 && geometry.link.right <= width + 1 && geometry.link.y >= 0 && geometry.link.bottom <= height)
      assert(!intersects(geometry.link, warning), 'Storage warning must not cover the Follow branding')
      assert(frame.y >= header.bottom - 1, 'Reserve header space before the console stage')
      assert(Math.abs(frame.width / frame.height - 16 / 9) < 0.001)
      assert(frame.x >= -1 && frame.right <= width + 1 && frame.bottom <= height + 1)
      const scale = Math.min(frame.width / 1280, frame.height / 751)
      assert(Math.abs(content.width - 1280 * scale) < 1 && Math.abs(content.height - 751 * scale) < 1, 'Contain the complete supplied JPEG without stretch or cropping')
      const hits = await page.evaluate(({ content, scale }) => {
        // Artwork coordinates reviewed independently; do not import the implementation rectangles.
        const probes = [['search', 940, 54], ['settings', 1010, 54], ['user', 1080, 54], ['play', 226, 602]]
        return probes.map(([expected, x, y]) => {
          const hit = document.elementFromPoint(content.x + x * scale, content.y + y * scale)
          return { expected, actual: hit?.closest('[data-control]')?.dataset.control }
        })
      }, { content, scale })
      assert(hits.every(hit => hit.actual === hit.expected), `Header input obstruction: ${JSON.stringify(hits)}`)
      const brandingHit = await link.evaluate(el => {
        const b = el.getBoundingClientRect()
        return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('a') === el
      })
      assert(brandingHit, 'The profile link itself must remain clickable')
      await page.touchscreen.tap(content.x + 1010 * scale, content.y + 54 * scale)
      await page.getByRole('status').filter({ hasText: 'Update in progress' }).waitFor()
      assert.equal(await page.evaluate(() => window.__startupAudit.gamePlays.length), 0)
      await page.screenshot({ path: `${out}/header-${width}x${height}.png` })
    }))
  }
} finally {
  await browser.close()
  await writeFile(`${out}/results.json`, JSON.stringify({ apk, sha256, startupAsset, expectedStartupHash, generated: new Date().toISOString(), filter, results, observations,
    limits: ['Chromium APK-asset routing is not Android Activity/WebView execution.', 'Profile navigation is intercepted and fulfilled locally; Instagram is never contacted.', 'Transparent icon validation belongs to the separate artifact checks.'],
  }, null, 2) + '\n')
}
assert(results.length > 0, 'No startup checks selected; verify AUDIT_FILTER')
console.log(`${results.filter(result => result.status === 'PASS').length}/${results.length} startup checks passed; evidence: ${out}`)
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1
