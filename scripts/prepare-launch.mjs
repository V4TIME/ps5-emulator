import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const output = new URL('../src/assets/console-launch.webp', import.meta.url)
const existing = process.argv.includes('--check') ? await readFile(output) : null
const source = await readFile(new URL('../public/transitions/loading.mp4', import.meta.url))
assert.equal(createHash('sha256').update(source).digest('hex'),
  'faf1ff225c2a72283278beb237a5a37b4547e5dc59df33ba320a622db8173850', 'Unexpected loading.mp4')

const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE || '/home/kali/website-audit/package.json')('playwright')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true })
  const frame = await page.evaluate(async base64 => {
    const video = document.createElement('video')
    const blob = new Blob([Uint8Array.fromBase64(base64)], { type: 'video/mp4' })
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Loading frame decode timed out')), 20000)
      video.onerror = () => reject(new Error(video.error.message))
      video.onloadedmetadata = () => { video.currentTime = 0.8 }
      video.onseeked = () => { clearTimeout(timeout); resolve() }
      video.src = URL.createObjectURL(blob)
    })
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', 0.95)
  }, source.toString('base64'))
  assert.match(frame, /^data:image\/webp;base64,/)
  const webp = Buffer.from(frame.split(',')[1], 'base64')
  if (existing) assert(existing.equals(webp), 'Stale console-launch.webp')
  else await writeFile(output, webp)
} finally {
  await browser.close()
}
