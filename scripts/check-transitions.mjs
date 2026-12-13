import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Exercise only packaged files, with no source overlay, dependency install or server.
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')('playwright')
const apk = resolve(process.env.APK_PATH || 'public/ps5-emulator.apk')
const appDirectory = process.env.APP_DIR && resolve(process.env.APP_DIR)
const out = process.env.AUDIT_OUT ? resolve(process.env.AUDIT_OUT) : await mkdtemp('/tmp/opencode/gta6-transitions-audit-')
const filter = process.env.AUDIT_FILTER
const fixtures = JSON.parse(await readFile(new URL('./fixtures/transitions.frames.json', import.meta.url), 'utf8'))
let apkSha256 = null, entries = null
if (!appDirectory) {
  const apkBytes = await readFile(apk)
  apkSha256 = createHash('sha256').update(apkBytes).digest('hex')
  entries = execFileSync('python3', ['-c', `import zipfile,json,base64,sys,io
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
 print(json.dumps({n[11:]:base64.b64encode(z.read(n)).decode() for n in z.namelist() if n.startswith('assets/www/') and not n.endswith('/')}))`], { input: apkBytes, maxBuffer: 192 * 1024 * 1024 })
}
const files = Object.create(null)
if (appDirectory) {
  for (const entry of await readdir(appDirectory, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      const name = resolve(entry.parentPath || entry.path, entry.name).slice(appDirectory.length + 1)
      files[name] = await readFile(resolve(appDirectory, name))
    }
  }
} else Object.assign(files, Object.fromEntries(Object.entries(JSON.parse(entries)).map(([name, data]) => [name, Buffer.from(data, 'base64')])))
const treeHash = appDirectory ? createHash('sha256') : null
if (treeHash) {
  for (const name of Object.keys(files).sort()) {
    treeHash.update(`${name}\0${files[name].length}\0`).update(files[name])
  }
}
const identity = appDirectory
  ? { type: 'APP_DIR', path: appDirectory, sha256: treeHash.digest('hex'),
    hashFormat: 'Relative filenames sorted by UTF-16 code units; each UTF-8 filename + NUL + decimal byte length + NUL + file bytes' }
  : { type: 'APK', path: apk, sha256: apkSha256, hashFormat: 'Exact APK bytes' }
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp4: 'video/mp4', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' }
const results = []
await mkdir(out, { recursive: true })
assert.equal((await readdir(out)).length, 0, `AUDIT_OUT must be new or empty: ${out}`)
const browser = await chromium.launch()

async function test(name, run) {
  if (filter && !name.includes(filter)) return
  const started = Date.now()
  try {
    await run()
    results.push({ name, status: 'PASS', ms: Date.now() - started })
    console.log(`PASS ${name}`)
  } catch (error) {
    results.push({ name, status: 'FAIL', ms: Date.now() - started, error: error.stack })
    console.error(`FAIL ${name}: ${error.message}`)
  }
}

async function usingApp(options, run) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 751 }, serviceWorkers: 'block', hasTouch: !!options.touch,
    ...(options.native === false ? {} : { userAgent: 'Mozilla/5.0 Chrome/145.0.0.0 GTA6EmulatorApp/1.8' }) })
  const missing = [], external = [], errors = [], transitionRequests = [], injectedFailures = []
  let mode = options.mode
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'appassets.androidplatform.net') { external.push(url.href); return route.abort() }
    const path = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html'
    let body = files[path]
    if (path === options.badFile) {
      if (mode === 'http-error') {
        await route.fulfill({ status: 503, body: 'Injected missing transition' })
        injectedFailures.push({ path, status: 503 })
        return
      }
      if (mode === 'corrupt') body = Buffer.from('Not an MP4')
    }
    if (!body) { missing.push(path); return route.fulfill({ status: 404, body: 'Missing bundled asset' }) }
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
  await context.addInitScript(() => {
    window.__transitions = { plays: [], created: 0, revoked: 0, maxLive: 0, live: new Set() }
    const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL)
    URL.createObjectURL = blob => {
      const url = create(blob)
      window.__transitions.created++
      window.__transitions.live.add(url)
      window.__transitions.maxLive = Math.max(window.__transitions.maxLive, window.__transitions.live.size)
      return url
    }
    URL.revokeObjectURL = url => {
      window.__transitions.revoked++
      window.__transitions.live.delete(url)
      return revoke(url)
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (this.dataset.player === 'startup') return play.call(this)
      window.__transitions.plays.push({ source: this.currentSrc, time: this.currentTime, muted: this.muted, volume: this.volume })
      const rate = window.__transitionRate || 1
      this.defaultPlaybackRate = this.playbackRate = rate
      return play.call(this)
    }
    // A small deterministic image signature keeps per-frame sampling synchronous.
    window.__frameSignature = source => {
      const canvas = document.createElement('canvas')
      canvas.width = 64; canvas.height = 36
      const context = canvas.getContext('2d', { willReadFrequently: true })
      context.drawImage(source, 0, 0, canvas.width, canvas.height)
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
      let hash = 2166136261
      for (let index = 0; index < pixels.length; index++) hash = Math.imul(hash ^ pixels[index], 16777619)
      return (hash >>> 0).toString(16).padStart(8, '0')
    }
    const frameExposure = video => {
      const rect = video.getBoundingClientRect(), x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
      const inViewport = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight
      const styles = new Map()
      const styleOf = element => {
        if (!styles.has(element)) styles.set(element, getComputedStyle(element))
        return styles.get(element)
      }
      const describe = element => element ? `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${element.getAttribute('class') ? `.${element.getAttribute('class').trim().replace(/\s+/g, '.')}` : ''}` : null
      const appearance = element => {
        const style = styleOf(element), box = element.getBoundingClientRect()
        let effectiveOpacity = 1, rendered = true
        for (let node = element; node; node = node.parentElement) {
          const ancestor = styleOf(node)
          effectiveOpacity *= Number(ancestor.opacity)
          if (ancestor.display === 'none' || ancestor.contentVisibility === 'hidden') rendered = false
        }
        const atCenter = inViewport && box.width > 0 && box.height > 0 && x >= box.left && x < box.right && y >= box.top && y < box.bottom
        return { visibility: style.visibility, display: style.display, opacity: style.opacity, pointerEvents: style.pointerEvents,
          effectiveOpacity, atCenter, visible: rendered && style.visibility === 'visible' && effectiveOpacity > 0 && atCenter }
      }
      const player = video.closest('.video-frame')
      const stills = [...(player?.querySelectorAll('.recording-still') || [])]
      const homes = [...(player?.querySelectorAll('.recording-home') || [])]
      const layers = [
        ...stills.map(element => ({ element, kind: 'recording-still' })),
        ...homes.map(element => ({ element, kind: 'home' })),
      ].map(layer => ({ ...layer, ...appearance(layer.element) }))
      const videoAppearance = appearance(video), target = document.elementFromPoint(x, y)
      // Hit testing normally skips pointer-events:none covers. Enable only the video/known painted layers
      // synchronously, then restore their exact inline styles; do not assume control overlays are transparent.
      const probes = [video, ...layers.filter(layer => layer.visible).map(layer => layer.element)]
      const previous = probes.map(element => [element, element.getAttribute('style')])
      let stack
      try {
        for (const element of probes) element.style.setProperty('pointer-events', 'auto', 'important')
        stack = document.elementsFromPoint(x, y)
      } finally {
        for (const [element, inlineStyle] of previous) {
          if (inlineStyle === null) element.removeAttribute('style')
          else element.setAttribute('style', inlineStyle)
        }
      }
      const videoIndex = stack.indexOf(video)
      const covers = layers.map(({ element, ...layer }) => ({ ...layer, element: describe(element),
        covering: layer.visible && videoIndex >= 0 && stack.indexOf(element) >= 0 && stack.indexOf(element) < videoIndex }))
      // An ancestor hit is acceptable only when the probe puts the video itself on top. Its background
      // paints below its video descendant; a sibling control/cover is never silently whitelisted.
      const transparentAncestor = target !== video && !!target?.contains(video) && stack[0] === video
      const recordingStillCovering = covers.some(layer => layer.kind === 'recording-still' && layer.covering)
      const homeCovering = covers.some(layer => layer.kind === 'home' && layer.covering)
      return { ...videoAppearance, center: { x, y, target: describe(target), probeTarget: describe(stack[0]),
        targetIsVideo: target === video, targetIsTransparentAncestor: transparentAncestor },
        recordingStillCount: stills.length, homeCount: homes.length, recordingStillCovering, homeCovering, covers,
        exposed: stills.length === 1 && videoAppearance.visible && videoAppearance.effectiveOpacity >= 0.99 && stack[0] === video
          && (target === video || transparentAncestor) && !recordingStillCovering && !homeCovering }
    }
    window.__frameExposure = frameExposure
    let samplingGeneration = 0, samplingVideo, samplingHandle
    window.__stopTransition = () => {
      window.__sampling = false
      samplingGeneration++
      if (samplingHandle !== undefined) samplingVideo.cancelVideoFrameCallback(samplingHandle)
      samplingHandle = undefined
    }
    window.__watchTransition = () => {
      window.__stopTransition()
      const video = document.querySelector('video')
      const generation = samplingGeneration, seenTimes = new Set(), seenFrames = new Set()
      samplingVideo = video
      window.__samples = []
      window.__sampling = true
      const sample = (_, metadata) => {
        if (!window.__sampling || generation !== samplingGeneration) return
        samplingHandle = undefined
        const section = document.querySelector('[data-scene]')
        if (section?.dataset.status === 'playing') {
          const source = new URL(video.currentSrc).pathname.replace(/^\//, '')
          const timeKey = `${source}\0${metadata.mediaTime}`, frameKey = `${source}\0${metadata.presentedFrames}`
          if (!seenTimes.has(timeKey) && !seenFrames.has(frameKey)) {
            seenTimes.add(timeKey); seenFrames.add(frameKey)
            window.__samples.push({ source, time: metadata.mediaTime, presentedFrames: metadata.presentedFrames, generation,
              hash: window.__frameSignature(video), exposure: frameExposure(video) })
          }
        }
        samplingHandle = video.requestVideoFrameCallback(sample)
      }
      samplingHandle = video.requestVideoFrameCallback(sample)
      return generation
    }
  })
  const page = await context.newPage()
  context.on('request', request => {
    const path = new URL(request.url()).pathname.replace(/^\//, '')
    if (path.startsWith('transitions/')) transitionRequests.push(path)
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto('https://appassets.androidplatform.net/index.html')
    if (await page.locator('[data-phase="startup"]').count()) await page.keyboard.press('Escape')
    await waitScene(page, 'home')
    await run(page, { context, setMode: value => { mode = value }, transitionRequests, injectedFailures })
    assert.deepEqual(missing, [], 'No absent runtime asset requests')
    assert.deepEqual(external, [], 'No network dependencies')
    assert.deepEqual(errors, [], 'No uncaught page errors')
  } catch (error) {
    const state = await page.evaluate(() => {
      const video = document.querySelector('video'), section = document.querySelector('[data-scene]')
      return { scene: section?.dataset, time: video?.currentTime, duration: video?.duration, source: video?.currentSrc,
        paused: video?.paused, ready: video?.readyState, error: video?.error?.message }
    }).catch(() => null)
    error.message += `\nState: ${JSON.stringify(state)}`
    throw error
  } finally {
    await context.close()
  }
}

const waitScene = (page, scene) => page.locator(`[data-scene="${scene}"][data-status="paused"]`).waitFor({ timeout: 30000 })
const state = page => page.locator('[data-scene]').evaluate(el => ({ ...el.dataset }))
const stored = (page, key) => page.evaluate(key => JSON.parse(localStorage.getItem('gta6-emulator-system-v1')).setup[key], key)
async function navigation(page) {
  await page.evaluate(() => { window.__transitionRate = 8 })
  await page.getByRole('button', { name: 'Play Game', exact: true }).click()
  await waitScene(page, 'navigation')
  await page.evaluate(() => { window.__transitionRate = 1 })
}
async function text(page) {
  await navigation(page)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await waitScene(page, 'text')
}
async function clickArrow(page, scene, forward) {
  const label = scene === 'navigation' ? `${forward ? 'Next' : 'Previous'} navigation option` : `${forward ? 'Next' : 'Previous'} option`
  await page.getByRole('button', { name: label, exact: true }).click()
  await waitScene(page, scene)
}
async function decode(page, file, times) {
  return page.evaluate(async ({ file, times }) => {
    const video = document.createElement('video')
    video.muted = true; video.preload = 'auto'
    video.src = new URL(file, document.baseURI).href
    await new Promise((resolve, reject) => { video.onloadeddata = resolve; video.onerror = reject })
    const frames = []
    for (const time of times) {
      const target = time === 'end' ? video.duration - 0.001 : time
      video.currentTime = target
      await new Promise((resolve, reject) => {
        const started = performance.now()
        const timer = setInterval(() => {
          if (video.error || performance.now() - started > 5000) { clearInterval(timer); reject(new Error('Independent frame decode failed')) }
          else if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - target) < 0.002) { clearInterval(timer); resolve() }
        }, 10)
      })
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      frames.push({ time: video.currentTime })
    }
    const duration = video.duration
    video.removeAttribute('src'); video.load()
    return { duration, frames }
  }, { file, times })
}
const rgbaHash = async page => page.locator('.recording-still').evaluate(async canvas => {
  const bytes = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return { width: canvas.width, height: canvas.height, rgbaSha256: [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('') }
})
const assertDecodedFixture = fixture => {
  assert(Array.isArray(fixture.frames) && fixture.frames.length >= 3,
    `Fixture must contain independent start/mid/end decoded frames: ${fixture.id}`)
  assert(fixture.frames.every((frame, index) => !index || frame.actualTime >= fixture.frames[index - 1].actualTime),
    `Fixture timestamps must be forward ordered: ${fixture.id}`)
  assert(new Set(fixture.frames.map(frame => frame.rgbaSha256)).size >= 3,
    `Fixture must contain distinct decoded RGBA frames: ${fixture.id}`)
}
const assertExposedFrames = (samples, label, minimumDistinct = 2) => {
  // These signatures prove exposed changing pixels, not independently matched intermediate content.
  // Unvalidated epsilon-seeks at arbitrary VFR/frame boundaries could select adjacent frames; keep exact endpoint fixtures.
  assert(samples.every(sample => sample.exposure.recordingStillCount === 1), `${label}: player must contain exactly one recording-still`)
  const exposed = samples.filter(sample => sample.exposure.exposed)
  const distinct = new Set(exposed.map(sample => sample.hash)).size
  const uniqueTimes = new Set(exposed.map(sample => `${sample.source}\0${sample.time}`)).size
  const uniqueFrames = new Set(exposed.filter(sample => Number.isInteger(sample.presentedFrames)).map(sample => `${sample.source}\0${sample.presentedFrames}`)).size
  assert(exposed.length >= 5 && uniqueTimes >= 5 && uniqueFrames >= 5 && distinct >= minimumDistinct,
    `${label} must expose at least five frames with ${minimumDistinct} distinct pixel signatures, not just hidden decoder frames: ${JSON.stringify({
      sampled: samples.length, exposed: exposed.length, uniqueTimes, uniqueFrames, distinct,
      blocked: samples.filter(sample => !sample.exposure.exposed).slice(0, 3),
    })}`)
}
async function assertEndpoint(page, file, time = 'end') {
  const expected = fixtures.samples.find(sample => sample.source === file && sample.time === time)
  assert(expected, `Missing independently decoded fixture: ${file} at ${time}`)
  const actual = await rgbaHash(page)
  assert.equal(actual.width, expected.width)
  assert.equal(actual.height, expected.height)
  assert.equal(actual.rgbaSha256, expected.rgbaSha256, `Held frame must match independently decoded ${file} at ${time}`)
  assert(await page.locator('video').evaluate(v => v.paused), 'Settled setup has no continuing playback/audio')
}
async function assertTextCommit(page, selection, source, rgba, plays) {
  await waitScene(page, 'text')
  const current = await state(page)
  assert.equal(current.status, 'paused', 'No late transition state replaces the committed scene')
  assert.equal(current.textSize, String(selection), 'Rendered selection remains committed')
  assert.equal(current.source, source, 'No cancelled source is revived')
  assert.equal(await stored(page, 'textSize'), selection, 'Saved selection remains committed')
  assert.deepEqual(await rgbaHash(page), rgba, 'The exact committed RGBA frame is restored')
  await assertEndpoint(page, source)
  assert.equal(await page.evaluate(() => window.__transitions.plays.length), plays, 'Cancellation and app switches never start late playback')
}
async function exposureCoverControl(page, kind) {
  await text(page)
  await assertEndpoint(page, 'transitions/text-page.mp4')
  await page.evaluate(() => { window.__transitionRate = 0.25; window.__watchTransition() })
  await page.locator('[data-control="right"]').click()
  await page.waitForFunction(() => document.querySelector('[data-scene]')?.dataset.status === 'playing'
    && window.__samples.filter(sample => sample.exposure.exposed).length >= 5)
  await page.evaluate(kind => {
    const video = document.querySelector('video'), player = video.closest('.video-frame')
    const still = player.querySelector('.recording-still')
    const originalStill = still.getAttribute('style')
    let layer = still
    if (kind === 'home') {
      // Use the real home image source/class; its Play controls are absent on the text scene.
      layer = document.createElement('img')
      layer.className = 'recording-home'
      layer.src = new URL('gta6-home.jpg', document.baseURI).href
      layer.style.setProperty('visibility', 'hidden', 'important')
      player.append(layer)
    }
    window.__exposureControl = { layer, still, originalStill, added: kind === 'home' }
    still.style.setProperty('visibility', 'hidden', 'important')
  }, kind)
  try {
    if (kind === 'home') await page.locator('.recording-home').evaluate(image => image.decode())
    const baseline = await page.evaluate(() => window.__frameExposure(document.querySelector('video')))
    assert.equal(baseline.recordingStillCount, 1)
    assert.equal(baseline.exposed, true, 'With both known covers hidden, the playing video center is exposed')
    const blocked = await page.evaluate(() => {
      const { layer } = window.__exposureControl
      for (const [name, value] of Object.entries({ position: 'absolute', inset: '0px', width: '100%', height: '100%',
        display: 'block', visibility: 'visible', opacity: '1', 'z-index': '2147483647', 'pointer-events': 'none' })) {
        layer.style.setProperty(name, value, 'important')
      }
      const inlineStyle = layer.getAttribute('style')
      return { inlineStyle, exposure: window.__frameExposure(document.querySelector('video')),
        restoredStyle: layer.getAttribute('style'), playControls: document.querySelectorAll('[data-control="play"]').length }
    })
    assert.equal(blocked.exposure.exposed, false, 'A known visual cover cannot pass via pointer-events:none')
    assert.equal(blocked.exposure[kind === 'home' ? 'homeCovering' : 'recordingStillCovering'], true)
    assert.equal(blocked.restoredStyle, blocked.inlineStyle, 'Exposure sampling restores exact cover styles')
    assert.equal(blocked.playControls, 0, 'Cover detection does not depend on a Play button')
    await page.screenshot({ path: `${out}/exposure-${kind}-cover.png` })
    await writeFile(`${out}/exposure-${kind}-control.json`, JSON.stringify({ identity, baseline, blocked }, null, 2))
  } finally {
    await page.evaluate(() => {
      window.__stopTransition()
      const control = window.__exposureControl
      if (control.added) control.layer.remove()
      if (control.originalStill === null) control.still.removeAttribute('style')
      else control.still.setAttribute('style', control.originalStill)
      delete window.__exposureControl
    })
  }
}

try {
  await test('bundled app contains every confirmed directional clip, not still-only setup', async () => {
    for (const fixture of [...fixtures.clips, ...fixtures.pages]) {
      const path = `transitions/${fixture.id}.mp4`
      assert(files[path], `Missing required captioned clip: ${path}`)
      if (fixture.sha256) assert.equal(createHash('sha256').update(files[path]).digest('hex'), fixture.sha256, `Original bytes: ${path}`)
    }
  })
  await test('Transition sampler start/stop/restart rejects stale generations and duplicate presented frames', () => usingApp({ native: false }, async page => {
    const evidence = await page.evaluate(() => {
      const video = document.querySelector('video'), section = document.querySelector('[data-scene]')
      const properties = ['requestVideoFrameCallback', 'cancelVideoFrameCallback', 'currentSrc']
      const previous = properties.map(key => [key, Object.getOwnPropertyDescriptor(video, key)])
      const callbacks = new Map(), cancelled = []
      const originalStatus = section.dataset.status
      const originalSignature = window.__frameSignature
      let next = 0
      try {
        // This is a callback-lifecycle control, not decoded-media evidence.
        window.__frameSignature = () => 'sampler-control'
        Object.defineProperties(video, {
          requestVideoFrameCallback: { configurable: true, value: callback => { callbacks.set(++next, callback); return next } },
          cancelVideoFrameCallback: { configurable: true, value: handle => cancelled.push(handle) },
          currentSrc: { configurable: true, value: 'https://appassets.androidplatform.net/transitions/sampler-control.mp4' },
        })
        section.dataset.status = 'playing'
        window.__watchTransition()
        const staleHandle = next, stale = callbacks.get(staleHandle)
        window.__stopTransition()
        const generation = window.__watchTransition(), activeHandle = next
        // Invoke an already queued callback even though cancellation was requested.
        stale(0, { mediaTime: 0.1, presentedFrames: 1 })
        const afterStale = { samples: window.__samples.length, requests: next }
        callbacks.get(activeHandle)(0, { mediaTime: 0.2, presentedFrames: 2 })
        const afterActive = window.__samples.length
        callbacks.get(next)(0, { mediaTime: 0.2, presentedFrames: 3 })
        const afterDuplicateTime = window.__samples.length
        callbacks.get(next)(0, { mediaTime: 0.3, presentedFrames: 2 })
        const afterDuplicateFrame = window.__samples.length
        callbacks.get(next)(0, { mediaTime: 0.4, presentedFrames: 4 })
        const samples = window.__samples.map(({ generation, time, presentedFrames }) => ({ generation, time, presentedFrames }))
        const stopped = callbacks.get(next)
        window.__stopTransition()
        const requestsAtStop = next
        stopped(0, { mediaTime: 0.5, presentedFrames: 5 })
        return { generation, staleHandle, activeHandle, cancelled, afterStale, afterActive, afterDuplicateTime, afterDuplicateFrame,
          samples, samplesAfterStop: window.__samples.length, requestsAtStop, requestsAfterStop: next }
      } finally {
        window.__stopTransition()
        window.__frameSignature = originalSignature
        section.dataset.status = originalStatus
        for (const [key, descriptor] of previous) {
          if (descriptor) Object.defineProperty(video, key, descriptor)
          else delete video[key]
        }
      }
    })
    assert(evidence.cancelled.includes(evidence.staleHandle), 'Stop cancels the outstanding callback handle')
    assert.deepEqual(evidence.afterStale, { samples: 0, requests: evidence.activeHandle }, 'An old generation cannot append or rearm after restart')
    assert.equal(evidence.afterActive, 1)
    assert.equal(evidence.afterDuplicateTime, 1, 'Duplicate media timestamps do not inflate frame counts')
    assert.equal(evidence.afterDuplicateFrame, 1, 'Duplicate presented-frame IDs do not inflate frame counts')
    assert.deepEqual(evidence.samples, [
      { generation: evidence.generation, time: 0.2, presentedFrames: 2 },
      { generation: evidence.generation, time: 0.4, presentedFrames: 4 },
    ])
    assert.equal(evidence.samplesAfterStop, 2)
    assert.equal(evidence.requestsAfterStop, evidence.requestsAtStop, 'A stopped generation never rearms')
    await writeFile(`${out}/sampler-generation-control.json`, JSON.stringify({ identity, evidence }, null, 2))
  }))
  await test('Exposure control rejects the real recording-still cover with pointer-events:none', () => usingApp({ native: false }, page => exposureCoverControl(page, 'still')))
  await test('Exposure control rejects the real home image cover without Play controls and with pointer-events:none', () => usingApp({ native: false }, page => exposureCoverControl(page, 'home')))
  await test('Exposure invariant rejects duplicate recording-still layers in the player', () => usingApp({ native: false }, async page => {
    const exposure = await page.evaluate(() => {
      const video = document.querySelector('video'), player = video.closest('.video-frame')
      const duplicate = player.querySelector('.recording-still').cloneNode()
      duplicate.style.setProperty('visibility', 'hidden', 'important')
      player.append(duplicate)
      try { return window.__frameExposure(video) } finally { duplicate.remove() }
    })
    assert.equal(exposure.recordingStillCount, 2)
    assert.equal(exposure.exposed, false)
    assert.throws(() => assertExposedFrames([{ exposure }], 'Duplicate-still control'), /exactly one recording-still/,
      'Duplicate layers fail the explicit invariant rather than silently choosing one')
  }))
  await test('Play runs both supplied opening clips in order then holds the first navigation frame', () => usingApp({ native: false }, async (page, { transitionRequests }) => {
    assert.deepEqual(transitionRequests, [], 'No transition media is fetched or preloaded on the home screen')
    assert.equal(await page.locator('video').evaluate(video => video.currentSrc), '', 'Home does not attach a transition source before Play')
    await page.evaluate(() => { window.__transitionRate = 8; window.__watchTransition() })
    await page.getByRole('button', { name: 'Play Game', exact: true }).click()
    await waitScene(page, 'navigation')
    const samples = await page.evaluate(() => { window.__stopTransition(); return window.__samples })
    await writeFile(`${out}/opening-frame-order.json`, JSON.stringify({ identity, samples }, null, 2))
    const expectedOrder = ['transitions/loading.mp4', 'transitions/loading-page.mp4']
    assert.deepEqual([...new Set(samples.map(sample => sample.source))], expectedOrder,
      'The actual decoded opening sequence contains both supplied clips in order, with no old-recording segment')
    for (const file of expectedOrder) {
      const fixture = fixtures.pages.find(page => `transitions/${page.id}.mp4` === file)
      const actual = samples.filter(sample => sample.source === file)
      assert(fixture, `Opening clip metadata exists: ${file}`)
      assertDecodedFixture(fixture)
      assert(actual.length >= 5 && new Set(actual.map(sample => sample.hash)).size >= 4,
        `${file} displays multiple distinct decoded frames rather than skipping or seeking over it`)
      assertExposedFrames(actual, file, 4)
      assert(actual[0].time < fixture.duration * 0.15 && actual.at(-1).time > fixture.duration * 0.7,
        `${file} starts at its first frames and plays through most of its duration`)
      assert(actual.every((sample, index) => !index || sample.time >= actual[index - 1].time - 0.001),
        `${file} displays decoded frames in forward timestamp order`)
    }
    assert.deepEqual([...new Set(transitionRequests)].slice(0, 2), expectedOrder, 'Opening media requests remain sequential')
    await assertEndpoint(page, 'transitions/navigation-dynamic-to-compass.mp4', 0)
    assert.equal((await state(page)).source, 'transitions/navigation-dynamic-to-compass.mp4')
    assert(await page.locator('video').evaluate(video => video.paused), 'The first navigation option is held, never auto-consumed')
  }))
  for (const touch of [false, true]) {
    await test(`${touch ? 'native-touch' : 'browser-mouse'} bounded arrows preserve first/last geometry without wrapping`, () => usingApp({ native: touch, touch }, async page => {
      await navigation(page)
      for (const [scene, key, count] of [['navigation', 'navigation', 3], ['text', 'textSize', 4]]) {
        if (scene === 'text') { await page.getByRole('button', { name: 'Continue', exact: true }).click(); await waitScene(page, scene) }
        const left = page.locator('[data-control="left"]'), right = page.locator('[data-control="right"]')
        const before = await left.boundingBox()
        assert.equal(await left.getAttribute('aria-disabled'), 'true')
        await left.evaluate(button => button.click())
        assert.equal(await stored(page, key), 0)
        for (let index = 1; index < count; index++) await clickArrow(page, scene, true)
        assert.equal(await right.getAttribute('aria-disabled'), 'true')
        await right.evaluate(button => button.click())
        assert.equal(await stored(page, key), count - 1)
        assert.deepEqual(await left.boundingBox(), before, 'Hit area stays in recorded coordinates at bounds')
      }
    }))
  }
  await test('all ten directional transitions actually play source frames in order and hold their exact endpoint', () => usingApp({ native: false }, async (page, { context }) => {
    await navigation(page)
    await assertEndpoint(page, 'transitions/navigation-dynamic-to-compass.mp4', 0)
    const evidence = []
    for (const fixture of fixtures.clips) {
      assertDecodedFixture(fixture)
      if (fixture.scene === 'text' && (await state(page)).scene === 'navigation') {
        await page.getByRole('button', { name: 'Continue', exact: true }).click(); await waitScene(page, 'text')
      }
      assert.equal(await stored(page, fixture.key), fixture.from)
      await page.evaluate(() => window.__watchTransition())
      await clickArrow(page, fixture.scene, fixture.to > fixture.from)
      const samples = await page.evaluate(() => { window.__stopTransition(); return window.__samples })
      const file = `transitions/${fixture.id}.mp4`
      const actual = samples.filter(sample => sample.source === file)
      assert(actual.length >= 5, `${fixture.id} must expose multiple actual decoded playback frames, not a direct seek`)
      assertExposedFrames(actual, fixture.id)
      const metadata = await decode(page, file, ['end'])
      assert(actual[0].time < metadata.duration * 0.25,
        `${fixture.id} playback includes the beginning: ${JSON.stringify(actual.map(sample => sample.time))}`)
      assert(actual.at(-1).time > metadata.duration * 0.65, 'Playback includes the end')
      assert(new Set(actual.map(sample => sample.hash)).size >= 2,
        `Several distinct decoded frames actually played: ${JSON.stringify(actual.map(({ time, hash }) => ({ time, hash })))}`)
      assert(actual.every((sample, index) => !index || sample.time >= actual[index - 1].time - 0.001),
        `Media time stays in forward timestamp order through the clip: ${JSON.stringify(actual.map(sample => sample.time))}`)
      assert(await page.locator('video').evaluate(v => !v.muted && v.volume > 0), `${fixture.id} must not be muted`)
      assert.equal(await stored(page, fixture.key), fixture.to)
      await assertEndpoint(page, file)
      evidence.push({ clip: fixture.id, frames: actual.length, first: actual[0].time, last: actual.at(-1).time,
        distinctFrames: new Set(actual.map(sample => sample.hash)).size,
        exposedFrames: actual.filter(sample => sample.exposure.exposed).length,
        sequence: actual.map(sample => ({ time: sample.time, presentedFrames: sample.presentedFrames, generation: sample.generation,
          signature: sample.hash, exposure: sample.exposure })) })
    }
    await writeFile(`${out}/directional-frame-order.json`, JSON.stringify({ identity, apk: appDirectory ? null : apk, appDirectory, apkSha256, evidence }, null, 2))
  }))
  await test('original supplied transitions retain decodable non-silent AAC; forward playback does not mute it', () => usingApp({ native: false }, async page => {
    const clips = [...fixtures.clips.filter(clip => clip.sha256 && !clip.reversedFrom), ...fixtures.pages]
    const audio = await page.evaluate(async clips => {
      const context = new AudioContext()
      const result = []
      for (const clip of clips) {
        const response = await fetch(`transitions/${clip.id}.mp4`)
        if (!response.ok) throw new Error(`Missing supplied original: ${clip.id}`)
        const decoded = await context.decodeAudioData(await response.arrayBuffer())
        const channels = Array.from({ length: decoded.numberOfChannels }, (_, channel) => channel)
        const rms = channels.map(channel => {
          const samples = decoded.getChannelData(channel)
          return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)
        })
        result.push({ id: clip.id, channels: decoded.numberOfChannels, rms })
      }
      await context.close()
      return result
    }, clips)
    assert.equal(audio.length, 10)
    assert(audio.every(item => item.channels > 0 && item.rms.some(rms => rms > 0.0001)), JSON.stringify(audio))
    assert(await page.locator('video').evaluate(video => !video.muted && video.volume > 0))
  }))
  await test('Continue plays the supplied text-size page on the default and preserves saved non-default choices', () => usingApp({ native: false }, async (page, { transitionRequests }) => {
    await navigation(page)
    await page.evaluate(() => { window.__watchTransition() })
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await waitScene(page, 'text')
    const samples = await page.evaluate(() => { window.__stopTransition(); return window.__samples })
    const shown = samples.filter(sample => sample.source === 'transitions/text-page.mp4')
    assert(shown.length >= 5 && new Set(shown.map(sample => sample.hash)).size >= 2,
      `The supplied 1.045 s Navigation Continue clip actually plays, not a still-frame seek: ${JSON.stringify(samples)}`)
    assertExposedFrames(shown, 'transitions/text-page.mp4')
    await assertEndpoint(page, 'transitions/text-page.mp4')
    assert.deepEqual(transitionRequests.filter(path => path === 'transitions/text-page.mp4'), ['transitions/text-page.mp4'])

    await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('gta6-emulator-system-v1'))
      stored.setup.textSize = 2
      localStorage.setItem('gta6-emulator-system-v1', JSON.stringify(stored))
    })
    await page.reload()
    if (await page.locator('[data-phase="startup"]').count()) await page.keyboard.press('Escape')
    await waitScene(page, 'home')
    await page.evaluate(() => { window.__transitionRate = 8 })
    await navigation(page)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await waitScene(page, 'text')
    assert.equal(await stored(page, 'textSize'), 2, 'Continue retains the saved Large choice')
    assert.equal(await page.locator('video').evaluate(video => video.currentSrc.endsWith('/transitions/text-medium-to-large.mp4')), true)
    await assertEndpoint(page, 'transitions/text-medium-to-large.mp4')
  }))
  await test('Continue from navigation holds the exact endpoint for each persisted text size 0..3', () => usingApp({ native: false }, async page => {
    const expected = [
      'transitions/text-page.mp4',
      'transitions/text-small-to-medium.mp4',
      'transitions/text-medium-to-large.mp4',
      'transitions/text-large-to-xlarge.mp4',
    ]
    await navigation(page)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await waitScene(page, 'text')
    for (let textSize = 0; textSize < expected.length; textSize++) {
      assert.equal(await stored(page, 'textSize'), textSize, `Saved choice ${textSize} remains selected`)
      assert.equal((await state(page)).textSize, String(textSize), 'Rendered label/scale follows saved preference')
      assert((await page.locator('video').evaluate(video => video.currentSrc)).endsWith(`/${expected[textSize]}`))
      await assertEndpoint(page, expected[textSize])
      if (textSize < expected.length - 1) {
        await page.locator('[data-control="right"]').click()
        await waitScene(page, 'text')
        await page.evaluate(() => window.__gtaBack())
        await waitScene(page, 'navigation')
        await page.getByRole('button', { name: 'Continue', exact: true }).click()
        await waitScene(page, 'text')
      }
    }
  }))
  await test('Small → Subtitles → Back restores the exact text-page endpoint without replay', () => usingApp({}, async page => {
    await text(page)
    await assertEndpoint(page, 'transitions/text-page.mp4')
    const committed = await rgbaHash(page)
    const plays = await page.evaluate(() => window.__transitions.plays.length)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await waitScene(page, 'subtitles')
    assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
    await assertTextCommit(page, 0, 'transitions/text-page.mp4', committed, plays)
    await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
    await assertTextCommit(page, 0, 'transitions/text-page.mp4', committed, plays)
  }))
  await test('Cancelling Small Text → Subtitles restores the exact text-page endpoint across resumes', () => usingApp({}, async page => {
    await text(page)
    await assertEndpoint(page, 'transitions/text-page.mp4')
    const committed = await rgbaHash(page)
    const plays = await page.evaluate(() => window.__transitions.plays.length)
    await page.locator('video').evaluate(video => { Object.defineProperty(video, 'readyState', { configurable: true, value: 1 }) })
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.locator('[data-scene="text"][data-status="seeking"][data-source="gta6-opening.mp4"]').waitFor()
    assert.deepEqual(await rgbaHash(page), committed, 'Pending Subtitles decode keeps the committed Small frame')
    assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
    await page.locator('video').evaluate(video => { delete video.readyState })
    await assertTextCommit(page, 0, 'transitions/text-page.mp4', committed, plays)
    for (let cycle = 0; cycle < 2; cycle++) {
      await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
      await assertTextCommit(page, 0, 'transitions/text-page.mp4', committed, plays)
    }
  }))
  await test('Back during the second opening clip returns home and permanently stops playback', () => usingApp({ native: false }, async page => {
    await page.evaluate(() => { window.__transitionRate = 8 })
    await page.getByRole('button', { name: 'Play Game', exact: true }).click()
    await page.waitForFunction(() => document.querySelector('[data-scene]')?.dataset.status === 'playing'
      && document.querySelector('video')?.currentSrc.endsWith('/transitions/loading-page.mp4'))
    const plays = await page.evaluate(() => window.__transitions.plays.length)
    assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
    await waitScene(page, 'home')
    await page.waitForTimeout(300)
    assert.equal((await state(page)).source, '', 'Back releases the opening source')
    assert.equal(await page.locator('video').evaluate(video => video.paused), true)
    assert.equal(await page.evaluate(() => window.__transitions.plays.length), plays, 'No opening clip resumes after Back')
  }))
  await test('Suspending during the second opening clip returns home on foreground without autoplay', () => usingApp({ native: false }, async page => {
    await page.evaluate(() => { window.__transitionRate = 8 })
    await page.getByRole('button', { name: 'Play Game', exact: true }).click()
    await page.waitForFunction(() => document.querySelector('[data-scene]')?.dataset.status === 'playing'
      && document.querySelector('video')?.currentSrc.endsWith('/transitions/loading-page.mp4'))
    const plays = await page.evaluate(() => window.__transitions.plays.length)
    await page.evaluate(() => window.__gtaPause())
    await page.locator('[data-status="suspended"]').waitFor()
    await page.evaluate(() => window.__gtaResume())
    await waitScene(page, 'home')
    await page.waitForTimeout(300)
    assert.equal((await state(page)).source, '', 'Foreground recovery releases both interrupted opening sources')
    assert.equal(await page.locator('video').evaluate(video => video.paused), true)
    assert.equal(await page.evaluate(() => window.__transitions.plays.length), plays, 'Foreground never restarts opening audio')
  }))
  await test('Failed second opening clip Retry starts that clip at zero and completes the opening chain', () => usingApp({
    native: false, badFile: 'transitions/loading-page.mp4', mode: 'http-error',
  }, async (page, { setMode }) => {
    await page.evaluate(() => { window.__transitionRate = 8 })
    await page.getByRole('button', { name: 'Play Game', exact: true }).click()
    await page.getByRole('button', { name: 'Retry playback' }).waitFor({ timeout: 30000 })
    assert.equal((await state(page)).scene, 'home')
    setMode('valid')
    await page.evaluate(() => { window.__transitionRate = 8; window.__watchTransition() })
    await page.getByRole('button', { name: 'Retry playback' }).click()
    await waitScene(page, 'navigation')
    const samples = await page.evaluate(() => { window.__stopTransition(); return window.__samples })
    const clip = samples.filter(sample => sample.source === 'transitions/loading-page.mp4')
    const metadata = fixtures.pages.find(item => item.id === 'loading-page')
    assert(clip.length >= 5 && new Set(clip.map(sample => sample.hash)).size >= 4,
      'Retry must present multiple distinct decoded frames from the failed second clip')
    assertExposedFrames(clip, 'Retried transitions/loading-page.mp4', 4)
    assert(clip[0].time < metadata.duration * 0.15 && clip.at(-1).time > metadata.duration * 0.7)
    assert(clip.every((sample, index) => !index || sample.time >= clip[index - 1].time - 0.001),
      'Retried second clip plays in forward timestamp order')
    const secondClipPlay = await page.evaluate(() => window.__transitions.plays
      .filter(item => item.source.endsWith('/transitions/loading-page.mp4')).at(-1))
    assert(secondClipPlay && secondClipPlay.time < 0.1, `Retry starts loading-page at t=0: ${JSON.stringify(secondClipPlay)}`)
    assert.equal(secondClipPlay.muted, false, 'Supplied second opening clip remains unmuted')
    await assertEndpoint(page, 'transitions/navigation-dynamic-to-compass.mp4', 0)
  }))
  await test('Native Blob URLs are fully revoked after Home → Play → navigation → text → Back → Home', () => usingApp({}, async page => {
    await page.evaluate(() => { window.__transitionRate = 8 })
    await page.getByRole('button', { name: 'Play Game', exact: true }).click()
    await waitScene(page, 'navigation')
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await waitScene(page, 'text')
    await page.evaluate(() => window.__gtaBack())
    await waitScene(page, 'navigation')
    await page.evaluate(() => window.__gtaBack())
    await waitScene(page, 'home')
    const counts = await page.evaluate(() => ({ created: window.__transitions.created,
      revoked: window.__transitions.revoked, live: window.__transitions.live.size, maxLive: window.__transitions.maxLive }))
    assert(counts.created >= 4, `The full bundled flow uses Blob URLs: ${JSON.stringify(counts)}`)
    assert.equal(counts.live, 0, `No Blob URL remains retained at Home: ${JSON.stringify(counts)}`)
    assert.equal(counts.created, counts.revoked, `Every Blob URL is revoked exactly once: ${JSON.stringify(counts)}`)
    assert(counts.maxLive <= 2, `At most the old and replacement source overlap: ${JSON.stringify(counts)}`)
  }))
  await test('Still cover remains above the player through source seeks and portrait/landscape viewport changes', () => usingApp({ native: false }, async page => {
    await navigation(page)
    await page.locator('video').evaluate(video => { Object.defineProperty(video, 'readyState', { configurable: true, value: 1 }) })
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.locator('[data-status="seeking"]').waitFor()
    for (const viewport of [{ width: 751, height: 1280 }, { width: 1920, height: 1080 }, { width: 1280, height: 751 }]) {
      await page.setViewportSize(viewport)
      const cover = await page.evaluate(() => {
        const video = document.querySelector('video'), canvas = document.querySelector('.recording-still')
        const player = video.getBoundingClientRect(), still = canvas.getBoundingClientRect()
        return { visible: getComputedStyle(canvas).visibility !== 'hidden', canvasZ: getComputedStyle(canvas).zIndex,
          videoZ: getComputedStyle(video).zIndex,
          covers: still.left <= player.left + 0.5 && still.top <= player.top + 0.5
            && still.right >= player.right - 0.5 && still.bottom >= player.bottom - 0.5 }
      })
      assert(cover.visible && Number(cover.canvasZ) > Number(cover.videoZ) && cover.covers,
        `Decoded still covers the video at ${JSON.stringify(viewport)}: ${JSON.stringify(cover)}`)
    }
    await page.locator('video').evaluate(video => { delete video.readyState })
    await waitScene(page, 'text')
    await assertEndpoint(page, 'transitions/text-page.mp4')
  }))
  await test('intent persists during pending decode, Resume settles silently, Back cancels cross-scene target permanently', () => usingApp({}, async page => {
    await text(page)
    const previous = await page.locator('.recording-still').evaluate(c => c.toDataURL())
    await page.locator('video').evaluate(v => { Object.defineProperty(v, 'readyState', { configurable: true, value: 1 }) })
    await page.locator('[data-control="right"]').click()
    await page.locator('[data-status="seeking"]').waitFor()
    assert.equal(await stored(page, 'textSize'), 1, 'Keep agreed intent-before-seek preference policy')
    assert.equal(await page.locator('.recording-still').evaluate(c => c.toDataURL()), previous, 'Last committed frame retained during decode')
    await page.evaluate(() => window.__gtaPause())
    const plays = await page.evaluate(() => window.__transitions.plays.length)
    await page.locator('video').evaluate(v => { delete v.readyState })
    await page.evaluate(() => window.__gtaResume())
    await waitScene(page, 'text')
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    assert.equal(await page.evaluate(() => window.__transitions.plays.length), plays, 'Resume never auto-plays transition/audio')
    await page.locator('video').evaluate(v => { Object.defineProperty(v, 'readyState', { configurable: true, value: 1 }) })
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.locator('[data-status="seeking"]').waitFor()
    await page.evaluate(() => window.__gtaPause())
    await page.evaluate(() => window.__gtaBack())
    await page.locator('video').evaluate(v => { delete v.readyState })
    await waitScene(page, 'text')
    for (let cycle = 0; cycle < 2; cycle++) {
      await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
      await waitScene(page, 'text')
      await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    }
    assert.equal(await stored(page, 'textSize'), 1)
  }))
  await test('Back cancels same-scene choice seeks to the last committed selection across two later resumes', () => usingApp({}, async page => {
    await navigation(page)
    for (const [scene, key, endpoint] of [
      ['navigation', 'navigation', 'transitions/navigation-dynamic-to-compass.mp4'],
      ['text', 'textSize', 'transitions/text-small-to-medium.mp4'],
    ]) {
      if (scene === 'text') {
        await page.getByRole('button', { name: 'Continue', exact: true }).click()
        await waitScene(page, scene)
      }
      await clickArrow(page, scene, true)
      await assertEndpoint(page, endpoint)
      for (const suspendFirst of [false, true]) {
        const previous = await rgbaHash(page)
        const plays = await page.evaluate(() => window.__transitions.plays.length)
        await page.locator('video').evaluate(video => {
          Object.defineProperty(video, 'readyState', { configurable: true, value: 1 })
        })
        await page.locator('[data-control="right"]').click()
        await page.locator('[data-status="seeking"]').waitFor()
        assert.equal(await stored(page, key), 2, 'Pending choice is persisted until explicitly cancelled')
        if (suspendFirst) {
          await page.evaluate(() => window.__gtaPause())
          await page.locator('[data-status="suspended"]').waitFor()
        }
        assert.equal(await page.evaluate(() => window.__gtaBack()), 'handled')
        await page.locator('video').evaluate(video => { delete video.readyState })
        await page.evaluate(() => window.__gtaResume())
        await waitScene(page, scene)
        assert.equal(await stored(page, key), 1, 'Back restores the committed choice, not the cancelled intent')
        assert.deepEqual(await rgbaHash(page), previous, 'Back restores the exact committed RGBA frame')
        for (let cycle = 0; cycle < 2; cycle++) {
          await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
          await waitScene(page, scene)
          assert.equal(await stored(page, key), 1, 'Later app switches cannot resurrect the cancelled selection')
          await assertEndpoint(page, endpoint)
        }
        assert.equal(await page.evaluate(() => window.__transitions.plays.length), plays,
          'Cancelled decode never starts transition/audio through a late continuation')
      }
    }
  }))
  await test('Back cancels a reverse-direction text-size transition and restores its committed endpoint', () => usingApp({}, async page => {
    await text(page)
    await clickArrow(page, 'text', true)
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    const committed = await rgbaHash(page)
    await page.locator('video').evaluate(video => {
      Object.defineProperty(video, 'readyState', { configurable: true, value: 1 })
    })
    await page.locator('[data-control="left"]').click()
    await page.locator('[data-status="seeking"]').waitFor()
    assert.equal(await stored(page, 'textSize'), 0, 'Reverse transition intent is recorded before decoding')
    await page.evaluate(() => window.__gtaBack())
    await page.locator('video').evaluate(video => { delete video.readyState })
    await waitScene(page, 'text')
    assert.equal(await stored(page, 'textSize'), 1, 'Back restores the committed size after a reverse seek')
    assert.deepEqual(await rgbaHash(page), committed, 'Reverse cancellation returns to the exact committed RGBA')
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
  }))
  await test('Back during real-playing reverse text-size media restores the committed frame across app switches', () => usingApp({ native: false }, async page => {
    await text(page)
    await clickArrow(page, 'text', true)
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    const committed = await rgbaHash(page)
    const playsBefore = await page.evaluate(() => window.__transitions.plays.length)
    await page.evaluate(() => { window.__transitionRate = 0.25; window.__watchTransition() })
    await page.locator('[data-control="left"]').click()
    await page.waitForFunction(() => {
      const video = document.querySelector('video')
      const samples = window.__samples.filter(sample => sample.source === 'transitions/text-medium-to-small.mp4' && sample.exposure.exposed)
      return document.querySelector('[data-scene]')?.dataset.status === 'playing' && !video.paused
        && samples.length >= 5 && new Set(samples.map(sample => sample.hash)).size >= 2
    })
    await page.screenshot({ path: `${out}/reverse-playing-visible.png` })
    const cancellation = await page.evaluate(() => {
      const video = document.querySelector('video'), section = document.querySelector('[data-scene]')
      window.__stopTransition()
      const evidence = { status: section.dataset.status, source: section.dataset.source, selection: section.dataset.textSize,
        time: video.currentTime, duration: video.duration, paused: video.paused, plays: window.__transitions.plays.length,
        samples: window.__samples.filter(sample => sample.source === 'transitions/text-medium-to-small.mp4') }
      return { ...evidence, back: window.__gtaBack() }
    })
    await writeFile(`${out}/reverse-playing-back.json`, JSON.stringify({ identity, cancellation }, null, 2))
    assert.equal(cancellation.status, 'playing', 'Back interrupts real playback, not a pending seek')
    assert.equal(cancellation.source, 'transitions/text-medium-to-small.mp4')
    assert.equal(cancellation.selection, '0', 'Reverse intent was persisted before Back')
    assert.equal(cancellation.paused, false)
    assert(cancellation.time > 0 && cancellation.time < cancellation.duration - 0.05, 'Back precedes the natural reverse endpoint')
    assert.equal(cancellation.plays, playsBefore + 1, 'The reverse clip actually started once')
    assert.equal(cancellation.back, 'handled')
    assertExposedFrames(cancellation.samples, 'Interrupted reverse playback')
    await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, cancellation.plays)
    for (let cycle = 0; cycle < 2; cycle++) {
      await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
      await waitScene(page, 'text')
      await page.waitForTimeout(300)
      await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, cancellation.plays)
    }
  }))
  await test('Retry after a one-shot playing-frame capture failure restores the committed endpoint without replay', () => usingApp({ native: false }, async page => {
    await text(page)
    await clickArrow(page, 'text', true)
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    const committed = await rgbaHash(page)
    const playsBefore = await page.evaluate(() => window.__transitions.plays.length)
    await page.evaluate(() => { window.__transitionRate = 0.25; window.__watchTransition() })
    await page.locator('[data-control="right"]').click()
    await page.waitForFunction(() => {
      const video = document.querySelector('video')
      const samples = window.__samples.filter(sample => sample.source === 'transitions/text-medium-to-large.mp4' && sample.exposure.exposed)
      return document.querySelector('[data-scene]')?.dataset.status === 'playing' && !video.paused
        && samples.length >= 5 && new Set(samples.map(sample => sample.hash)).size >= 2
    })
    await page.screenshot({ path: `${out}/forward-playing-before-capture-failure.png` })
    const cancellation = await page.evaluate(() => {
      const video = document.querySelector('video'), section = document.querySelector('[data-scene]')
      const canvas = document.querySelector('.recording-still')
      canvas.toDataURL = function () {
        delete this.toDataURL
        window.__captureThrows++
        throw new Error('Injected one-shot playing-frame capture failure')
      }
      window.__captureThrows = 0
      window.__stopTransition()
      const evidence = { status: section.dataset.status, source: section.dataset.source, selection: section.dataset.textSize,
        paused: video.paused, time: video.currentTime, duration: video.duration, ready: video.readyState, seeking: video.seeking,
        plays: window.__transitions.plays.length, samples: window.__samples }
      const back = window.__gtaBack()
      // If this precondition unexpectedly missed the capture, leave no injection behind.
      delete canvas.toDataURL
      return { ...evidence, back, throws: window.__captureThrows }
    })
    await page.getByRole('button', { name: 'Retry playback' }).waitFor()
    await writeFile(`${out}/capture-failure-back.json`, JSON.stringify({ identity, cancellation, errorState: await state(page) }, null, 2))
    assert.equal(cancellation.status, 'playing')
    assert.equal(cancellation.source, 'transitions/text-medium-to-large.mp4')
    assert.equal(cancellation.selection, '2')
    assert.equal(cancellation.paused, false)
    assert(cancellation.ready >= 2 && !cancellation.seeking && cancellation.time < cancellation.duration - 0.05, 'Back reaches fallible capture during active decoded playback')
    assert.equal(cancellation.throws, 1, 'The one-shot capture error was actually injected')
    assert.equal(cancellation.back, 'handled')
    assert.equal(cancellation.plays, playsBefore + 1)
    assertExposedFrames(cancellation.samples, 'Playback interrupted by capture failure')
    assert.equal(await stored(page, 'textSize'), 1, 'Back restores the committed setting before capture can fail')
    assert.equal(await page.locator('video').evaluate(video => video.paused), true, 'Capture failure stops the cancelled playback')
    await page.getByRole('button', { name: 'Retry playback' }).click()
    await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, cancellation.plays)
    for (let cycle = 0; cycle < 2; cycle++) {
      await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
      await waitScene(page, 'text')
      await page.waitForTimeout(300)
      await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, cancellation.plays)
    }
    assert.equal(await page.evaluate(() => window.__captureThrows), 1)
  }))
  for (const settlement of ['fulfillment', 'rejection']) {
    await test(`Back cancels a controlled pending play ${settlement} without late revival after two app-switch cycles`, () => usingApp({}, async page => {
      await text(page)
      await clickArrow(page, 'text', true)
      await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
      const committed = await rgbaHash(page)
      const playsBefore = await page.evaluate(() => window.__transitions.plays.length)
      await page.locator('video').evaluate((video, settlement) => {
        window.__transitionRate = 0.25
        const play = video.play
        video.play = function () {
          delete this.play
          const pending = window.__pendingPlay = { ready: false, settled: null }
          // Invoke real play immediately; only settlement of its returned promise is gated.
          const realPlay = play.call(this)
          const gate = new Promise((resolve, reject) => {
            window.__releasePendingPlay = () => settlement === 'fulfillment' ? resolve()
              : reject(new DOMException('Injected delayed play rejection', 'AbortError'))
          })
          return realPlay.then(() => { pending.ready = true; return gate }).then(
            () => { pending.settled = 'fulfilled' },
            error => { pending.settled = 'rejected'; throw error },
          )
        }
      }, settlement)
      await page.locator('[data-control="right"]').click()
      await page.waitForFunction(() => window.__pendingPlay?.ready && !window.__pendingPlay.settled
        && document.querySelector('[data-scene]')?.dataset.status === 'starting'
        && !document.querySelector('video').paused && document.querySelector('video').currentTime > 0.02)
      const pending = await page.evaluate(() => {
        const video = document.querySelector('video')
        const evidence = { ...document.querySelector('[data-scene]').dataset, gate: { ...window.__pendingPlay },
          media: { paused: video.paused, time: video.currentTime, duration: video.duration },
          savedTextSize: JSON.parse(localStorage.getItem('gta6-emulator-system-v1')).setup.textSize,
          plays: window.__transitions.plays.length }
        if (evidence.status !== 'starting' || !evidence.gate.ready || evidence.gate.settled !== null
          || evidence.source !== 'transitions/text-medium-to-large.mp4' || evidence.media.paused
          || !(evidence.media.time > 0 && evidence.media.time < evidence.media.duration - 0.05)) {
          throw new Error(`Pending-play cancellation precondition changed: ${JSON.stringify(evidence)}`)
        }
        // No await/event-loop yield between validating the pending operation and cancelling it.
        return { ...evidence, back: window.__gtaBack() }
      })
      assert.equal(pending.status, 'starting')
      assert.deepEqual(pending.gate, { ready: true, settled: null })
      assert.equal(pending.media.paused, false)
      assert(pending.media.time > 0 && pending.media.time < pending.media.duration - 0.05, 'The gated promise belongs to real, not-yet-ended playback')
      assert.equal(pending.source, 'transitions/text-medium-to-large.mp4')
      assert.equal(pending.textSize, '2', 'Pending playback retains the new intent until cancelled')
      assert.equal(pending.savedTextSize, 2)
      const plays = pending.plays
      assert.equal(plays, playsBefore + 1, 'The controlled pending call reached real play once')
      assert.equal(pending.back, 'handled')
      await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, plays)
      for (let cycle = 0; cycle < 2; cycle++) {
        await page.evaluate(() => window.__gtaPause())
        await page.locator('[data-status="suspended"]').waitFor()
        await page.evaluate(() => window.__gtaResume())
        await waitScene(page, 'text')
        await page.waitForTimeout(300)
        await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, plays)
        assert.equal(await page.evaluate(() => window.__pendingPlay.settled), null, 'The obsolete promise remains gated through both app switches')
      }
      await page.evaluate(() => window.__releasePendingPlay())
      await page.waitForFunction(() => window.__pendingPlay.settled)
      assert.equal(await page.evaluate(() => window.__pendingPlay.settled), settlement === 'fulfillment' ? 'fulfilled' : 'rejected')
      await page.waitForTimeout(300)
      await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, plays)
      await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
      await assertTextCommit(page, 1, 'transitions/text-small-to-medium.mp4', committed, plays)
      await writeFile(`${out}/pending-play-${settlement}-back.json`, JSON.stringify({ identity, pending, playsBefore, plays,
        released: await page.evaluate(() => window.__pendingPlay), restored: await state(page), rgba: await rgbaHash(page) }, null, 2))
    }))
  }
  await test('A failed rollback shows Retry and restores the committed choice endpoint', () => usingApp({
    badFile: 'transitions/text-small-to-medium.mp4', mode: 'valid',
  }, async (page, { setMode, injectedFailures }) => {
    await text(page)
    await clickArrow(page, 'text', true)
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    const committed = await rgbaHash(page)
    setMode('http-error')
    await page.locator('video').evaluate(video => {
      Object.defineProperty(video, 'readyState', { configurable: true, value: 1 })
    })
    await page.locator('[data-control="right"]').click()
    await page.locator('[data-status="seeking"][data-source="transitions/text-medium-to-large.mp4"]').waitFor()
    const sourceAtCancel = await state(page)
    assert.deepEqual(injectedFailures, [], 'No rollback failure is injected before Back')
    const rollbackResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/transitions/text-small-to-medium.mp4' && response.status() === 503)
    await page.evaluate(() => window.__gtaBack())
    const response = await rollbackResponse
    const responseBody = await response.text()
    await page.getByRole('button', { name: 'Retry playback' }).waitFor()
    await writeFile(`${out}/rollback-http-failure.json`, JSON.stringify({ identity, sourceAtCancel, injectedFailures,
      response: { url: response.url(), status: response.status(), body: responseBody } }, null, 2))
    assert.deepEqual(injectedFailures, [{ path: 'transitions/text-small-to-medium.mp4', status: 503 }], 'The rollback actually refetched the evicted native Blob and received the injected HTTP failure')
    assert.equal(response.status(), 503)
    assert.equal(responseBody, 'Injected missing transition')
    assert.equal((await state(page)).textSize, '1', 'Rollback failure retains the committed selection')
    assert.deepEqual(await rgbaHash(page), committed, 'Rollback failure keeps the prior decoded frame covered')
    setMode('valid')
    await page.locator('video').evaluate(video => { delete video.readyState })
    await page.getByRole('button', { name: 'Retry playback' }).click()
    await waitScene(page, 'text')
    assert.equal(await stored(page, 'textSize'), 1)
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
  }))
  await test('A storage write failure still permits Back to restore the committed in-session choice', () => usingApp({}, async page => {
    await text(page)
    await clickArrow(page, 'text', true)
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    await page.evaluate(() => {
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'gta6-emulator-system-v1') throw new DOMException('Quota exceeded', 'QuotaExceededError')
        return original.call(this, key, value)
      }
    })
    await page.locator('video').evaluate(video => {
      Object.defineProperty(video, 'readyState', { configurable: true, value: 1 })
    })
    await page.locator('[data-control="right"]').click()
    await page.locator('[data-status="seeking"]').waitFor()
    assert.equal((await state(page)).textSize, '2', 'Pending intent is reflected in memory despite storage failure')
    await page.evaluate(() => window.__gtaBack())
    await page.locator('video').evaluate(video => { delete video.readyState })
    await page.getByText('Settings could not be saved. Changes apply to this session only.').waitFor()
    await waitScene(page, 'text')
    assert.equal((await state(page)).textSize, '1', 'In-session rollback restores the last committed preference')
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
  }))
  await test('Suspend/resume/suspend during rollback settles only at the committed endpoint', () => usingApp({}, async page => {
    await text(page)
    await clickArrow(page, 'text', true)
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    const plays = await page.evaluate(() => window.__transitions.plays.length)
    await page.locator('video').evaluate(video => {
      Object.defineProperty(video, 'readyState', { configurable: true, value: 1 })
    })
    await page.locator('[data-control="right"]').click()
    await page.locator('[data-status="seeking"]').waitFor()
    await page.evaluate(() => window.__gtaBack())
    await page.evaluate(() => window.__gtaPause())
    await page.locator('[data-status="suspended"]').waitFor()
    await page.evaluate(() => window.__gtaResume())
    await page.locator('[data-status="seeking"]').waitFor()
    await page.evaluate(() => window.__gtaPause())
    await page.locator('[data-status="suspended"]').waitFor()
    await page.locator('video').evaluate(video => { delete video.readyState })
    await page.evaluate(() => window.__gtaResume())
    await waitScene(page, 'text')
    assert.equal(await stored(page, 'textSize'), 1, 'Repeated lifecycle changes retain committed text size')
    await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
    assert.equal(await page.evaluate(() => window.__transitions.plays.length), plays,
      'Rollback and lifecycle recovery do not restart directional clips')
  }))
  for (const mode of ['http-error', 'corrupt']) {
    await test(`${mode} transition failure retains frame/intent and Retry restores the same selected endpoint`, () => usingApp({ badFile: 'transitions/text-small-to-medium.mp4', mode }, async (page, { setMode }) => {
      await text(page)
      const previous = await page.locator('.recording-still').evaluate(c => c.toDataURL())
      await page.locator('[data-control="right"]').click()
      await page.getByRole('button', { name: 'Retry playback', exact: true }).waitFor()
      assert.equal(await stored(page, 'textSize'), 1)
      assert.equal(await page.locator('.recording-still').evaluate(c => c.toDataURL()), previous)
      setMode('valid')
      await page.getByRole('button', { name: 'Retry playback', exact: true }).click()
      await waitScene(page, 'text')
      await assertEndpoint(page, 'transitions/text-small-to-medium.mp4')
      assert.equal(await stored(page, 'textSize'), 1)
    }))
  }
} finally {
  try {
    await browser.close()
  } finally {
    await writeFile(`${out}/results.json`, JSON.stringify({ identity, apk: appDirectory ? null : apk, appDirectory, apkSha256, generated: new Date().toISOString(), filter, results,
      frameEvidenceLimit: 'Center-point DOM/CSS exposure of the video against known recording-still/home layers plus changing decoded pixels; not whole-screen compositing proof or independently matched intermediate content',
      limit: appDirectory ? 'APP_DIR Chromium evidence, not APK or physical Android acceptance' : 'APK packaged-web Chromium evidence, not physical Android acceptance' }, null, 2))
  }
}
assert(results.length > 0, 'No checks selected; verify AUDIT_FILTER')
console.log(`${results.filter(result => result.status === 'PASS').length}/${results.length} checks passed; ${identity.type} SHA-256: ${identity.sha256}; evidence: ${out}`)
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1
