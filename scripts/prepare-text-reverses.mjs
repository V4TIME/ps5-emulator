// Offline build-time preparation: reverse decoded source frames, never HTML playbackRate.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const [input, timingFile, output, evidenceDirectory] = process.argv.slice(2)
const checkOnly = process.argv.includes('--check')
assert(input && timingFile && output && evidenceDirectory,
  'Usage: node scripts/prepare-text-reverses.mjs input.mp4 auto|sample-times.json output.mp4 fresh-evidence-directory [--check]')
const require = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')
const { chromium } = require('playwright')
const source = await readFile(input)
const timing = timingFile === 'auto' ? sampleTimes(source) : JSON.parse(await readFile(timingFile, 'utf8'))
const samples = timing.samples
assert(samples.length > 1 && samples.every((sample, index) => sample.index === index
  && Number.isFinite(sample.midpoint) && sample.duration > 0), 'Invalid video-sample timing table')
await mkdir(evidenceDirectory, { recursive: false })
await mkdir(path.dirname(output), { recursive: true })

function boxes(data, start = 0, end = data.length) {
  const result = []
  while (start < end) {
    assert(start + 8 <= end, 'Truncated MP4 header')
    let size = data.readUInt32BE(start), header = 8
    if (size === 1) { size = Number(data.readBigUInt64BE(start + 8)); header = 16 }
    if (size === 0) size = end - start
    assert(Number.isSafeInteger(size) && size >= header && start + size <= end, 'Invalid MP4 box')
    result.push({ type: data.toString('latin1', start + 4, start + 8), start, payload: start + header, end: start + size })
    start += size
  }
  return result
}

function sampleTimes(data) {
  const children = parent => boxes(data, parent.payload, parent.end)
  const movie = boxes(data).find(box => box.type === 'moov')
  assert(movie, 'Source MP4 movie header missing')
  for (const track of children(movie).filter(box => box.type === 'trak')) {
    const media = children(track).find(box => box.type === 'mdia')
    const handler = children(media).find(box => box.type === 'hdlr')
    if (data.toString('latin1', handler.payload + 8, handler.payload + 12) !== 'vide') continue
    const header = children(media).find(box => box.type === 'mdhd')
    const timescale = data.readUInt32BE(header.payload + (data[header.payload] === 1 ? 20 : 12))
    const info = children(media).find(box => box.type === 'minf')
    const table = children(info).find(box => box.type === 'stbl')
    assert(!children(table).some(box => box.type === 'ctts'), 'Composition offsets need explicit presentation-sample timing')
    const timeToSample = children(table).find(box => box.type === 'stts')
    const count = data.readUInt32BE(timeToSample.payload + 4)
    assert(timeToSample.payload + 8 + count * 8 === timeToSample.end, 'Invalid source timing table')
    let ticks = 0
    const samples = []
    for (let entry = 0; entry < count; entry++) {
      const position = timeToSample.payload + 8 + entry * 8
      const frames = data.readUInt32BE(position), duration = data.readUInt32BE(position + 4)
      assert(frames > 0 && duration > 0 && samples.length + frames <= 10000, 'Unexpected source frame timing')
      for (let frame = 0; frame < frames; frame++) {
        samples.push({ index: samples.length, start: ticks / timescale, duration: duration / timescale, midpoint: (ticks + duration / 2) / timescale })
        ticks += duration
      }
    }
    return { timescale, duration: ticks / timescale, samples }
  }
  throw new Error('Source video timing not found')
}

// Canvas recording uses wall-clock time. Replace that time with the exact reversed
// VFR sample durations only after proving that every requested frame was encoded.
function retime(recorded, durations) {
  const data = Buffer.from(recorded)
  const root = boxes(data), movie = root.find(box => box.type === 'moov')
  assert(movie, 'Encoder did not create an MP4 movie')
  const children = parent => boxes(data, parent.payload, parent.end)
  const movieHeader = children(movie).find(box => box.type === 'mvhd')
  const tracks = children(movie).filter(box => box.type === 'trak')
  assert(tracks.length === 1, 'Reverse outputs must have one video track and no reversed audio')
  const track = tracks[0], media = children(track).find(box => box.type === 'mdia')
  const mediaHeader = children(media).find(box => box.type === 'mdhd')
  const version1 = data[mediaHeader.payload] === 1
  const timescale = data.readUInt32BE(mediaHeader.payload + (version1 ? 20 : 12))
  const ticks = durations.map(duration => Math.round(duration * timescale))
  assert(ticks.every(value => value > 0), 'Invalid reverse timestamp precision')
  let index = 0
  for (const fragment of root.filter(box => box.type === 'moof')) {
    const fragments = children(fragment).filter(box => box.type === 'traf')
    assert(fragments.length === 1, 'Unexpected MP4 fragment tracks')
    const fragmentBoxes = children(fragments[0])
    const decodeTime = fragmentBoxes.find(box => box.type === 'tfdt')
    const timestamp = ticks.slice(0, index).reduce((a, b) => a + b, 0)
    if (data[decodeTime.payload] === 1) data.writeBigUInt64BE(BigInt(timestamp), decodeTime.payload + 4)
    else data.writeUInt32BE(timestamp, decodeTime.payload + 4)
    for (const run of fragmentBoxes.filter(box => box.type === 'trun')) {
      const flags = data.readUInt32BE(run.payload) & 0xffffff
      assert(flags & 0x100, 'Encoder omitted explicit sample durations')
      assert(!(flags & 0x800), 'Unexpected composition-time offsets')
      const count = data.readUInt32BE(run.payload + 4)
      let position = run.payload + 8 + (flags & 1 ? 4 : 0) + (flags & 4 ? 4 : 0)
      for (let sample = 0; sample < count; sample++) {
        assert(index < ticks.length, 'Encoder produced extra frames')
        data.writeUInt32BE(ticks[index++], position)
        position += 4 + (flags & 0x200 ? 4 : 0) + (flags & 0x400 ? 4 : 0)
      }
      assert(position === run.end, 'Unexpected MP4 sample-run layout')
    }
  }
  assert(index === ticks.length, `Encoder lost frames: ${index}/${ticks.length}`)
  const total = ticks.reduce((a, b) => a + b, 0)
  const setDuration = (header, durationOffset, value) => {
    if (data[header.payload] === 1) data.writeBigUInt64BE(BigInt(value), header.payload + durationOffset)
    else data.writeUInt32BE(value, header.payload + durationOffset)
  }
  setDuration(mediaHeader, version1 ? 24 : 16, total)
  const movieVersion1 = data[movieHeader.payload] === 1
  const movieScale = data.readUInt32BE(movieHeader.payload + (movieVersion1 ? 20 : 12))
  const movieDuration = Math.round(total / timescale * movieScale)
  setDuration(movieHeader, movieVersion1 ? 24 : 16, movieDuration)
  const trackHeader = children(track).find(box => box.type === 'tkhd')
  setDuration(trackHeader, data[trackHeader.payload] === 1 ? 28 : 20, movieDuration)
  // The encoder's optional random-access footer uses old wall-clock offsets.
  // These tiny transition clips seek through their moof data instead.
  return { bytes: Buffer.concat(root.filter(box => box.type !== 'mfra').map(box => data.subarray(box.start, box.end))),
    frames: index, duration: total / timescale }
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(120000)
  let reverse
  await page.route('**/*', async route => {
    const pathname = new URL(route.request().url()).pathname
    const bytes = pathname === '/source.mp4' ? source : pathname === '/reverse.mp4' ? reverse : null
    if (!bytes) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><video muted></video><canvas></canvas>' })
    const range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/)
    if (!range) return route.fulfill({ contentType: 'video/mp4', body: bytes, headers: { 'Accept-Ranges': 'bytes' } })
    const start = Number(range[1]), end = Math.min(Number(range[2] || bytes.length - 1), bytes.length - 1)
    return route.fulfill({ status: 206, contentType: 'video/mp4', body: bytes.subarray(start, end + 1),
      headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${bytes.length}` } })
  })
  await page.goto('https://appassets.androidplatform.net/')
  let recorded, prepared
  if (!checkOnly) {
    recorded = await page.evaluate(async sampleTimes => {
    const video = document.querySelector('video'), canvas = document.querySelector('canvas')
    const sourceReady = new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve
      video.onerror = () => reject(new Error('Source decode failed'))
    })
    video.src = '/source.mp4'
    await sourceReady
    canvas.width = video.videoWidth; canvas.height = video.videoHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const stream = canvas.captureStream(0), track = stream.getVideoTracks()[0]
    if (!MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42001E')) throw new Error('Installed Chromium lacks H.264 MP4 recording')
    const recorder = new MediaRecorder(stream, { mimeType: 'video/mp4;codecs=avc1.42001E', videoBitsPerSecond: 8000000 })
    const chunks = []
    const stopped = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onerror = event => reject(new Error(event.error?.message || 'Local H.264 encoding failed'))
      recorder.onstop = resolve
    })
    const seek = async time => {
      video.currentTime = time
      await new Promise((resolve, reject) => {
        const started = performance.now()
        const timer = setInterval(() => {
          if (video.error || performance.now() - started > 20000) { clearInterval(timer); reject(new Error('Source seek failed')) }
          else if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - time) < 0.002) { clearInterval(timer); resolve() }
        }, 5)
      })
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      context.drawImage(video, 0, 0)
    }
    const reversed = [...sampleTimes].reverse()
    const frameOrder = []
    const digest = async () => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', context.getImageData(0, 0, canvas.width, canvas.height).data)), byte => byte.toString(16).padStart(2, '0')).join('')
    await seek(reversed[0].midpoint)
    recorder.start()
    for (let index = 0; index < reversed.length; index++) {
      const sample = reversed[index]
      if (index) await seek(sample.midpoint)
      frameOrder.push({ sourceIndex: sample.index, sourceMidpoint: sample.midpoint, duration: sample.duration, rgbaSha256: await digest() })
      track.requestFrame()
      // Capture every requested frame, then retime; device wall-clock speed is not source FPS.
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    recorder.stop(); await stopped
    stream.getTracks().forEach(item => item.stop())
    const bytes = new Uint8Array(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer())
    let binary = ''
    for (let index = 0; index < bytes.length; index += 16384) binary += String.fromCharCode(...bytes.subarray(index, index + 16384))
    return { base64: btoa(binary), frameOrder, width: canvas.width, height: canvas.height, mime: recorder.mimeType }
    }, samples)
    prepared = retime(Buffer.from(recorded.base64, 'base64'), [...samples].reverse().map(sample => sample.duration))
    reverse = prepared.bytes
  } else {
    reverse = await readFile(output)
    prepared = { frames: samples.length, duration: samples.reduce((sum, sample) => sum + sample.duration, 0) }
  }
  const verification = await page.evaluate(async ({ sampleTimes, expectedDuration }) => {
    const reverse = document.createElement('video'), source = document.querySelector('video')
    if (!source.src) {
      const sourceReady = new Promise((resolve, reject) => {
        source.onloadedmetadata = resolve
        source.onerror = () => reject(new Error('Source decode failed'))
      })
      source.src = '/source.mp4'
      await sourceReady
    }
    reverse.muted = true
    const reverseReady = new Promise((resolve, reject) => {
      reverse.onloadedmetadata = resolve
      reverse.onerror = () => reject(new Error('Reversed MP4 decode failed'))
    })
    reverse.src = '/reverse.mp4'
    document.body.append(reverse)
    await reverseReady
    if (Math.abs(reverse.duration - expectedDuration) > 0.003) throw new Error(`Reverse duration mismatch: ${reverse.duration}`)
    const canvas = document.querySelector('canvas')
    canvas.width = source.videoWidth; canvas.height = source.videoHeight
    if (reverse.videoWidth !== canvas.width || reverse.videoHeight !== canvas.height) throw new Error('Reverse dimensions differ from source')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const seek = async (video, time) => {
      video.currentTime = time
      await new Promise((resolve, reject) => {
        const started = performance.now(), timer = setInterval(() => {
          if (video.error || performance.now() - started > 20000) { clearInterval(timer); reject(new Error('Reverse verification seek failed')) }
          else if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - time) < 0.002) { clearInterval(timer); resolve() }
        }, 5)
      })
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      context.drawImage(video, 0, 0)
      return context.getImageData(0, 0, canvas.width, canvas.height).data
    }
    const errors = [], reversed = [...sampleTimes].reverse()
    let start = 0
    for (const sample of reversed) {
      const original = await seek(source, sample.midpoint)
      const actual = await seek(reverse, start + sample.duration / 2)
      let sum = 0, changed = 0
      const columns = Math.ceil(canvas.width / 32), rows = Math.ceil(canvas.height / 32)
      const tiles = new Float64Array(columns * rows), pixels = new Uint32Array(columns * rows)
      for (let index = 0; index < actual.length; index += 4) {
        const pixel = index / 4, x = pixel % canvas.width, y = Math.floor(pixel / canvas.width)
        const tile = Math.floor(y / 32) * columns + Math.floor(x / 32)
        pixels[tile]++
        for (let channel = 0; channel < 3; channel++) {
          const difference = Math.abs(actual[index + channel] - original[index + channel])
          sum += difference; tiles[tile] += difference; if (difference > 32) changed++
        }
      }
      const mean = sum / (canvas.width * canvas.height * 3)
      const largeErrorFraction = changed / (canvas.width * canvas.height * 3)
      const maximumTileMeanError = Math.max(...Array.from(tiles, (value, index) => value / (pixels[index] * 3)))
      if (mean > 4 || largeErrorFraction > 0.01 || maximumTileMeanError > 8) throw new Error(`Reverse frame ${sample.index} differs from its source: ${mean}/${largeErrorFraction}/${maximumTileMeanError}`)
      errors.push({ sourceIndex: sample.index, reverseMidpoint: start + sample.duration / 2, meanRgbError: mean, largeErrorFraction, maximumTileMeanError })
      start += sample.duration
    }
    return { decodedFramesCompared: errors.length, duration: reverse.duration, width: canvas.width, height: canvas.height,
      maximumMeanRgbError: Math.max(...errors.map(item => item.meanRgbError)),
      maximumLargeErrorFraction: Math.max(...errors.map(item => item.largeErrorFraction)),
      maximumTileMeanError: Math.max(...errors.map(item => item.maximumTileMeanError)), frames: errors }
  }, { sampleTimes: samples, expectedDuration: prepared.duration })
  assert(verification.decodedFramesCompared === samples.length)
  if (!checkOnly) await writeFile(output, reverse, { flag: 'wx' })
  const report = { source: path.basename(input), sourceSha256: createHash('sha256').update(source).digest('hex'), output: path.basename(output),
    sha256: createHash('sha256').update(reverse).digest('hex'), bytes: reverse.length, method: 'Locally decode all original frames in descending sample order, H.264 canvas encode, exact reversed VFR retiming; verify every encoded frame against its corresponding decoded source',
    audio: 'No audio track: only the user-supplied UI imagery is reversed, never speech/music', frames: prepared.frames, duration: prepared.duration,
    width: verification.width, height: verification.height, mime: recorded?.mime || 'video/mp4', inputFrameOrder: recorded?.frameOrder,
    checkOnly, verification }
  await writeFile(path.join(evidenceDirectory, 'results.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify({ output, sha256: report.sha256, frames: report.frames, duration: report.duration, compared: verification.decodedFramesCompared,
    maximumMeanRgbError: verification.maximumMeanRgbError, evidence: path.join(evidenceDirectory, 'results.json') }))
} finally {
  await browser.close()
}
