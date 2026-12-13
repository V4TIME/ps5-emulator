import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { HOME_CONTROLS, HOME_SIZE, SCENES, OPENING_CLIPS, SETUP_OPTIONS, RECORDING, sceneControls } from '../src/system/recording.js'

// No HTTP server or additional app dependencies: exercise the files inside the APK.
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')('playwright')
const apk = resolve(process.env.APK_PATH || 'public/ps5-emulator.apk')
const appDirectory = process.env.APP_DIR && resolve(process.env.APP_DIR)
let out
if (process.env.AUDIT_OUT) {
  out = resolve(process.env.AUDIT_OUT)
  await mkdir(out, { recursive: true })
  assert.equal((await readdir(out)).length, 0, 'AUDIT_OUT must be fresh; never overwrite prior evidence')
} else {
  await mkdir('/tmp/opencode', { recursive: true })
  out = await mkdtemp('/tmp/opencode/gta6-apk-audit-')
}
const group = process.env.AUDIT_GROUP || 'all'
const filter = process.env.AUDIT_FILTER
assert(['all', 'flow', 'regression', 'edge', 'realtime', 'audit', 'revision'].includes(group), `Unknown AUDIT_GROUP: ${group}`)
const apkBytes = appDirectory ? null : await readFile(apk)
let sha256 = apkBytes ? createHash('sha256').update(apkBytes).digest('hex') : null
const frameFixtures = JSON.parse(await readFile(new URL('./fixtures/recording-frames.json', import.meta.url), 'utf8'))
const transitionFrames = JSON.parse(await readFile(new URL('./fixtures/transitions.frames.json', import.meta.url), 'utf8'))
const files = Object.create(null)
if (appDirectory) {
  for (const entry of await readdir(appDirectory, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      const name = resolve(entry.parentPath || entry.path, entry.name).slice(appDirectory.length + 1)
      files[name] = await readFile(resolve(appDirectory, name))
    }
  }
  const treeHash = createHash('sha256')
  for (const name of Object.keys(files).sort()) treeHash.update(name).update('\0').update(String(files[name].length)).update('\0').update(files[name])
  sha256 = treeHash.digest('hex')
} else {
const entries = execFileSync('python3', ['-c', `import io,zipfile,json,base64,sys
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
 print(json.dumps({n[11:]:base64.b64encode(z.read(n)).decode() for n in z.namelist() if n.startswith('assets/www/') and not n.endswith('/')}))`], { input: apkBytes, maxBuffer: 320 * 1024 * 1024 })
Object.assign(files, Object.fromEntries(Object.entries(JSON.parse(entries)).map(([name, data]) => [name, Buffer.from(data, 'base64')])))
}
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
  const context = await browser.newContext({ viewport: { width: 1280, height: 751 }, deviceScaleFactor: options.dpr || 1, serviceWorkers: 'block', hasTouch: !!options.touch, isMobile: !!options.touch,
    ...(options.native === false ? {} : { userAgent: 'Mozilla/5.0 Chrome/145.0.0.0 GTA6EmulatorApp/1.8' }) })
  const external = [], errors = [], media = [], missing = []
  let mediaMode = options.mediaMode
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'appassets.androidplatform.net') { external.push(url.href); return route.abort() }
    const path = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html'
    let body = files[path]
    const range = route.request().headers().range
    if (path.endsWith('.mp4') && path !== 'ps5-startup.mp4' && !range) media.push(path)
    if (path === OPENING_CLIPS[0]) {
      if (mediaMode === 'http-error') return route.fulfill({ status: 503, body: 'Test failure' })
      if (mediaMode === 'empty') body = Buffer.alloc(0)
      if (mediaMode === 'corrupt') body = Buffer.from('This is not an MP4')
    }
    if (!body) { missing.push(path); return route.fulfill({ status: 404, body: 'Not found' }) }
    const contentType = mime[path.split('.').at(-1)] || 'application/octet-stream'
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range)
      assert(match, range)
      const start = Number(match[1]), end = match[2] ? Math.min(Number(match[2]), body.length - 1) : body.length - 1
      if (start > end) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${body.length}` }, body: '' })
      return route.fulfill({ status: 206, contentType, headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${body.length}` }, body: body.subarray(start, end + 1) })
    }
    return route.fulfill({ status: 200, contentType, headers: { 'Accept-Ranges': 'bytes' }, body })
  })
  await context.addInitScript(({ playMode, fetchMode, fallback, storage, openingClip }) => {
    window.__audit = { playCalls: 0, playTimes: [], playSources: [], fetchCalls: 0, fetchFiles: [], aborted: 0, created: 0, revoked: 0, notifications: 0,
      liveBlobs: new Set(), duplicateRevokes: [] }
    const blobSources = new WeakMap()
    window.__audit.blobURLs = {}
    const timeout = window.setTimeout.bind(window)
    window.setTimeout = (callback, delay, ...args) => {
      if (delay === 2800) window.__audit.notifications++
      return timeout(callback, delay, ...args)
    }
    const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL)
    URL.createObjectURL = value => {
      window.__audit.created++
      const url = create(value), source = blobSources.get(value)
      if (source) window.__audit.blobURLs[url] = source
      window.__audit.liveBlobs.add(url)
      return url
    }
    URL.revokeObjectURL = value => {
      window.__audit.revoked++
      if (!window.__audit.liveBlobs.delete(value)) window.__audit.duplicateRevokes.push(value)
      return revoke(value)
    }
    const fetch = window.fetch.bind(window)
    const trackBlob = (response, path) => ({ ok: response.ok, blob: async () => {
      const value = await response.blob()
      blobSources.set(value, path)
      return value
    } })
    window.fetch = (input, init = {}) => {
      const path = new URL(input, location.href).pathname.replace(/^\//, '')
      if (!path.endsWith('.mp4')) return fetch(input, init)
      window.__audit.fetchCalls++
      window.__audit.fetchFiles.push(path)
      const pending = () => new Promise((resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          window.__audit.aborted++
          if (fetchMode !== 'ignore-abort') reject(new DOMException('Cancelled test operation', 'AbortError'))
        }, { once: true })
        window.__releaseFetch = async () => resolve(trackBlob(await fetch(input), path))
      })
      if (path === openingClip && (fetchMode === 'pending-fetch' || fetchMode === 'ignore-abort')) return pending()
      if (path === openingClip && fetchMode === 'pending-body') return Promise.resolve({ ok: true, blob: pending })
      return fetch(input, init).then(response => trackBlob(response, path))
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (this.dataset.player === 'startup') return play.call(this)
      window.__audit.playCalls++
      window.__audit.playTimes.push(this.currentTime)
      const actualURL = this.currentSrc || this.src
      window.__audit.playSources.push(window.__audit.blobURLs[actualURL]
        || (actualURL ? new URL(actualURL, location.href).pathname.replace(/^\//, '') : ''))
      if (window.__testPlaybackRate) this.defaultPlaybackRate = this.playbackRate = window.__testPlaybackRate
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
    } else if (storage === 'empty') {
      localStorage.setItem('gta6-emulator-system-v1', '')
    } else if (storage === 'unsupported') {
      localStorage.setItem('gta6-emulator-system-v1', '{"schemaVersion":99,"setup":{"textSize":3}}')
    } else if (storage === 'invalid-value') {
      localStorage.setItem('gta6-emulator-system-v1', '{"setup":{"textSize":99}}')
    } else if (storage === 'quota') {
      Storage.prototype.setItem = () => { throw new DOMException('Test quota', 'QuotaExceededError') }
    }
  }, { ...options, openingClip: OPENING_CLIPS[0] })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto('https://appassets.androidplatform.net/index.html')
    await enterConsole(page)
    await run(page, { media, mode: value => { mediaMode = value }, context })
    assert.deepEqual(await page.evaluate(() => window.__audit.duplicateRevokes), [], 'No duplicate or unknown Blob URL revocations')
    assert.deepEqual(missing, [], 'No missing bundled-asset requests')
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

const waitScene = (page, scene, timeout = scene === 'navigation' ? 60000 : 15000) => page.locator(`[data-scene="${scene}"][data-status="paused"]`).waitFor({ timeout })
async function enterConsole(page) {
  await page.locator('[data-phase="startup"], [data-scene="home"]').first().waitFor()
  if (await page.locator('[data-phase="startup"]').count()) await page.keyboard.press('Escape')
  await waitScene(page, 'home')
  // Startup has its own independent suite; keep setup Blob accounting phase-local.
  await page.evaluate(() => {
    const audit = window.__audit
    if (audit.liveBlobs.size) throw new Error('Startup must release all Blob URLs before Home')
    audit.created = 0; audit.revoked = 0
    audit.fetchFiles = audit.fetchFiles.filter(file => file !== 'ps5-startup.mp4')
    audit.fetchCalls = audit.fetchFiles.length
  })
}
async function fullSize(page, width, height) {
  const header = await page.locator('.app-branding').boundingBox()
  await page.setViewportSize({ width, height: height + (header?.height || 0) })
}
async function sourcePoint(page, x, y) {
  const content = page.locator('.recording-content')
  const box = await content.boundingBox()
  const height = await content.evaluate(el => el.classList.contains('recording-content--home') ? 751 : 720)
  return [box.x + x * box.width / 1280, box.y + y * box.height / height]
}
const start = async page => {
  await page.locator('video').evaluate(v => { window.__testPlaybackRate = v.defaultPlaybackRate = v.playbackRate = 8 })
  await page.getByRole('button', { name: 'Play Game', exact: true }).click()
}
const videoTime = page => page.locator('video').evaluate(v => v.currentTime)
async function navigation(page) {
  await page.locator('video').evaluate(v => { window.__testPlaybackRate = v.defaultPlaybackRate = v.playbackRate = 8 })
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
  const box = await page.locator('.recording-content').boundingBox()
  const stage = await page.locator('.opening-frame').boundingBox()
  const available = await page.locator('.video-stage').boundingBox()
  const stageScale = Math.min(available.width / 1280, available.height / 720)
  assert(Math.abs(stage.width - 1280 * stageScale) < 1 && Math.abs(stage.height - 720 * stageScale) < 1)
  assert(Math.abs(stage.width / stage.height - 16 / 9) < 0.001)
  const scale = Math.min(stage.width / sourceWidth, stage.height / sourceHeight)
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
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  const sourceSize = await page.evaluate(home => {
    const source = document.querySelector(home ? '.recording-home' : 'video')
    return home ? [source.naturalWidth, source.naturalHeight] : [source.videoWidth, source.videoHeight]
  }, home)
  // Home artwork is taller than 16:9: size the stage by its height, not its width.
  await fullSize(page, home ? Math.ceil(sourceSize[1] * 16 / 9) : sourceSize[0], sourceSize[1])
  await page.mouse.move(0, 0)
  await page.evaluate(() => { document.activeElement?.blur() })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.locator('.recording-content').screenshot({ path: `${out}/${name}-app.png` })
  const png = await page.evaluate(home => {
    const source = document.querySelector(home ? '.recording-home' : 'video')
    const canvas = document.createElement('canvas')
    canvas.width = home ? source.naturalWidth : source.videoWidth
    canvas.height = home ? source.naturalHeight : source.videoHeight
    canvas.getContext('2d').drawImage(source, 0, 0)
    return canvas.toDataURL('image/png').split(',')[1]
  }, home)
  await writeFile(`${out}/${name}-source.png`, Buffer.from(png, 'base64'))
  await page.setViewportSize(viewport)
  execFileSync('python3', ['-c', `from PIL import Image,ImageChops
import sys
if sys.flags.optimize: raise SystemExit('Python optimization disables pixel assertions')
a=Image.open(sys.argv[1]).convert('RGB');b=Image.open(sys.argv[2]).convert('RGB')
assert a.size==b.size,(a.size,b.size)
if 'brightness' in sys.argv[1]:
 from PIL import ImageDraw
 for image in (a,b):
  draw=ImageDraw.Draw(image)
  draw.rectangle((30,70,355,155),fill=0)
assert ImageChops.difference(a,b).getbbox() is None,sys.argv[1]
if sys.argv[3]:
 original=Image.open(sys.argv[3]).convert('RGB')
 assert a.size==original.size and ImageChops.difference(a,original).getbbox() is None,'Original Lodak home pixels'`, `${out}/${name}-app.png`, `${out}/${name}-source.png`, home ? resolve('public/gta6-home.jpg') : ''])
}

async function assertRecordedFrame(page, id, checkTime = true) {
  const candidates = transitionFrames.samples.filter(sample => sample.state === id)
  if (candidates.length) {
    const current = await page.locator('video').evaluate(video => ({
      source: document.querySelector('section')?.dataset.source || '', url: video.currentSrc, time: video.currentTime,
    }))
    if (current.url.startsWith('blob:')) {
      const actualSource = await page.evaluate(url => window.__audit.blobURLs[url], current.url)
      assert.equal(actualSource, current.source, 'The active native Blob must come from the labeled bundled file')
    }
    const expected = candidates.filter(sample => sample.source === current.source)
      .sort((a, b) => Math.abs(a.actualTime - current.time) - Math.abs(b.actualTime - current.time))[0]
    assert(expected, `No independently decoded transition frame for ${id} at ${current.source}`)
    const actual = await page.locator('.recording-still').evaluate(async canvas => {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      const hash = await crypto.subtle.digest('SHA-256', data)
      return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('')
    })
    assert.equal(actual, expected.rgbaSha256, `${id} must display independently decoded transition frame ${expected.source}`)
    if (checkTime) assert(Math.abs(current.time - expected.actualTime) < 0.02)
    return
  }
  const expected = frameFixtures.samples.find(sample => sample.id === id)
  assert(expected, `Missing independent frame fixture: ${id}`)
  const actual = await page.locator('.recording-still').evaluate(async canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    const hash = await crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('')
  })
  assert.equal(actual, expected.rgbaSha256, `${id} must display independently decoded ${expected.label}, not a stale/wrong frame`)
  if (checkTime) assert(Math.abs(await videoTime(page) - expected.time) < 0.02)
}
const sourcePath = page => page.locator('section').getAttribute('data-source')
const assertChoiceFrame = (page, id) => assertRecordedFrame(page, id)

try {
  if (group === 'all' || group === 'revision') {
    await test('decoded still covers the player before the opening-to-navigation source change', () => usingApp({}, async page => {
      await start(page)
      await page.locator('[data-status="playing"]').waitFor()
      await page.locator('video').evaluate(v => {
        const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime')
        const ready = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'readyState').get
        window.__seekExposure = []
        Object.defineProperty(v, 'readyState', { configurable: true, get: () => window.__holdNavigationDecode ? 1 : ready.call(v) })
        Object.defineProperty(v, 'currentTime', { configurable: true, get: () => time.get.call(v), set(value) {
           if (Math.abs(value) < 0.001 && document.querySelector('section')?.dataset.source === 'transitions/navigation-dynamic-to-compass.mp4') {
            const canvas = document.querySelector('.recording-still')
            const style = getComputedStyle(canvas), cover = canvas.getBoundingClientRect(), player = v.getBoundingClientRect()
            const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
            let opaque = pixels.length > 0
            for (let index = 3; index < pixels.length && opaque; index += 4) opaque = pixels[index] === 255
            window.__seekExposure.push({ value, visibility: style.visibility, opacity: style.opacity, display: style.display,
              opaque, covers: cover.left <= player.left && cover.top <= player.top && cover.right >= player.right && cover.bottom >= player.bottom })
            window.__holdNavigationDecode = true
          }
          time.set.call(v, value)
        } })
      })
      await page.locator('video').evaluate(v => { window.__testPlaybackRate = v.defaultPlaybackRate = v.playbackRate = 8 })
      await page.waitForFunction(() => window.__seekExposure.length > 0, null, { timeout: 45000 })
      const exposure = await page.evaluate(() => window.__seekExposure)
      await page.screenshot({ path: `${out}/checkpoint-decoding-held.png` })
      await writeFile(`${out}/checkpoint-seek-exposure.json`, JSON.stringify(exposure, null, 2))
      assert(exposure.every(sample => sample.visibility === 'visible' && sample.display !== 'none' && Number(sample.opacity) === 1 && sample.opaque && sample.covers),
        `Navigation time changed before an opaque decoded still covered the video: ${JSON.stringify(exposure)}`)
      await page.locator('[data-status="seeking"]').waitFor()
      assert.equal(await page.locator('.opening-hotspot').count(), 0)
      assert(await page.locator('.recording-still').isVisible())
      await page.locator('video').evaluate(v => { delete v.currentTime; delete v.readyState; window.__holdNavigationDecode = false })
      await waitScene(page, 'navigation')
      await assertRecordedFrame(page, 'navigation-0')
    }))
    await test('app switch cancels the pending opening and never autoplays on foreground', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => { window.__testPlaybackRate = v.defaultPlaybackRate = v.playbackRate = 8 })
      await start(page)
      await page.locator('[data-status="playing"]').waitFor({ timeout: 10000 })
      await page.waitForFunction(() => document.querySelector('section')?.dataset.source === 'transitions/loading-page.mp4', null, { timeout: 45000 })
      await page.evaluate(() => window.__gtaPause())
      await page.evaluate(() => window.__gtaResume())
      await waitScene(page, 'home')
      assert.equal(await page.evaluate(() => window.__audit.playCalls), 1, 'Foreground must not autoplay an interrupted opening')
      assert.equal(await sourcePath(page), '')
    }))
    await test('Back cancels a suspended pending seek across later app switches', () => usingApp({}, async page => {
      const states = []
      const record = async label => states.push(await page.evaluate(label => ({ label,
        ...document.querySelector('[data-scene]').dataset, mediaTime: document.querySelector('video').currentTime,
      }), label))
      try {
        await navigation(page)
        await assertRecordedFrame(page, 'navigation-0')
        await record('initial navigation')
        await page.locator('video').evaluate(v => { Object.defineProperty(v, 'readyState', { configurable: true, value: 1 }) })
        await page.getByRole('button', { name: 'Continue', exact: true }).click()
        await page.locator('[data-status="seeking"]').waitFor()
      await page.waitForFunction(() => document.querySelector('section')?.dataset.source === 'transitions/text-page.mp4', null, { timeout: 45000 })
        await page.evaluate(() => window.__gtaPause())
        await page.locator('[data-status="suspended"]').waitFor()
        await record('pending text seek suspended')
        assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
        await page.locator('video').evaluate(v => { delete v.readyState })
        await waitScene(page, 'navigation')
        await assertRecordedFrame(page, 'navigation-0')
        await record('Back restored navigation before Resume')
        await page.evaluate(() => window.__gtaResume())
        await waitScene(page, 'navigation')
        await assertRecordedFrame(page, 'navigation-0')
        await record('first Resume left navigation stable')
        for (let cycle = 1; cycle <= 2; cycle++) {
          await page.evaluate(() => window.__gtaPause())
          await page.locator('[data-status="suspended"]').waitFor()
          await page.evaluate(() => window.__gtaResume())
          await page.locator('[data-status="paused"]').waitFor()
          await record(`later app switch ${cycle}`)
          assert.equal(await page.locator('[data-scene]').getAttribute('data-scene'), 'navigation', 'A later app switch must not resurrect the cancelled text destination')
          await assertRecordedFrame(page, 'navigation-0')
        }
      } finally {
        await writeFile(`${out}/cancelled-pending-seek-resume.json`, JSON.stringify({ apk, sha256, states,
          limit: 'Injected native hook ordering in Chromium; not Android hardware evidence',
        }, null, 2))
      }
    }))
    await test('visible playback interruption offers Retry instead of silently returning home', () => usingApp({}, async page => {
      await start(page)
      await page.locator('[data-status="playing"]').waitFor()
      await page.locator('video').evaluate(v => v.pause())
      await page.getByRole('button', { name: 'Retry playback', exact: true }).waitFor()
      assert.equal(await page.locator('section').getAttribute('data-status'), 'error')
      await page.getByRole('button', { name: 'Start from beginning', exact: true }).click()
      await waitScene(page, 'home')
    }))
    await test('settling setup does not steal keyboard focus from the profile link', () => usingApp({}, async page => {
      await navigation(page)
      await page.locator('video').evaluate(v => { Object.defineProperty(v, 'readyState', { configurable: true, value: 1 }) })
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await page.locator('.follow-link').focus()
      await page.keyboard.press('ArrowRight')
      await page.locator('video').evaluate(v => { delete v.readyState })
      await waitScene(page, 'text')
      assert(await page.locator('.follow-link').evaluate(el => el === document.activeElement))
      assert.deepEqual((await page.evaluate(() => window.__audit.playSources)).slice(0, 2), OPENING_CLIPS)
    }))
    await test('paused selection survives a native app switch and decoder loss with no false missing-media screen', () => usingApp({}, async page => {
      await navigation(page)
      await page.getByRole('button',{name:'Next navigation option',exact:true}).click()
      await waitScene(page,'navigation')
      await page.evaluate(()=>window.__gtaPause())
      await page.locator('video').evaluate(v=>{
        Object.defineProperty(v,'error',{configurable:true,value:{code:3}})
        v.dispatchEvent(new Event('error'))
      })
      assert.equal(await page.getByRole('alert').count(),0)
      await page.locator('video').evaluate(v=>{delete v.error})
      await page.evaluate(()=>window.__gtaResume())
      await waitScene(page,'navigation')
      await assertRecordedFrame(page,'navigation-1')
      await page.getByRole('button',{name:'Continue',exact:true}).click()
      await waitScene(page,'text')
      assert.deepEqual((await page.evaluate(()=>window.__audit.playSources)).slice(0,2),OPENING_CLIPS)
    }))
    await test('repeated Retry restores the selected screen and Start from beginning rejects old work', () => usingApp({}, async page => {
      await navigation(page)
      await page.getByRole('button',{name:'Continue',exact:true}).click()
      await waitScene(page,'text')
      for (let index = 0; index < 3; index++) {
        await page.getByRole('button',{name:'Next option',exact:true}).click()
        await waitScene(page,'text')
      }
      const inject=()=>page.locator('video').evaluate(v=>{
        Object.defineProperty(v,'error',{configurable:true,value:{code:3}})
        v.dispatchEvent(new Event('error'))
        delete v.error
      })
      for(let i=0;i<2;i++) {
        await inject()
        await page.getByRole('button',{name:'Retry playback',exact:true}).click()
        await waitScene(page,'text')
        await assertRecordedFrame(page,'text-3')
      }
      await inject()
      await page.getByRole('button',{name:'Start from beginning',exact:true}).click()
      await waitScene(page,'home')
      await page.locator('video').evaluate(v=>{
        for(const name of ['seeked','canplay','playing','error','ended'])v.dispatchEvent(new Event(name))
      })
      await waitScene(page,'home')
      assert(await page.locator('video').evaluate(v=>v.paused))
      await navigation(page)
      await page.getByRole('button',{name:'Continue',exact:true}).click()
      await waitScene(page,'text')
      await assertRecordedFrame(page,'text-3')
    }))
    await test('every recorded choice matches independent source-frame hashes, not just application timestamps', () => usingApp({}, async page => {
      assert.equal(createHash('sha256').update(files['gta6-opening.mp4']).digest('hex'), frameFixtures.sourceSha256)
      await navigation(page)
      for (const [scene, count] of [['navigation',3],['text',4],['subtitles',4]]) {
        if (scene !== 'navigation') {
          await page.getByRole('button',{name:'Continue',exact:true}).click()
          await waitScene(page,scene)
        }
        for (let index=0;index<count;index++) {
          await assertRecordedFrame(page,`${scene}-${index}`)
          if (index < count - 1) {
            await page.getByRole('button',{name:scene==='navigation'?'Next navigation option':'Next option',exact:true}).click()
            await waitScene(page,scene)
          }
        }
      }
      for (const scene of ['brightness','finish','settings']) {
        await page.getByRole('button',{name:'Continue',exact:true}).click()
        await waitScene(page,scene)
        await assertRecordedFrame(page,scene)
      }
      assert.deepEqual((await page.evaluate(()=>window.__audit.playSources)).slice(0,2),OPENING_CLIPS)
    }))
    await test('opening handoff holds the clean decoded frame while play is pending and the stage never jumps', () => usingApp({playMode:'never'}, async page => {
      const before=await page.locator('.opening-frame').boundingBox()
      await start(page)
      await page.waitForFunction(()=>window.__audit.playCalls===1)
      await page.locator('[data-status="starting"]').waitFor()
      const after=await page.locator('.opening-frame').boundingBox()
      for(const key of ['x','y','width','height']) assert(Math.abs(before[key]-after[key])<0.01,`Stage ${key} jumped`)
      assert.equal(await page.locator('.recording-home, video[poster]').count(),0)
      assert(await page.locator('.recording-still').isVisible())
      await assertRecordedFrame(page,'opening',false)
      await page.screenshot({path:`${out}/opening-presentation-gate.png`})
      await page.evaluate(()=>window.__gtaBack())
      await waitScene(page,'home')
    }))
    await test('timeupdate independently stops the opening when frame and progress callbacks are lost', () => usingApp({}, async page => {
      await page.evaluate(()=>{
        const interval=window.setInterval
        window.setInterval=(callback,delay,...args)=>interval(()=>{
          if(document.querySelector('section')?.dataset.status!=='playing')callback(...args)
        },delay)
      })
      await page.locator('video').evaluate(v=>{
        window.__timeupdateSources = []
        v.addEventListener('timeupdate', () => {
          if (document.querySelector('section')?.dataset.status === 'playing') {
            window.__timeupdateSources.push(window.__audit.blobURLs[v.currentSrc])
          }
        }, true)
        for (const type of ['pause', 'ended']) v.addEventListener(type, event => {
          if (v.ended) event.stopImmediatePropagation()
        }, true)
        v.requestVideoFrameCallback=()=>0
      })
      await start(page)
      await page.locator('[data-status="playing"]').waitFor({ timeout: 10000 })
      await waitScene(page,'navigation',60000)
      await assertRecordedFrame(page,'navigation-0')
      const sources = await page.evaluate(() => window.__timeupdateSources)
      for (const source of OPENING_CLIPS) assert(sources.includes(source), `Real timeupdate observed from ${source}`)
    }))
    await test('wide and compact layouts fill gutters while preserving safe undistorted controls at DPR 2', () => usingApp({ touch:true, dpr:2 }, async page => {
      await navigation(page)
      for (const [width,height] of [[800,360],[1600,720],[1024,768],[390,844]]) {
        await layout(page,1,width,height)
        await page.locator('.app').evaluate(el => {
          for (const [side,value] of Object.entries({top:16,right:24,bottom:20,left:32})) el.style.setProperty(`--safe-${side}`,`${value}px`)
        })
        const box = await page.locator('.opening-frame').boundingBox()
        const header = await page.locator('.app-branding').boundingBox()
        const scale = Math.min((width-56)/1280,(height-36-(header?.height || 0))/720)
        assert(Math.abs(box.width-1280*scale)<1 && Math.abs(box.height-720*scale)<1)
        assert(box.x>=32 && box.y>=16 && box.x+box.width<=width-24+1 && box.y+box.height<=height-20+1)
        await page.getByRole('button',{name:'Continue',exact:true}).tap()
        await waitScene(page,'text')
        await page.getByRole('button',{name:'Back',exact:true}).tap()
        await waitScene(page,'navigation')
        await page.locator('.app').evaluate(el => {
          for (const side of ['top','right','bottom','left']) el.style.removeProperty(`--safe-${side}`)
        })
      }
      await page.setViewportSize({width:1600,height:720})
      const image = await page.screenshot({path:`${out}/wide-safe-layout.png`})
      execFileSync('python3',['-c',`from PIL import Image
import io,sys
if sys.flags.optimize: raise SystemExit('Python optimization disables pixel assertions')
im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
assert max(im.getpixel((20, im.height//2)))>10, 'Unused gutter must contain source-derived fill'`,],{input:image})
    }))
    await test('delayed watchdog and decoder error during app switch cannot replace recovery', () => usingApp({ fetchMode:'pending-fetch' }, async page => {
      await page.clock.install()
      await start(page)
      await page.waitForFunction(() => window.__audit.fetchFiles.filter(file => file === 'transitions/loading.mp4').length === 1)
      await page.clock.fastForward(25000)
      assert.equal(await page.getByRole('alert').count(),0, 'One delayed event-loop tick is not 25 seconds of active work')
      await page.evaluate(() => window.__gtaPause())
      await page.locator('video').evaluate(v => {
        Object.defineProperty(v,'error',{configurable:true,value:{code:3}})
        v.dispatchEvent(new Event('error'))
        delete v.error
      })
      assert.equal(await page.getByRole('alert').count(),0)
      await page.evaluate(() => window.__gtaResume())
      await waitScene(page,'home')
      assert.equal(await page.evaluate(() => window.__audit.playCalls),0)
    }))
    await test('all text-size footer icons and labels use separate accurate hit targets', () => usingApp({ touch: true }, async page => {
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).tap()
      await waitScene(page, 'text')
      await fullSize(page, 1280, 720)
      for (const [size, x, backX] of [[0,1170,1240], [1,1170,1240], [2,1140,1180], [3,1000,1158]]) {
        await page.touchscreen.tap(...await sourcePoint(page, x, 690))
        await waitScene(page, 'subtitles')
        await page.getByRole('button', { name: 'Back', exact: true }).tap()
        await waitScene(page, 'text')
        await page.touchscreen.tap(...await sourcePoint(page, backX, 690))
        await waitScene(page, 'navigation')
        await page.getByRole('button', { name: 'Continue', exact: true }).tap()
        await waitScene(page, 'text')
        assert.equal(await page.locator('section').getAttribute('data-text-size'), String(size))
        if (size < 3) {
          await page.getByRole('button', { name: 'Next option', exact: true }).tap()
          await waitScene(page, 'text')
        }
      }
    }))
    await test('brightness range keeps Arrow input and Escape/Backspace navigation', () => usingApp({}, async page => {
      await navigation(page)
      for (const scene of ['text','subtitles','brightness']) {
        await page.getByRole('button', { name:'Continue', exact:true }).click()
        await waitScene(page, scene)
      }
      for (const key of ['Escape','Backspace']) {
        const slider = page.getByRole('slider', { name:'Brightness level' })
        await slider.focus()
        await page.keyboard.press('ArrowRight')
        await page.keyboard.press(key)
        await waitScene(page,'subtitles')
        await page.getByRole('button', { name:'Continue', exact:true }).click()
        await waitScene(page,'brightness')
      }
    }))
    for (const storage of ['empty','corrupt','unsupported','invalid-value','quota']) {
      await test(`${storage} storage is reported and existing bytes are not overwritten`, () => usingApp({ storage }, async page => {
        const before = await page.evaluate(() => localStorage.getItem('gta6-emulator-system-v1'))
        await page.locator('.settings-warning').waitFor()
        await navigation(page)
        await page.getByRole('button', { name:'Continue', exact:true }).click()
        await waitScene(page,'text')
        await page.getByRole('button', { name:'Next option', exact:true }).click()
        await waitScene(page,'text')
        assert.equal(await page.evaluate(() => localStorage.getItem('gta6-emulator-system-v1')), before)
        await assertChoiceFrame(page, 'text-1')
      }))
    }
    await test('all recorded options persist, restore on Back, and never replay other choices', () => usingApp({}, async page => {
      await navigation(page)
      for (const [name, states, directions] of [
        ['navigation', [1, 2, 1, 0], ['Next navigation option', 'Next navigation option', 'Previous navigation option', 'Previous navigation option']],
        ['text', [1, 2, 3, 2, 1, 0], ['Next option', 'Next option', 'Next option', 'Previous option', 'Previous option', 'Previous option']],
      ]) {
        if (name === 'text') {
          await page.getByRole('button', { name: 'Continue', exact: true }).click()
          await waitScene(page, 'text')
          await assertChoiceFrame(page, 'text-0')
        }
        for (const [index, value] of states.entries()) {
          await page.getByRole('button', { name: directions[index], exact: true }).click()
          await waitScene(page, name)
          await assertChoiceFrame(page, `${name}-${value}`)
        }
      }
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'subtitles')
    for (const [direction, value] of [['Next option', 1], ['Next option', 2], ['Next option', 3], ['Next option', 0]]) {
        await page.getByRole('button', { name: direction, exact: true }).click()
        await waitScene(page, 'subtitles')
        assert(Math.abs(await videoTime(page) - SETUP_OPTIONS.subtitleSize[value].time) < 0.02)
      }
      await page.getByRole('button', { name: 'Previous option', exact: true }).click()
      await waitScene(page, 'subtitles')
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await waitScene(page, 'text')
      await page.getByRole('button', { name: 'Next option', exact: true }).click()
      await waitScene(page, 'text')
      await page.getByRole('button', { name: 'Previous option', exact: true }).click()
      await waitScene(page, 'text')
      await assertChoiceFrame(page, 'text-0')
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'subtitles')
      assert(Math.abs(await videoTime(page) - SETUP_OPTIONS.subtitleSize[3].time) < 0.02)
      assert.deepEqual((await page.evaluate(() => window.__audit.playSources)).slice(0, 2), OPENING_CLIPS)
      await page.reload()
      await enterConsole(page)
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'text')
      await assertChoiceFrame(page, 'text-0')
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'subtitles')
      assert(Math.abs(await videoTime(page) - SETUP_OPTIONS.subtitleSize[3].time) < 0.02)
    }))
    await test('independent visible X Large Continue and Back coordinates activate the correct action', () => usingApp({ touch: true }, async page => {
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).tap()
      await waitScene(page, 'text')
      for (let index = 0; index < 3; index++) {
        await page.getByRole('button', { name: 'Next option', exact: true }).tap()
        await waitScene(page, 'text')
      }
      await assertChoiceFrame(page, 'text-3')
      await fullSize(page, 1280, 720)
      await page.touchscreen.tap(...await sourcePoint(page, 1000, 684))
      await waitScene(page, 'subtitles')
      await page.touchscreen.tap(...await sourcePoint(page, 1176, 688))
      await waitScene(page, 'text')
      await page.touchscreen.tap(...await sourcePoint(page, 1158, 684))
      await waitScene(page, 'navigation')
    }))
    await test('brightness track is interactive, clamped, visibly applied and saved', () => usingApp({}, async page => {
      await navigation(page)
      for (const scene of ['text', 'subtitles', 'brightness']) {
        await page.getByRole('button', { name: 'Continue', exact: true }).click()
        await waitScene(page, scene)
      }
      await fullSize(page, 1280, 720)
      const value = () => page.getByRole('slider', { name: 'Brightness level' }).inputValue()
      for (const [x, expected] of [[43, '0'], [192, '15'], [341, '30']]) {
        await page.mouse.click(...await sourcePoint(page, x, 128))
        assert.equal(await value(), expected)
        assert.equal(await page.locator('output').textContent(), expected)
      }
      const bright = await page.locator('.recording-still').screenshot()
      await page.mouse.click(...await sourcePoint(page, 43, 128))
      const dark = await page.locator('.recording-still').screenshot()
      assert.notDeepEqual(bright, dark, 'Brightness must change rendered pixels')
      const zero = await page.locator('.recording-content').screenshot({path:`${out}/brightness-zero.png`})
      execFileSync('python3',['-c',`from PIL import Image
import io,sys
if sys.flags.optimize: raise SystemExit('Python optimization disables pixel assertions')
im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
for p in [(212,122),(212,133)]:
 r,g,b=im.getpixel(p)
 assert not (r>g*1.2 and b>g*1.2), 'Recorded pink thumb must not remain behind real slider'`],{input:zero})
      for (const [x, y] of [[20,128], [360,128], [192,160]]) await page.mouse.click(...await sourcePoint(page, x, y))
      assert.equal(await value(), '0')
      await page.mouse.move(...await sourcePoint(page, 192, 128))
      await page.mouse.down()
      await page.mouse.move(...await sourcePoint(page, 380, 128), {steps:5})
      await page.mouse.up()
      assert.equal(await value(),'30')
      await page.mouse.move(...await sourcePoint(page, 192, 128))
      await page.mouse.down()
      await page.mouse.move(...await sourcePoint(page, 10, 128), {steps:5})
      await page.mouse.up()
      assert.equal(await value(),'0')
      await page.getByRole('button', { name: 'Restore default', exact: true }).click()
      assert.equal(await value(), '17')
      await page.getByRole('button', { name: 'Adjust brightness', exact: true }).click()
      assert.equal(await value(), '18')
      await page.reload()
      await enterConsole(page)
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gta6-emulator-system-v1')).setup.brightness), 18)
    }))
    await test('Retry preserves X Large instead of resetting preferences', () => usingApp({}, async page => {
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'text')
      for (let index = 0; index < 3; index++) {
        await page.getByRole('button', { name: 'Next option', exact: true }).click()
        await waitScene(page, 'text')
      }
      await page.locator('video').evaluate(v => {
        Object.defineProperty(v, 'error', { configurable: true, value: { code: 3 } })
        v.dispatchEvent(new Event('error'))
        delete v.error
      })
      await page.getByRole('button', { name: 'Retry playback', exact: true }).click()
      await waitScene(page, 'text')
      await assertChoiceFrame(page, 'text-3')
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gta6-emulator-system-v1')).setup.textSize), 3)
    }))
    await test('suspension cancels a stalled seek without decoding in background or showing an error', () => usingApp({}, async page => {
      await navigation(page)
      const previous = await page.locator('.recording-still').evaluate(c => c.toDataURL())
      await page.clock.install()
      await page.locator('video').evaluate(v => { Object.defineProperty(v, 'readyState', { configurable: true, value: 1 }) })
      await page.getByRole('button', { name: 'Next navigation option', exact: true }).click()
      await hide(page)
      await page.clock.runFor(25000)
      assert.equal(await page.getByRole('alert').count(), 0)
      assert.equal(await page.locator('.opening-hotspot').count(), 0)
      assert.equal(await page.locator('.recording-still').evaluate(c => c.toDataURL()), previous)
      await page.locator('video').evaluate(v => { delete v.readyState })
      await foreground(page)
      await page.evaluate(() => window.__gtaResume())
      await page.clock.runFor(1000)
      await waitScene(page, 'navigation')
      assert.notEqual(await page.locator('.recording-still').evaluate(c => c.toDataURL()), previous)
      await assertChoiceFrame(page, 'navigation-1')
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await page.clock.runFor(1000)
      await waitScene(page, 'text')
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.clock.runFor(1000)
      await waitScene(page, 'navigation')
      await assertChoiceFrame(page, 'navigation-1')
    }))
    await test('opening skips the recorded home and seeks before the first play', () => usingApp({}, async page => {
      const video=page.locator('video')
      await start(page)
      await page.waitForFunction(()=>window.__audit.playCalls===1)
      const starts = await page.evaluate(() => window.__audit.playTimes)
      assert.equal(starts.length, 1)
      assert(Math.abs(starts[0] - frameFixtures.openingStart) < 0.02, `Unexpected first played source frame: ${starts[0]}`)
      assert.equal(await sourcePath(page), OPENING_CLIPS[0])
      await page.locator('[data-status="playing"]').waitFor()
      await assertRecordedFrame(page,'opening',false)
      await waitScene(page, 'navigation')
      const sources = await page.evaluate(() => window.__audit.playSources)
      assert.deepEqual(sources.slice(0, 2), OPENING_CLIPS)
      await assertChoiceFrame(page, 'navigation-0')
      await page.evaluate(()=>window.__gtaBack())
      await waitScene(page,'home')
    }))
    await test('Continue cuts directly from each navigation choice to selected text size', () => usingApp({}, async page => {
      await navigation(page)
      await page.getByRole('button', { name: 'Next navigation option', exact: true }).click()
      await waitScene(page, 'navigation')
      const calls = await page.evaluate(() => window.__audit.playCalls)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'text')
      assert.equal(await page.evaluate(() => window.__audit.playCalls), calls + 1, 'Default text page transition must play once')
      assert.equal(await sourcePath(page), 'transitions/text-page.mp4')
      await assertChoiceFrame(page, 'text-0')
    }))
    await test('text size arrows select recorded sizes and persist across reload', () => usingApp({}, async page => {
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'text')
      await page.getByRole('button', { name: 'Next option', exact: true }).click()
      await waitScene(page, 'text')
      await assertChoiceFrame(page, 'text-1')
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gta6-emulator-system-v1')).setup.textSize), 1)
      await page.reload()
      await enterConsole(page)
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'text')
      await assertChoiceFrame(page, 'text-1')
    }))
    await test('saved X Large Continue holds the selected endpoint without replaying Small', () => usingApp({}, async page => {
      await navigation(page)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'text')
      for (let index = 0; index < 3; index++) {
        await page.getByRole('button', { name: 'Next option', exact: true }).click()
        await waitScene(page, 'text')
      }
      await assertChoiceFrame(page, 'text-3')
      await page.reload()
      await enterConsole(page)
      await navigation(page)
      const plays = await page.evaluate(() => window.__audit.playSources.length)
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await waitScene(page, 'text')
      assert.equal(await page.evaluate(() => window.__audit.playSources.length), plays, 'Persisted size must not play the Small page')
      assert.equal(await page.locator('section').getAttribute('data-text-size'), '3')
      await assertChoiceFrame(page, 'text-3')
    }))
    for (const scene of ['navigation', 'text']) {
      await test(`${scene} arrows never wrap at either bound`, () => usingApp({}, async page => {
        await navigation(page)
        if (scene === 'text') {
          await page.getByRole('button', { name: 'Continue', exact: true }).click()
          await waitScene(page, 'text')
        }
        for (const boundary of ['left', 'right']) {
          if (boundary === 'right') {
            for (let index = 0; index < (scene === 'text' ? 3 : 2); index++) {
              await page.locator('[data-control="right"]').click()
              await waitScene(page, scene)
            }
          }
          const arrow = page.locator(`[data-control="${boundary}"]`)
          assert.equal(await arrow.getAttribute('aria-disabled'), 'true')
          const before = await page.evaluate(() => ({ frame: document.querySelector('.recording-still').toDataURL(),
            saved: localStorage.getItem('gta6-emulator-system-v1'), plays: window.__audit.playSources.length }))
          // Exercise the handler too: aria-disabled is not a native disabled attribute.
          await arrow.evaluate(button => button.click())
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
          await waitScene(page, scene)
          const after = await page.evaluate(() => ({ frame: document.querySelector('.recording-still').toDataURL(),
            saved: localStorage.getItem('gta6-emulator-system-v1'), plays: window.__audit.playSources.length }))
          assert.deepEqual(after, before, `${scene} ${boundary} boundary must preserve frame, setting, and playback count`)
        }
      }))
    }
    await test('media failure offers direct Retry playback and Start from beginning', () => usingApp({ mediaMode: 'http-error' }, async (page, { mode }) => {
      await start(page)
      await page.getByRole('alert').waitFor()
      const retry = page.getByRole('button', { name: 'Retry playback', exact: true })
      await retry.waitFor()
      await page.getByRole('button', { name: 'Start from beginning', exact: true }).waitFor()
      mode('valid')
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await retry.click()
      await waitScene(page, 'navigation')
    }))
  }
  if (group === 'all' || group === 'flow') {
    for (const touch of [true, false]) {
      const label = touch ? 'native-touch' : 'browser-mouse-fallback'
      await test(`${label}: complete flow, 49 controls, pixel identity, scaling, replay`, () => usingApp({ touch, native: touch, fallback: !touch }, async (page, { media }) => {
        if (touch) {
          assert.equal(media.length, 0, 'Native home must not prefetch any media')
          assert.equal(await page.evaluate(() => window.__audit.fetchCalls), 0)
        }
        const activate = locator => touch ? locator.tap() : locator.click()
        for (let index = 0; index < SCENES.length; index++) {
          const { id, time } = SCENES[index]
          await waitScene(page, id)
          if (index === 1) await assertChoiceFrame(page, 'navigation-0')
          else if (index === 2) await assertChoiceFrame(page, 'text-0')
          else if (index) assert(Math.abs(await videoTime(page) - time) < 0.02, `Wrong checkpoint: ${id}`)
          assert(await page.locator('video').evaluate(v => v.paused))
          await fullSize(page, index === 0 ? 1336 : 1280, index === 0 ? 751 : 720)
          await snapshot(page, `${label}-${id}`, index === 0)
          for (const [w, h] of [[800, 360], [1280, 720], [1920, 1080], [1024, 768], [390, 844]]) await layout(page, index, w, h)
          await fullSize(page, index === 0 ? 1336 : 1280, index === 0 ? 751 : 720)
          const controls = index === 0 ? HOME_CONTROLS : sceneControls(index)
          await page.locator('body').evaluate(body => { body.tabIndex = -1; body.focus() })
          if (await page.locator('.follow-link').count()) {
            await page.keyboard.press('Tab')
            assert(await page.locator('.follow-link').evaluate(el => el === document.activeElement))
          }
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
          await page.locator('video').evaluate(v => { window.__testPlaybackRate = v.defaultPlaybackRate = v.playbackRate = 8 })
          if (index === 1) {
            for (const [label, state] of [['Next navigation option', 'navigation-1'], ['Next navigation option', 'navigation-2'], ['Previous navigation option', 'navigation-1'], ['Previous navigation option', 'navigation-0']]) {
              await activate(page.getByRole('button', { name: label, exact: true }))
              await waitScene(page, 'navigation')
              await assertChoiceFrame(page, state)
              await snapshot(page, `${label.replaceAll(' ', '-')}-${touch}-${state}`)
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
          assert((await page.locator('video').evaluate(v => v.currentSrc)).startsWith('blob:'))
          assert.equal(await page.locator('section').getAttribute('data-source'), 'transitions/navigation-dynamic-to-compass.mp4')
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
      assert.equal(await page.evaluate(() => window.__audit.aborted), 1)
      await foreground(page)
      await waitScene(page, 'home')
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
      await page.getByRole('button', { name: 'Start from beginning', exact: true }).click()
      await waitScene(page, 'home')
      await navigation(page)
      assert.equal(await page.evaluate(() => window.__audit.fetchFiles.filter(file => file === 'transitions/loading.mp4').length), 2)
      const blobs = await page.locator('video').evaluate(video => ({ current: video.currentSrc,
        live: [...window.__audit.liveBlobs], revoked: window.__audit.revoked }))
      assert(blobs.revoked > 0 && blobs.live.length === 1 && blobs.live[0] === blobs.current,
        `Exactly the current source Blob remains live after recovery: ${JSON.stringify(blobs)}`)
    }))
    for (const pauseMode of ['pause-first', 'ended-only', 'native-suspend']) {
      await test(`natural end with missed frames remains recoverable (${pauseMode})`, () => usingApp({ touch: true }, async page => {
        await page.locator('video').evaluate((v, pauseMode) => {
          window.__endEvents = []
          const finalOpeningSource = 'transitions/loading-page.mp4'
          const isFinal = () => window.__audit.blobURLs[v.currentSrc] === finalOpeningSource
          const interval = window.setInterval
          window.setInterval = (callback, delay, ...args) => interval(() => {
            if (!(isFinal() && document.querySelector('section')?.dataset.status === 'playing')) callback(...args)
          }, delay)
          const record = type => {
            window.__endEvents.push({ type, source: window.__audit.blobURLs[v.currentSrc],
              time: v.currentTime, duration: v.duration, ended: v.ended })
          }
          v.addEventListener('pause', event => {
            if (!isFinal() || !v.ended) return
            record('pause')
            if (pauseMode === 'ended-only') { window.__pauseSuppressed = true; event.stopImmediatePropagation() }
            if (pauseMode === 'native-suspend') { window.__gtaPause(); window.__gtaResume() }
          }, true)
          v.addEventListener('ended', () => { if (isFinal() && v.ended) record('ended') }, true)
          v.addEventListener('timeupdate', event => { if (isFinal()) event.stopImmediatePropagation() }, true)
          v.requestVideoFrameCallback = () => 0
          window.__testPlaybackRate = v.defaultPlaybackRate = v.playbackRate = 8
        }, pauseMode)
        await start(page)
        await page.locator('[data-status="playing"]').waitFor()
        await page.waitForFunction(() => document.querySelector('section')?.dataset.source === 'transitions/loading-page.mp4'
          && document.querySelector('section')?.dataset.status === 'playing', null, { timeout: 45000 })
        await page.waitForFunction(() => window.__endEvents.some(event => event.type === 'pause'), null, { timeout: 45000 })
        const events = await page.evaluate(() => window.__endEvents)
        assert(events.every(event => event.source === 'transitions/loading-page.mp4' && event.ended
          && Math.abs(event.time - event.duration) < 0.002), `Only genuine final-clip natural-end events count: ${JSON.stringify(events)}`)
        if (pauseMode === 'native-suspend') {
          await waitScene(page, 'home')
          assert.equal(await page.evaluate(() => window.__audit.playCalls), 2, 'Interrupted natural end does not autoplay on foreground')
          assert.equal(await sourcePath(page), '')
          return
        }
        await waitScene(page, 'navigation')
        if (pauseMode === 'ended-only') {
          assert(await page.evaluate(() => window.__pauseSuppressed), 'Pause must be withheld from the app')
          assert((await page.evaluate(() => window.__endEvents)).some(event => event.type === 'ended'), 'The app must recover from the real ended event')
        }
        await assertChoiceFrame(page, 'navigation-0')
        assert(await page.locator('video').evaluate(v => v.paused && !v.ended))
      }))
    }
  }

  if (group === 'all' || group === 'edge') {
    for (const mediaMode of ['http-error', 'empty', 'corrupt']) {
      await test(`${mediaMode} media recovers and retries real playback`, () => usingApp({ mediaMode }, async (page, { media, mode }) => {
        await start(page)
        await page.getByRole('alert').waitFor()
        mode('valid')
        await page.getByRole('button', { name: 'Start from beginning', exact: true }).click()
        await waitScene(page, 'home')
        await navigation(page)
        assert.equal(await page.evaluate(() => window.__audit.fetchFiles.filter(file => file === 'transitions/loading.mp4').length), 2)
      }))
    }
    for (const fetchMode of ['pending-fetch', 'pending-body']) {
      await test(`${fetchMode} times out and Back recovers`, () => usingApp({ fetchMode }, async page => {
        await page.clock.install()
        await start(page)
        await page.waitForFunction(() => window.__audit.fetchFiles.filter(file => file === 'transitions/loading.mp4').length === 1)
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
      assert.equal(await page.evaluate(() => window.__audit.fetchFiles.filter(file => file === 'transitions/loading.mp4').length), 1, 'Retry reuses the already cached first opening clip')
    }))
    for (const event of ['playing', 'error', 'ended']) {
      await test(`late media ${event} event cannot corrupt a newer loading operation`, () => usingApp({ playMode: 'never' }, async page => {
        await page.clock.install()
        await start(page)
        await page.waitForFunction(() => window.__audit.playCalls === 1)
        await page.locator('video').evaluate((v, event) => v.dispatchEvent(new Event(event)), event)
        assert.equal(await page.locator('section').getAttribute('data-status'), 'starting')
        await page.clock.runFor(21000)
        await page.getByRole('alert').waitFor()
      }))
    }
    await test('Android Back and visibility suspend active playback without autoresume', () => usingApp({}, async page => {
      for (let i = 0; i < 3; i++) {
        await start(page)
        await page.waitForFunction(() => !document.querySelector('video').paused)
        if (i === 0) assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
        else await hide(page)
        await foreground(page)
        await waitScene(page, 'home')
        assert(await page.locator('video').evaluate(v => v.paused))
      }
      await start(page)
      await page.evaluate(() => window.__gtaPause())
      await page.evaluate(() => window.__gtaResume())
      await waitScene(page, 'home')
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
      await page.getByRole('button', { name: 'Start from beginning', exact: true }).click()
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
        // React batches DOM updates; inspect after its click handler commits.
      })
      await page.locator('[data-status="seeking"]').waitFor()
      await page.evaluate(() => {
        window.__wasSeeking = document.querySelector('section').dataset.status
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      assert.equal(await page.evaluate(() => window.__wasSeeking), 'seeking')
      await foreground(page)
      await waitScene(page, 'navigation')
      await assertChoiceFrame(page, 'navigation-1')
      assert(await page.locator('video').evaluate(v => v.paused))
    }))
    await test('buffering after playback retains a bounded failure state', () => usingApp({}, async page => {
      await page.clock.install()
      await start(page)
      await page.locator('[data-status="playing"]').waitFor()
      await page.locator('video').evaluate(v => {
        v.addEventListener('pause', e => e.stopImmediatePropagation(), true)
        v.pause()
        Object.defineProperty(v, 'paused', { configurable: true, value: false })
        v.dispatchEvent(new Event('waiting'))
      })
      await page.clock.runFor(21000)
      await page.getByRole('alert').waitFor()
    }))
    await test('rapid activation cannot fetch twice or skip checkpoint', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await page.locator('[data-control="play"]').evaluate(button => { button.click(); button.click(); button.click() })
      await waitScene(page, 'navigation')
      assert.equal(await page.evaluate(() => window.__audit.fetchFiles.filter(file => file === 'transitions/loading.mp4').length), 1)
      assert.equal(await page.evaluate(() => window.__audit.playSources.length), 2)
      await page.locator('[data-control="right"]').evaluate(button => { button.click(); button.click(); button.click() })
      await waitScene(page, 'navigation')
      await assertChoiceFrame(page, 'navigation-1')
      const playsBeforeContinue = await page.evaluate(() => window.__audit.playSources.length)
      await page.locator('[data-control="continue"]').evaluate(button => { button.click(); button.click(); button.click() })
      await waitScene(page, 'text')
      assert.equal(await page.evaluate(() => window.__audit.playSources.length), playsBeforeContinue + 1)
      await assertChoiceFrame(page, 'text-0')
    }))
    await test('keyboard tab/focus, Enter, Space and repeat are predictable', () => usingApp({}, async page => {
      await page.locator('body').evaluate(body => { body.tabIndex = -1; body.focus() })
      if (await page.locator('.follow-link').count()) {
        await page.keyboard.press('Tab')
        assert(await page.locator('.follow-link').evaluate(el => el === document.activeElement))
      }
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
      const box = await page.locator('.recording-content').boundingBox()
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
      for (const state of ['navigation-1', 'navigation-2', 'navigation-2']) {
        await page.keyboard.press('Enter')
        await waitScene(page, 'navigation')
        await assertChoiceFrame(page, state)
        assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), 'right')
      }
    }))
    await test('synchronous Back and retry replace the playback watchdog', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await start(page)
      await page.locator('[data-status="playing"]').waitFor()
      await page.evaluate(() => {
        window.__gtaBack()
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      })
      await waitScene(page, 'navigation')
       await assertChoiceFrame(page, 'navigation-0')
    }))
    await test('decoder-ready seek that omits seeked eventually exposes the correct checkpoint', () => usingApp({}, async page => {
      await navigation(page)
      await page.locator('video').evaluate(v => {
        for (const type of ['seeked', 'loadeddata', 'canplay']) v.addEventListener(type, event => event.stopImmediatePropagation(), true)
      })
      await page.getByRole('button', { name: 'Next navigation option', exact: true }).click()
       await page.waitForFunction(() => {
         const v = document.querySelector('video')
          return !v.seeking && v.readyState >= 2 && document.querySelector('section')?.dataset.source === 'transitions/navigation-dynamic-to-compass.mp4'
       })
       await waitScene(page, 'navigation')
        await assertChoiceFrame(page, 'navigation-1')
    }))
    await test('missed video-frame callbacks still stop at each recording checkpoint', () => usingApp({ touch: true }, async page => {
      await page.locator('video').evaluate(v => { v.requestVideoFrameCallback = () => 0 })
      await navigation(page)
      for (const scene of SCENES.slice(2)) {
        await page.getByRole('button', { name: 'Continue', exact: true }).tap()
        await waitScene(page, scene.id)
         if (scene.id === 'text') await assertChoiceFrame(page, 'text-0')
         else assert(Math.abs(await videoTime(page) - scene.time) < 0.02)
        assert(await page.locator('video').evaluate(v => v.paused))
      }
    }))
    await test('silent decoder stall without waiting events has bounded recovery', () => usingApp({}, async page => {
      await page.clock.install()
      await page.locator('video').evaluate(v => {
        for (const type of ['waiting', 'stalled', 'pause']) v.addEventListener(type, event => event.stopImmediatePropagation(), true)
      })
      await start(page)
      await page.locator('[data-status="playing"]').waitFor()
      await page.getByRole('status').waitFor({ state: 'hidden' })
      await page.locator('video').evaluate(v => {
        // Stop the decoder while retaining its reported playing facts, without waiting/stalled.
        v.pause()
        Object.defineProperty(v, 'paused', { configurable: true, value: false })
        Object.defineProperty(v, 'currentTime', { configurable: true, value: 3 })
        v.dispatchEvent(new Event('playing'))
      })
      await page.clock.runFor(22000)
      await page.getByRole('alert').waitFor()
      await page.locator('video').evaluate(v => { delete v.paused; delete v.currentTime })
      await page.getByRole('button', { name: 'Start from beginning', exact: true }).click()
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
         Object.defineProperty(v, 'currentTime', { configurable: true, value: 0 })
        window.__queuedFrame()
        delete v.currentTime
      })
      await waitScene(page, 'home')
      assert.equal(await page.evaluate(() => window.__backResult), 'handled')
    }))
    await test('keyboard focus stays on the primary action at checkpoints and recovery', () => usingApp({}, async page => {
      await page.locator('video').evaluate(v => { v.defaultPlaybackRate = v.playbackRate = 8 })
      await page.locator('body').evaluate(body => { body.tabIndex = -1; body.focus() })
      if (await page.locator('.follow-link').count()) {
        await page.keyboard.press('Tab')
        assert(await page.locator('.follow-link').evaluate(el => el === document.activeElement))
      }
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.control), 'play')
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
      const recover = page.getByRole('button', { name: 'Retry playback', exact: true })
      await recover.waitFor()
      assert(await recover.evaluate(button => button === document.activeElement))
      await page.getByRole('button', { name: 'Start from beginning', exact: true }).focus()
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
       await assertChoiceFrame(page, 'navigation-1')
    }))
  }
  if (group === 'all' || group === 'realtime') {
    await test('unaccelerated native Play reaches exact first checkpoint', () => usingApp({ touch: true }, async page => {
      await page.evaluate(()=>{
         window.__openingVisibleTimes=[]
        window.__openingVisibilitySamples=[]
        const sample=()=>{
          const video=document.querySelector('video'), section=document.querySelector('[data-scene]')
           const time=video.currentTime, player=video.getBoundingClientRect(), style=getComputedStyle(video)
           const source=section?.dataset.source
          const covers=element=>{
            if(!element)return false
            const css=getComputedStyle(element), box=element.getBoundingClientRect()
            if(css.visibility!=='visible'||css.display==='none'||Number(css.opacity)!==1
              ||box.left>player.left+0.5||box.top>player.top+0.5||box.right<player.right-0.5||box.bottom<player.bottom-0.5)return false
            return element instanceof HTMLCanvasElement
              ? element.width>0&&element.height>0&&element.getContext('2d').getImageData(0,0,1,1).data[3]===255
              : element.complete&&element.naturalWidth>0
          }
          const covered=covers(document.querySelector('.recording-still'))||covers(document.querySelector('.recording-home'))
          const exposed=video.readyState>=2&&player.width>0&&player.height>0&&style.visibility==='visible'&&style.display!=='none'&&Number(style.opacity)>0&&!covered
          window.__openingVisibilitySamples.push({time,exposed,covered,seeking:video.seeking,status:section?.dataset.status})
          // Record every actually exposed media time, including any out-of-window seek.
           if(exposed)window.__openingVisibleTimes.push({source,time})
          if(section?.dataset.scene!=='navigation'||section?.dataset.status!=='paused')requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      })
      const before=await page.locator('.opening-frame').boundingBox()
      await page.getByRole('button', { name: 'Grand Theft Auto VI', exact: true }).tap()
      await page.locator('[data-scene="navigation"][data-status="paused"]').waitFor({ timeout: 60000 })
      const media = await page.locator('video').evaluate(v => ({ time: v.currentTime, duration: v.duration, width: v.videoWidth, height: v.videoHeight, rate: v.playbackRate, paused: v.paused }))
       assert(media.paused && Math.abs(media.time) < 0.02)
       assert(Math.abs(media.duration - 1.995) < 0.02)
      assert.equal(media.width, 1280)
      assert.equal(media.height, 720)
      assert.equal(media.rate, 1)
      const visible = await page.evaluate(() => window.__openingVisibleTimes)
      assert(visible.length > 100, 'Normal-speed visible frame samples')
      assert(visible.every(sample => OPENING_CLIPS.includes(sample.source)),
        `Only opening clips may be exposed: ${JSON.stringify(visible.slice(-5))}`)
      const ranges = Object.fromEntries(OPENING_CLIPS.map(source => {
        const times = visible.filter(sample => sample.source === source).map(sample => sample.time)
        assert(times.length > 20, `Normal-speed samples cover ${source}`)
        const range = { minimum: Math.min(...times), maximum: Math.max(...times) }
        assert(Number.isFinite(range.minimum) && Number.isFinite(range.maximum), `${source} has finite visible-time evidence`)
        assert(range.minimum < 0.25 && range.maximum > transitionFrames.pages.find(page => `transitions/${page.id}.mp4` === source).duration * 0.9,
          `${source} plays from near its first frame through near its final frame: ${JSON.stringify(range)}`)
        return [source, range]
      }))
      await writeFile(`${out}/normal-speed-opening.json`, JSON.stringify({ ranges, sampleCount: visible.length,
        samples: await page.evaluate(() => window.__openingVisibilitySamples) }, null, 2))
      assert(!visible.some(sample => sample.source === 'gta6-opening.mp4'), 'Recorded setup must not be exposed during opening')
      const after=await page.locator('.opening-frame').boundingBox()
      for(const key of ['x','y','width','height'])assert(Math.abs(before[key]-after[key])<0.01,`Stage ${key} changed on Play`)
      await assertRecordedFrame(page,'navigation-0')
    }))
  }
} finally {
  try {
    await browser.close()
  } finally {
    await writeFile(`${out}/results.json`, JSON.stringify({ artifactType: appDirectory ? 'APP_DIR' : 'APK',
      artifactPath: appDirectory || apk, sha256, generated: new Date().toISOString(), group, filter, results }, null, 2))
  }
}
assert(results.length > 0, 'No checks selected; verify AUDIT_GROUP and AUDIT_FILTER')
console.log(`${results.filter(r => r.status === 'PASS').length}/${results.length} checks passed; evidence: ${out}`)
if (results.some(r => r.status === 'FAIL')) process.exitCode = 1
