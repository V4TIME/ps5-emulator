import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { HOME_CONTROLS, HOME_SIZE, SCENES, sceneControls } from '../src/system/recording.js'

// No HTTP server or additional app dependencies: exercise the files inside the APK.
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')('playwright')
const apk = resolve(process.env.APK_PATH || 'public/ps5-emulator.apk')
const out = process.env.AUDIT_OUT || '/tmp/opencode/gta6-final-audit'
const group = process.env.AUDIT_GROUP || 'all'
const filter = process.env.AUDIT_FILTER
assert(['all', 'flow', 'regression', 'edge', 'realtime', 'audit'].includes(group), `Unknown AUDIT_GROUP: ${group}`)
const sha256 = createHash('sha256').update(await readFile(apk)).digest('hex')
await mkdir(out, { recursive: true })
const entries = execFileSync('python3', ['-c', `import zipfile,json,base64,sys
with zipfile.ZipFile(sys.argv[1]) as z:
 print(json.dumps({n[11:]:base64.b64encode(z.read(n)).decode() for n in z.namelist() if n.startswith('assets/www/') and not n.endswith('/')}))`, apk], { maxBuffer: 64 * 1024 * 1024 })
const files = Object.fromEntries(Object.entries(JSON.parse(entries)).map(([name, data]) => [name, Buffer.from(data, 'base64')]))
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp4: 'video/mp4', jpg: 'image/jpeg', woff2: 'font/woff2', png: 'image/png', webp: 'image/webp', webmanifest: 'application/manifest+json' }
const browser = await chromium.launch()
const results = []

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
  const context = await browser.newContext({ viewport: { width: 1280, height: 751 }, serviceWorkers: 'block', hasTouch: !!options.touch, isMobile: !!options.touch,
    ...(options.native === false ? {} : { userAgent: 'Mozilla/5.0 Chrome/145.0.0.0 GTA6EmulatorApp/1.6' }) })
  const external = [], errors = [], media = []
  let mediaMode = options.mediaMode
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'appassets.androidplatform.net') { external.push(url.href); return route.abort() }
    const path = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html'
    let body = files[path]
    if (path.endsWith('.mp4')) {
      media.push(path)
      if (mediaMode === 'http-error') return route.fulfill({ status: 503, body: 'Test failure' })
      if (mediaMode === 'empty') body = Buffer.alloc(0)
      if (mediaMode === 'corrupt') body = Buffer.from('This is not an MP4')
    }
    if (!body) return route.fulfill({ status: 404, body: 'Not found' })
    const contentType = mime[path.split('.').at(-1)] || 'application/octet-stream'
    const range = route.request().headers().range
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range)
      assert(match, range)
      const start = Number(match[1]), end = match[2] ? Math.min(Number(match[2]), body.length - 1) : body.length - 1
      if (start > end) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${body.length}` }, body: '' })
      return route.fulfill({ status: 206, contentType, headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${body.length}` }, body: body.subarray(start, end + 1) })
    }
    return route.fulfill({ status: 200, contentType, headers: { 'Accept-Ranges': 'bytes' }, body })
  })
  await context.addInitScript(({ playMode, fetchMode, fallback, storage }) => {
    window.__audit = { playCalls: 0, fetchCalls: 0, aborted: 0, created: 0, revoked: 0, notifications: 0 }
    const timeout = window.setTimeout.bind(window)
    window.setTimeout = (callback, delay, ...args) => {
      if (delay === 2800) window.__audit.notifications++
      return timeout(callback, delay, ...args)
    }
    const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL)
    URL.createObjectURL = value => { window.__audit.created++; return create(value) }
    URL.revokeObjectURL = value => { window.__audit.revoked++; return revoke(value) }
    const fetch = window.fetch.bind(window)
    window.fetch = (input, init) => {
      if (!String(input).endsWith('.mp4')) return fetch(input, init)
      window.__audit.fetchCalls++
      const pending = () => new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          window.__audit.aborted++
          if (fetchMode !== 'ignore-abort') reject(new DOMException('Cancelled test operation', 'AbortError'))
        }, { once: true })
        window.__releaseFetch = async () => resolve(await fetch(input))
      })
      if (fetchMode === 'pending-fetch' || fetchMode === 'ignore-abort') return pending()
      if (fetchMode === 'pending-body') return Promise.resolve({ ok: true, blob: pending })
      return fetch(input, init)
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      window.__audit.playCalls++
      if (window.__playMode === 'abort') return Promise.reject(new DOMException('Test interruption', 'AbortError'))
      if (window.__playMode === 'denied') return Promise.reject(new DOMException('Test autoplay policy', 'NotAllowedError'))
      if (window.__playMode === 'never') { this.dispatchEvent(new Event('canplay')); return new Promise(() => {}) }
      return play.call(this)
    }
    window.__playMode = playMode
    if (fallback) {
      HTMLVideoElement.prototype.requestVideoFrameCallback = undefined
      HTMLVideoElement.prototype.cancelVideoFrameCallback = undefined
    }
    if (storage === 'blocked') {
      Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new DOMException('Test storage blocked', 'SecurityError') }
    } else if (storage === 'corrupt') {
      localStorage.setItem('gta6-emulator-system-v1', '{invalid-json')
    }
  }, options)
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto('https://appassets.androidplatform.net/index.html')
    await waitScene(page, 'home')
    await run(page, { media, mode: value => { mediaMode = value }, context })
    assert.deepEqual(errors, [], 'Uncaught page errors')
    assert.deepEqual(external, [], 'External requests')
  } catch (error) {
    const state = await page.evaluate(() => {
      const v = document.querySelector('video')
      return { scene: document.querySelector('section')?.dataset, time: v?.currentTime, paused: v?.paused, ready: v?.readyState, error: v?.error?.message, audit: window.__audit }
    }).catch(() => ({}))
    error.message += `\nState: ${JSON.stringify(state)}`
    throw error
  } finally {
    await context.close()
  }
}

const waitScene = (page, scene) => page.locator(`[data-scene="${scene}"][data-status="paused"]`).waitFor({ timeout: 15000 })
const start = page => page.getByRole('button', { name: 'Play Game', exact: true }).click()
const videoTime = page => page.locator('video').evaluate(v => v.currentTime)
async function navigation(page) {
  await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
  await start(page)
  await waitScene(page, 'navigation')
}
async function hide(page) {
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
}
async function foreground(page) {
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')) })
}
async function layout(page, scene, width, height) {
  await page.setViewportSize({ width, height })
  const [sourceWidth, sourceHeight] = scene === 0 ? HOME_SIZE : [1280, 720]
  const controls = scene === 0 ? HOME_CONTROLS : sceneControls(scene)
  const box = await page.locator('.opening-frame').boundingBox()
  const scale = Math.min(width / sourceWidth, height / sourceHeight)
  assert(Math.abs(box.width - sourceWidth * scale) < 1, JSON.stringify(box))
  assert(Math.abs(box.height - sourceHeight * scale) < 1, JSON.stringify(box))
  assert(box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1)
  for (const { id, rect: [x, y, w, h] } of controls) {
    const actual = await page.locator(`[data-control="${id}"]`).boundingBox()
    for (const [key, expected] of Object.entries({ x: box.x + x * scale, y: box.y + y * scale, width: w * scale, height: h * scale })) {
      assert(Math.abs(actual[key] - expected) < 1, `${id}.${key}: ${actual[key]} vs ${expected}`)
    }
    const hits = await page.evaluate(({ actual }) => {
      // One pixel inside avoids viewport-edge rounding and rounded CSS corners.
      const points = [[actual.x + 1, actual.y + actual.height / 2], [actual.x + actual.width - 1, actual.y + actual.height / 2],
        [actual.x + actual.width / 2, actual.y + 1], [actual.x + actual.width / 2, actual.y + actual.height - 1]]
      return points.map(([x, y]) => { const hit = document.elementFromPoint(x, y); return { x, y, control: hit?.dataset.control, tag: hit?.tagName, class: hit?.className } })
    }, { actual })
    assert(hits.every(hit => hit.control === id), `Hit boundary: ${id} at ${width}x${height}: ${JSON.stringify(hits)}`)
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight), false)
}
async function snapshot(page, name, home = false) {
  await page.mouse.move(0, 0)
  await page.evaluate(() => { document.activeElement?.blur() })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.screenshot({ path: `${out}/${name}-app.png` })
  const png = await page.evaluate(home => {
    const source = document.querySelector(home ? '.recording-home' : 'video')
    const canvas = document.createElement('canvas')
    canvas.width = home ? source.naturalWidth : source.videoWidth
    canvas.height = home ? source.naturalHeight : source.videoHeight
    canvas.getContext('2d').drawImage(source, 0, 0)
    return canvas.toDataURL('image/png').split(',')[1]
  }, home)
  await writeFile(`${out}/${name}-source.png`, Buffer.from(png, 'base64'))
  execFileSync('python3', ['-c', `from PIL import Image,ImageChops
import sys
a=Image.open(sys.argv[1]).convert('RGB');b=Image.open(sys.argv[2]).convert('RGB')
assert a.size==b.size,(a.size,b.size)
assert ImageChops.difference(a,b).getbbox() is None,sys.argv[1]
if sys.argv[3]:
 original=Image.open(sys.argv[3]).convert('RGB')
 assert a.size==original.size and ImageChops.difference(a,original).getbbox() is None,'Original Lodak home pixels'`, `${out}/${name}-app.png`, `${out}/${name}-source.png`, home ? resolve('public/gta6-home.jpg') : ''])
}

try {
  if (group === 'all' || group === 'flow') {
    for (const touch of [true, false]) {
      const label = touch ? 'native-touch' : 'browser-mouse-fallback'
      await test(`${label}: complete flow, 49 controls, pixel identity, scaling, replay`, () => usingApp({ touch, native: touch, fallback: !touch }, async (page, { media }) => {
        if (touch) assert.equal(media.length, 0, 'Native home must not preload the video')
        const activate = locator => touch ? locator.tap() : locator.click()
        for (let index = 0; index < SCENES.length; index++) {
          const { id, time } = SCENES[index]
          await waitScene(page, id)
          if (index) assert(Math.abs(await videoTime(page) - time) < 0.02, `Wrong checkpoint: ${id}`)
          assert(await page.locator('video').evaluate(v => v.paused))
          await page.setViewportSize({ width: 1280, height: index === 0 ? 751 : 720 })
          await snapshot(page, `${label}-${id}`, index === 0)
          for (const [w, h] of [[800, 360], [1280, 720], [1920, 1080], [1024, 768], [390, 844]]) await layout(page, index, w, h)
          await page.setViewportSize({ width: 1280, height: index === 0 ? 751 : 720 })
          const controls = index === 0 ? HOME_CONTROLS : sceneControls(index)
          await page.locator('body').evaluate(body => { body.tabIndex = -1; body.focus() })
          for (const { id: control } of controls) {
            await page.keyboard.press('Tab')
            assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), control, `Tab order in ${id}`)
            assert(await page.locator(':focus-visible').count(), `Visible focus in ${id}`)
          }
          for (const { id: control } of controls.filter(c => c.action === 'pending')) {
            const before = await page.evaluate(() => window.__audit.notifications)
            await activate(page.locator(`[data-control="${control}"]`))
            await page.getByRole('status').filter({ hasText: 'Update in progress' }).waitFor()
            assert.equal(await page.evaluate(() => window.__audit.notifications), before + 1, `Notification refresh: ${id}/${control}`)
            assert.equal(await page.locator('section').getAttribute('data-scene'), id)
          }
          if (controls.some(c => c.action === 'pending')) await page.getByRole('status').waitFor({ state: 'hidden' })
          await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
          if (index === 1) {
            for (const [label, expected] of [['Previous navigation option', 54], ['Next navigation option', 42], ['Next navigation option', 46], ['Next navigation option', 54], ['Next navigation option', 42]]) {
              await activate(page.getByRole('button', { name: label, exact: true }))
              await waitScene(page, 'navigation')
              assert(Math.abs(await videoTime(page) - expected) < 0.02)
              await snapshot(page, `${label.replaceAll(' ', '-')}-${touch}-${expected}`)
            }
          }
          if (index < SCENES.length - 1) await activate(page.getByRole('button', { name: index === 0 ? 'Play Game' : 'Continue', exact: true }))
        }
        assert.equal(await page.locator('video[controls], .screen--final, .screen--loading, iframe').count(), 0)
        await page.locator('video').evaluate(v => v.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
        await page.getByRole('status').filter({ hasText: 'Update in progress' }).waitFor()
        await activate(page.getByRole('button', { name: 'Back', exact: true }))
        await waitScene(page, 'finish')
        await activate(page.getByRole('button', { name: 'Settings', exact: true }))
        await waitScene(page, 'settings')
        for (const expected of ['finish', 'brightness', 'subtitles', 'text', 'navigation', 'home']) {
          await page.keyboard.press('Escape')
          await waitScene(page, expected)
        }
        await navigation(page)
        if (touch) {
          assert.equal(media.length, 1, 'Replay must reuse the cached recording')
          assert((await page.locator('video').evaluate(v => v.currentSrc)).startsWith('blob:'))
          assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null)
        }
      }))
    }
  }

  if (group === 'all' || group === 'regression') {
    await test('Android Back at home allows Activity exit', () => usingApp({}, async page => {
      assert.equal(await page.evaluate(() => window.__gtaBack()), 'exit')
    }))
    await test('Escape/Backspace work on focused buttons', () => usingApp({}, async page => {
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).focus()
      await page.keyboard.press('Escape')
      await waitScene(page, 'home')
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).focus()
      await page.keyboard.press('Backspace')
      await waitScene(page, 'home')
    }))
    await test('background during initial fetch cancels without seeking or autoplay', () => usingApp({ fetchMode: 'pending-fetch' }, async page => {
      await start(page)
      await hide(page)
      await waitScene(page, 'home')
      assert.equal(await page.evaluate(() => window.__audit.aborted), 1)
      await foreground(page)
      assert.equal(await page.evaluate(() => window.__audit.playCalls), 0)
    }))
    await test('Android Back cancels loading and ignores late fetch completion', () => usingApp({ fetchMode: 'ignore-abort' }, async page => {
      await start(page)
      assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
      await waitScene(page, 'home')
      await page.evaluate(() => window.__releaseFetch())
      assert.equal(await page.evaluate(() => window.__audit.playCalls), 0)
      await waitScene(page, 'home')
    }))
    await test('unexpected AbortError leaves a usable checkpoint', () => usingApp({ playMode: 'abort' }, async page => {
      await start(page)
      await waitScene(page, 'home')
      await page.getByRole('button', { name: 'Play Game', exact: true }).waitFor()
    }))
    await test('watchdog survives canplay without actual playback', () => usingApp({ playMode: 'never' }, async page => {
      await page.clock.install()
      await start(page)
      await page.waitForFunction(() => window.__audit.playCalls === 1)
      await page.clock.runFor(21000)
      await page.getByRole('alert').waitFor()
    }))
    await test('retry discards failed Blob and fetches clean source', () => usingApp({}, async (page, { media }) => {
      await navigation(page)
      await page.locator('video').evaluate(v => {
        Object.defineProperty(v, 'error', { configurable: true, value: { code: 3, message: 'Injected decoder failure' } })
        v.dispatchEvent(new Event('error'))
        delete v.error
      })
      await page.getByRole('alert').waitFor()
      await page.getByRole('button', { name: 'Return home', exact: true }).click()
      await waitScene(page, 'home')
      await navigation(page)
      assert.equal(media.length, 2)
      assert.equal(await page.evaluate(() => window.__audit.revoked), 1)
    }))
    for (const pauseMode of ['pause-first', 'ended-only', 'native-suspend']) {
      await test(`natural end recovers the final checkpoint with missed frames (${pauseMode})`, () => usingApp({ touch: true }, async page => {
        await navigation(page)
        for (const scene of ['text', 'subtitles', 'brightness', 'finish']) {
          await page.getByRole('button', { name: 'Continue', exact: true }).tap()
          await waitScene(page, scene)
        }
        await page.locator('video').evaluate((v, pauseMode) => {
          window.__endEvents = []
          v.addEventListener('pause', event => {
            if (!v.ended) return
            window.__endEvents.push('pause')
            if (pauseMode === 'ended-only') event.stopImmediatePropagation()
            if (pauseMode === 'native-suspend') window.__gtaPause()
          }, true)
          v.addEventListener('ended', () => { window.__endEvents.push('ended') }, true)
          v.requestVideoFrameCallback = () => 0
          // Exercise real natural-end events even with the independent checkpoint poll.
          const interval = window.setInterval
          window.setInterval = (callback, delay, ...args) => delay === 100 ? 0 : interval(callback, delay, ...args)
          if (pauseMode === 'pause-first') v.playbackRate = 1
        }, pauseMode)
        await page.getByRole('button', { name: 'Continue', exact: true }).tap()
        await waitScene(page, 'settings')
        assert((await page.evaluate(() => window.__endEvents)).includes('pause'), 'Exercise a real natural-end pause, not a decoded checkpoint callback')
        if (pauseMode === 'ended-only') assert((await page.evaluate(() => window.__endEvents)).includes('ended'))
        assert(Math.abs(await videoTime(page) - 82.3) < 0.02)
        assert(await page.locator('video').evaluate(v => v.paused && !v.ended))
        await page.getByRole('button', { name: 'Back', exact: true }).tap()
        await waitScene(page, 'finish')
      }))
    }
  }

  if (group === 'all' || group === 'edge') {
    for (const mediaMode of ['http-error', 'empty', 'corrupt']) {
      await test(`${mediaMode} media recovers and retries real playback`, () => usingApp({ mediaMode }, async (page, { media, mode }) => {
        await start(page)
        await page.getByRole('alert').waitFor()
        mode('valid')
        await page.getByRole('button', { name: 'Return home', exact: true }).click()
        await waitScene(page, 'home')
        await navigation(page)
        assert.equal(media.length, 2)
      }))
    }
    for (const fetchMode of ['pending-fetch', 'pending-body']) {
      await test(`${fetchMode} times out and Back recovers`, () => usingApp({ fetchMode }, async page => {
        await page.clock.install()
        await start(page)
        await page.waitForFunction(() => window.__audit.fetchCalls === 1)
        await page.clock.runFor(21000)
        await page.getByRole('alert').waitFor()
        assert.equal(await page.evaluate(() => window.__audit.aborted), 1)
        assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
        await waitScene(page, 'home')
        assert.equal(await page.evaluate(() => window.__gtaBack()), 'exit')
      }))
    }
    await test('autoplay denial recovers and retry reuses valid Blob', () => usingApp({ playMode: 'denied' }, async (page, { media }) => {
      await start(page)
      await waitScene(page, 'home')
      await page.getByRole('status').filter({ hasText: 'Tap Play Game or Continue to resume' }).waitFor()
      await page.evaluate(() => { window.__playMode = undefined })
      await navigation(page)
      assert.equal(media.length, 1)
    }))
    for (const event of ['playing', 'error', 'ended']) {
      await test(`late media ${event} event cannot corrupt a newer loading operation`, () => usingApp({ playMode: 'never' }, async page => {
        await page.clock.install()
        await start(page)
        await page.waitForFunction(() => window.__audit.playCalls === 1)
        await page.locator('video').evaluate((v, event) => v.dispatchEvent(new Event(event)), event)
        assert.equal(await page.locator('section').getAttribute('data-status'), 'playing')
        await page.clock.runFor(21000)
        await page.getByRole('alert').waitFor()
      }))
    }
    await test('Android Back and visibility suspend active playback without autoresume', () => usingApp({}, async page => {
      await navigation(page)
      for (let i = 0; i < 3; i++) {
        await page.getByRole('button', { name: 'Continue', exact: true }).click()
        await page.waitForFunction(() => !document.querySelector('video').paused)
        if (i === 0) assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
        else await hide(page)
        await waitScene(page, 'navigation')
        assert(Math.abs(await videoTime(page) - 42) < 0.02)
        await foreground(page)
        assert(await page.locator('video').evaluate(v => v.paused))
      }
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await page.evaluate(() => window.__gtaPause())
      await waitScene(page, 'navigation')
    }))
    await test('stalled seek times out and late events cannot replace recovered home', () => usingApp({}, async page => {
      await navigation(page)
      await page.clock.install()
      await page.locator('video').evaluate(v => {
        v.addEventListener('seeked', e => e.stopImmediatePropagation(), true)
        Object.defineProperty(v, 'readyState', { configurable: true, value: 1 })
      })
      await page.getByRole('button', { name: 'Next navigation option', exact: true }).click()
      await page.locator('[data-status="seeking"]').waitFor()
      await page.clock.runFor(21000)
      await page.getByRole('alert').waitFor()
      await page.getByRole('button', { name: 'Return home', exact: true }).click()
      await waitScene(page, 'home')
      await page.locator('video').evaluate(v => {
        delete v.readyState
        for (const event of ['seeked', 'canplay', 'playing', 'waiting', 'error', 'ended']) v.dispatchEvent(new Event(event))
      })
      await waitScene(page, 'home')
      assert.equal(await page.getByRole('status').count(), 0)
    }))
    await test('background during seek restores a coherent checkpoint', () => usingApp({}, async page => {
      await navigation(page)
      await page.locator('[data-control="right"]').evaluate(button => {
        button.click()
        window.__wasSeeking = document.querySelector('video').seeking
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      assert(await page.evaluate(() => window.__wasSeeking))
      await waitScene(page, 'navigation')
      assert(Math.abs(await videoTime(page) - 42) < 0.02)
      await foreground(page)
      assert(await page.locator('video').evaluate(v => v.paused))
    }))
    await test('buffering after playback retains a bounded failure state', () => usingApp({}, async page => {
      await navigation(page)
      await page.clock.install()
      await page.locator('video').evaluate(v => { v.playbackRate = 0.0625 })
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await page.waitForFunction(() => !document.querySelector('video').paused)
      await page.locator('video').evaluate(v => v.dispatchEvent(new Event('waiting')))
      await page.clock.runFor(21000)
      await page.getByRole('alert').waitFor()
    }))
    await test('rapid activation cannot fetch twice or skip checkpoint', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await page.locator('[data-control="play"]').evaluate(button => { button.click(); button.click(); button.click() })
      await waitScene(page, 'navigation')
      assert.equal(await page.evaluate(() => window.__audit.fetchCalls), 1)
      assert.equal(await page.evaluate(() => window.__audit.playCalls), 1)
      await page.locator('[data-control="right"]').evaluate(button => { button.click(); button.click(); button.click() })
      await waitScene(page, 'navigation')
      assert(Math.abs(await videoTime(page) - 46) < 0.02)
      await page.locator('[data-control="continue"]').evaluate(button => { button.click(); button.click(); button.click() })
      await waitScene(page, 'text')
      assert.equal(await page.evaluate(() => window.__audit.playCalls), 2)
    }))
    await test('keyboard tab/focus, Enter, Space and repeat are predictable', () => usingApp({}, async page => {
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), HOME_CONTROLS[0].id)
      assert(await page.locator(':focus-visible').count())
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await page.keyboard.press('Enter')
      await waitScene(page, 'navigation')
      await page.getByRole('button', { name: 'Continue', exact: true }).focus()
      await page.keyboard.press('Space')
      await waitScene(page, 'text')
      await page.locator('[data-control="back"]').focus()
      await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true })))
      await waitScene(page, 'text')
      await page.keyboard.press('Escape')
      await waitScene(page, 'navigation')
    }))
    await test('every visible Back hotspot returns and Continue restores its scene', () => usingApp({ touch: true }, async page => {
      await navigation(page)
      for (let index = 2; index < SCENES.length; index++) {
        await page.getByRole('button', { name: 'Continue', exact: true }).tap()
        await waitScene(page, SCENES[index].id)
        await page.getByRole('button', { name: 'Back', exact: true }).tap()
        await waitScene(page, SCENES[index - 1].id)
        await page.getByRole('button', { name: index === 6 ? 'Settings' : 'Continue', exact: true }).tap()
        await waitScene(page, SCENES[index].id)
      }
    }))
    for (const storage of ['blocked', 'corrupt']) {
      await test(`${storage} localStorage does not break home or playback`, () => usingApp({ storage }, async page => {
        await navigation(page)
      }))
    }
    await test('fullscreen resize preserves source geometry and notification visibility', () => usingApp({}, async page => {
      await layout(page, 0, 1280, 720)
      await page.locator('.app').evaluate(el => el.requestFullscreen())
      const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
      const box = await page.locator('.opening-frame').boundingBox()
      assert(Math.abs(box.width / box.height - HOME_SIZE[0] / HOME_SIZE[1]) < 0.001)
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1)
      await page.getByRole('button', { name: 'System settings', exact: true }).click()
      const status = page.getByRole('status').filter({ hasText: 'Update in progress' })
      await status.waitFor()
      assert(await status.evaluate(el => document.fullscreenElement.contains(el)))
      await page.evaluate(() => document.exitFullscreen())
      await layout(page, 0, 1280, 720)
    }))
  }
  if (group === 'all' || group === 'audit') {
    await test('keyboard navigation arrows retain focus after changing their recorded option', () => usingApp({}, async page => {
      await navigation(page)
      const right = page.getByRole('button', { name: 'Next navigation option', exact: true })
      await right.focus()
      for (const time of [46, 54, 42]) {
        await page.keyboard.press('Enter')
        await waitScene(page, 'navigation')
        assert(Math.abs(await videoTime(page) - time) < 0.02)
        assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), 'right')
      }
    }))
    await test('synchronous Back and retry replace the playback watchdog', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await start(page)
      await page.waitForFunction(() => !document.querySelector('video').paused)
      await page.evaluate(() => {
        window.__gtaBack()
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      })
      await waitScene(page, 'navigation')
      assert(Math.abs(await videoTime(page) - 42) < 0.02)
    }))
    await test('decoder-ready seek that omits seeked eventually exposes the correct checkpoint', () => usingApp({}, async page => {
      await navigation(page)
      await page.locator('video').evaluate(v => {
        for (const type of ['seeked', 'loadeddata', 'canplay']) v.addEventListener(type, event => event.stopImmediatePropagation(), true)
      })
      await page.getByRole('button', { name: 'Next navigation option', exact: true }).click()
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return !v.seeking && v.readyState >= 2 && v.currentTime === 46
      })
      await waitScene(page, 'navigation')
      assert(Math.abs(await videoTime(page) - 46) < 0.02)
    }))
    await test('missed video-frame callbacks still stop at each recording checkpoint', () => usingApp({ touch: true }, async page => {
      await page.locator('video').evaluate(v => { v.requestVideoFrameCallback = () => 0 })
      await navigation(page)
      for (const scene of SCENES.slice(2)) {
        await page.getByRole('button', { name: 'Continue', exact: true }).tap()
        await waitScene(page, scene.id)
        assert(Math.abs(await videoTime(page) - scene.time) < 0.02)
        assert(await page.locator('video').evaluate(v => v.paused))
      }
    }))
    await test('silent decoder stall without waiting events has bounded recovery', () => usingApp({}, async page => {
      await navigation(page)
      await page.locator('video').evaluate(v => {
        for (const type of ['waiting', 'stalled', 'pause']) v.addEventListener(type, event => event.stopImmediatePropagation(), true)
      })
      await page.clock.install()
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await page.waitForFunction(() => !document.querySelector('video').paused)
      await page.getByRole('status').waitFor({ state: 'hidden' })
      await page.locator('video').evaluate(v => {
        // Stop the decoder while retaining its reported playing facts, without waiting/stalled.
        v.pause()
        Object.defineProperty(v, 'paused', { configurable: true, value: false })
        Object.defineProperty(v, 'currentTime', { configurable: true, value: 43 })
        v.dispatchEvent(new Event('playing'))
      })
      await page.clock.runFor(22000)
      await page.getByRole('alert').waitFor()
      await page.locator('video').evaluate(v => { delete v.paused; delete v.currentTime })
      await page.getByRole('button', { name: 'Return home', exact: true }).click()
      await waitScene(page, 'home')
      await navigation(page)
    }))
    await test('late frame callback cannot undo synchronous Android Back', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => {
        v.requestVideoFrameCallback = callback => { window.__queuedFrame = callback; return 0 }
        v.cancelVideoFrameCallback = () => {}
      })
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await start(page)
      await page.waitForFunction(() => !!window.__queuedFrame)
      await page.locator('video').evaluate(v => {
        window.__backResult = window.__gtaBack()
        Object.defineProperty(v, 'currentTime', { configurable: true, value: 42 })
        window.__queuedFrame()
        delete v.currentTime
      })
      await waitScene(page, 'home')
      assert.equal(await page.evaluate(() => window.__backResult), 'handled')
    }))
    await test('keyboard focus stays on the primary action at checkpoints and recovery', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await waitScene(page, 'navigation')
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), 'continue')
      await page.keyboard.press('Enter')
      await waitScene(page, 'text')
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), 'continue')
      await page.keyboard.press('Escape')
      await waitScene(page, 'navigation')
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), 'continue')
      await page.locator('video').evaluate(v => {
        Object.defineProperty(v, 'error', { configurable: true, value: { code: 3 } })
        v.dispatchEvent(new Event('error'))
        delete v.error
      })
      const recover = page.getByRole('button', { name: 'Return home', exact: true })
      await recover.waitFor()
      assert(await recover.evaluate(button => button === document.activeElement))
      await page.keyboard.press('Enter')
      await waitScene(page, 'home')
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), 'play')
    }))
    await test('seeked before decoded data does not expose controls or disable recovery', () => usingApp({}, async page => {
      await navigation(page)
      await page.locator('video').evaluate(v => {
        window.__seeked = 0
        v.addEventListener('seeked', () => { window.__seeked++ }, true)
        Object.defineProperty(v, 'readyState', { configurable: true, value: 1 })
      })
      await page.getByRole('button', { name: 'Next navigation option', exact: true }).click()
      await page.waitForFunction(() => window.__seeked > 0)
      assert.equal(await page.locator('section').getAttribute('data-status'), 'seeking')
      assert.equal(await page.locator('.opening-hotspot').count(), 0)
      await page.locator('video').evaluate(v => { delete v.readyState; v.dispatchEvent(new Event('loadeddata')) })
      await waitScene(page, 'navigation')
      assert(Math.abs(await videoTime(page) - 46) < 0.02)
    }))
  }
  if (group === 'all' || group === 'realtime') {
    await test('unaccelerated native Play reaches exact first checkpoint', () => usingApp({ touch: true }, async page => {
      await page.getByRole('button', { name: 'Grand Theft Auto VI', exact: true }).tap()
      await page.locator('[data-scene="navigation"][data-status="paused"]').waitFor({ timeout: 60000 })
      const media = await page.locator('video').evaluate(v => ({ time: v.currentTime, duration: v.duration, width: v.videoWidth, height: v.videoHeight, rate: v.playbackRate, paused: v.paused }))
      assert(media.paused && Math.abs(media.time - 42) < 0.02)
      assert(Math.abs(media.duration - 82.416) < 0.02)
      assert.equal(media.width, 1280)
      assert.equal(media.height, 720)
      assert.equal(media.rate, 1)
    }))
  }
} finally {
  await browser.close()
  await writeFile(`${out}/results.json`, JSON.stringify({ apk, sha256, generated: new Date().toISOString(), group, filter, results }, null, 2))
}
assert(results.length > 0, 'No checks selected; verify AUDIT_GROUP and AUDIT_FILTER')
console.log(`${results.filter(r => r.status === 'PASS').length}/${results.length} checks passed; evidence: ${out}`)
if (results.some(r => r.status === 'FAIL')) process.exitCode = 1
