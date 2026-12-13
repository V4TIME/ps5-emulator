import assert from 'node:assert/strict'

const navigation = ['Minimap (Dynamic)', 'Minimap & Compass (Dynamic)', 'Minimap Always On']
const sizes = ['Small (Default)', 'Medium', 'Large', 'X Large']
const next = 'Next choice', previous = 'Previous choice'

export async function checkMotion(page, shot) {
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const idle = page.locator('[data-motion="0"]')

  async function endpoint(options, index) {
    const route = options === navigation ? 'navigation' : 'text'
    await idle.waitFor()
    assert.equal(await page.locator('main').getAttribute('data-screen'), route)
    await idle.getByText(options[index], { exact: true }).waitFor()
    assert.equal(await idle.locator('video').count(), 0)
    assert.deepEqual(await idle.locator('.motion-dots i').evaluateAll(dots =>
      dots.map(dot => dot.classList.contains('selected'))), options.map((_, i) => i === index))
    for (const [name, enabled] of [[previous, index > 0], [next, index < options.length - 1], ['Continue', true], ['Back', true]]) {
      const control = button(name)
      assert(await control.isVisible(), name)
      assert.equal(await control.isEnabled(), enabled, name)
      assert(await control.evaluate(el => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }), `${name} obscured`)
    }
    // The live heading alone is not evidence of a decoded endpoint. Check the supplied title pixels.
    await page.waitForFunction(() => {
      const canvas = document.querySelector('[data-motion="0"] canvas')
      const pixels = canvas?.getContext('2d').getImageData(525, 305, 230, 40).data
      return pixels?.some((r, i) => i % 4 === 0 && r > 220 && pixels[i + 1] > 220 && pixels[i + 2] > 220)
    })
  }

  async function start(action, id, file) {
    if (id === 5 || id === 6) await button(action).press('Enter')
    else await click(action)
    const video = await page.waitForFunction(id => {
      const v = document.querySelector(`[data-motion="${id}"] video`)
      return v && !v.paused && v.readyState >= 2 && v.currentTime > .08 &&
        v.videoWidth && getComputedStyle(v).opacity === '1' && v
    }, id)
    const src = new URL(`transitions/${file}.mp4`, page.url()).href
    assert.deepEqual(await video.evaluate(v => [v.currentSrc, v.playbackRate, v.volume, v.muted, v.controls]),
      [src, 1, 1, false, false], file)
    return video
  }

  async function move(action, id, file, index, retired) {
    const video = await start(action, id, file)
    // The watchdog can clear the source between the final timeupdate/pause and ended.
    const evidence = await video.evaluateHandle(v => {
      const state = { src: v.currentSrc, start: v.currentTime, ended: false }
      function recordEnd(event) {
        state.ended ||= event.isTrusted && v.ended && !v.seeking && !v.error && v.currentSrc === state.src &&
          v.currentTime > state.start && Math.abs(v.duration - v.currentTime) < .05 && v.playbackRate === 1
      }
      for (const type of ['timeupdate', 'pause', 'ended']) v.addEventListener(type, recordEnd, { capture: true })
      return state
    })
    if (id === 8) await button('Back').focus()
    if (retired) {
      const paused = await video.evaluate((v, old) => {
        window.__gtaPause()
        old.dispatchEvent(new Event('ended'))
        return v.currentTime
      }, retired)
      assert(await video.evaluate(v => v.isConnected && v.paused && !v.ended))
      assert.equal(await button('Continue').isEnabled(), false)
      assert.equal(await video.evaluate(v => v.currentTime), paused)
      await page.evaluate(() => window.__gtaResume())
      await page.waitForFunction(({ video, paused }) => !video.paused && video.currentTime > paused + .08, { video, paused })
    }
    await idle.waitFor()
    assert(await evidence.evaluate(state => state.ended), `No genuine end for ${file}`)
    await evidence.dispose()
    await video.dispose()
    await endpoint(id < 5 ? navigation : sizes, index)
    if (id === 5 || id === 6) assert(await button(next).evaluate(el => el === document.activeElement),
      `Enter should keep moving through choices after ${file}, not go Back or lose focus`)
    if (id === 8) assert(await button('Back').evaluate(el => el === document.activeElement),
      'Do not steal deliberately moved focus when the clip ends')
  }

  await click('Game options')
  await click('Setup')
  await endpoint(navigation, 0)
  await shot('motion-navigation-dynamic')
  const retired = await start(next, 1, 'navigation-dynamic-to-compass')
  await click('Back')
  await endpoint(navigation, 0)
  assert(await retired.evaluate(v => !v.isConnected && v.paused))
  await move(next, 1, 'navigation-dynamic-to-compass', 1, retired)
  await retired.dispose()
  await shot('motion-navigation-compass')
  await move(next, 3, 'navigation-compass-to-always', 2)
  await move(previous, 4, 'navigation-always-to-compass', 1)
  await move(previous, 2, 'navigation-compass-to-dynamic', 0)
  await move('Continue', 5, 'text-page', 0)
  await shot('motion-text-small')
  await move(next, 6, 'text-small-to-medium', 1)
  await move(next, 8, 'text-medium-to-large', 2)
  await move(next, 10, 'text-large-to-xlarge', 3)
  await shot('motion-text-xlarge')
  await move(previous, 11, 'text-xlarge-to-large', 2)
  await move(previous, 9, 'text-large-to-medium', 1)
  await move(previous, 7, 'text-medium-to-small', 0)
  await click('Back')
  await endpoint(navigation, 0)
  await click('Back')
  await page.locator('[data-screen="games"]').waitFor()
}
