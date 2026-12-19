import assert from 'node:assert/strict'

export async function checkFallback(page, shot) {
  const failures = []
  const games = page.locator('[data-screen="games"]')

  async function startupFallback() {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('__liveFallbackCapture') !== '1') return
      sessionStorage.removeItem('__liveFallbackCapture')
      window.__fallbackPlayingEvents = 0
      window.addEventListener('playing', event => {
        const video = event.target
        if (!event.isTrusted || !(video instanceof HTMLVideoElement) || !video.closest('[data-screen="startup"]')) return
        // Undo the harness's 8x speed after play(), regardless of init script ordering.
        video.defaultPlaybackRate = video.playbackRate = 1
        window.__fallbackPlayingEvents++
        event.stopImmediatePropagation()
      }, true)
    })
    await page.evaluate(() => sessionStorage.setItem('__liveFallbackCapture', '1'))
    await page.reload()
    await page.locator('[data-screen="startup"]').waitFor()
    await page.waitForFunction(() => {
      const video = document.querySelector('[data-screen="startup"] .playback video')
      return window.__fallbackPlayingEvents > 0 && video && !video.paused && video.readyState >= 2 && video.currentTime > 1
    })
    await shot('fallback-startup-suppressed-playing')
    const state = await page.locator('[data-screen="startup"] .playback video').evaluate(video => ({
      time: video.currentTime,
      rate: video.playbackRate,
      visible: video.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
      phase: video.parentElement.dataset.phase,
      busy: video.parentElement.getAttribute('aria-busy'),
      opacity: getComputedStyle(video).opacity,
      paused: video.paused,
    }))
    assert(state.rate === 1 && state.visible && !state.paused && state.phase === 'playing' && state.busy === 'false' && state.opacity === '1',
      `Suppressed real playing event must still reveal advancing startup before end: ${JSON.stringify(state)}`)
  }

  async function transitionFallback() {
    const button = name => page.getByRole('button', { name, exact: true })
    await button('Game options').click()
    await button('Setup').click()
    await page.getByText('Minimap (Dynamic)', { exact: true }).waitFor()
    assert.equal(await page.locator('main').getAttribute('data-reduced'), '0', 'Use default motion preference')
    const canvas = page.locator('[data-motion="0"] canvas')
    await page.waitForFunction(() => {
      const c = document.querySelector('[data-motion="0"] canvas')
      const pixels = c?.getContext('2d').getImageData(525, 305, 230, 40).data
      return pixels?.some((r, i) => i % 4 === 0 && r > 220 && pixels[i + 1] > 220 && pixels[i + 2] > 220)
    })
    // Compare the minimap and hint, excluding both rows of live controls.
    const gate = await canvas.evaluateHandle(c => {
      const pixels = canvas => canvas.getContext('2d').getImageData(0, 460, 900, 260).data
      const original = pixels(c)
      const src = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')
      const play = HTMLMediaElement.prototype.play
      const state = { rejected: false, held: null }
      Object.defineProperty(HTMLMediaElement.prototype, 'src', {
        ...src,
        set(value) {
          if (!this.isConnected && String(value).includes('navigation-dynamic-to-compass.mp4')) {
            state.held = { video: this, value }
            return
          }
          src.set.call(this, value)
        },
      })
      HTMLMediaElement.prototype.play = function (...args) {
        if (!this.closest('[data-motion]')) return play.apply(this, args)
        state.rejected = true
        return Promise.reject(new DOMException('Test rejection', 'NotAllowedError'))
      }
      state.stale = canvas => canvas.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
        pixels(canvas).every((pixel, i) => pixel === original[i])
      state.release = () => {
        Object.defineProperty(HTMLMediaElement.prototype, 'src', src)
        HTMLMediaElement.prototype.play = play
        if (state.held) state.held.video.src = state.held.value
      }
      return state
    })

    try {
      await button('Next choice').click()
      await page.getByText('Minimap & Compass (Dynamic)', { exact: true }).waitFor()
      assert(await button('Continue').isEnabled(), 'New draft must be interactive')
      assert(await gate.evaluate(g => g.rejected && !!g.held), 'Expected rejected motion and a pending destination frame')
      const stale = await canvas.evaluate((c, g) => g.stale(c), gate)
      await shot('fallback-motion-new-draft-decode-delayed')
      assert(!stale,
        'New active draft must not keep displaying the previous choice while endpoint decode is delayed')
    } finally {
      await gate.evaluate(g => g.release())
      await gate.dispose()
    }
  }

  // The Small page can finish its own reference seek before the entry motion fails.
  async function entryFallback() {
    const click = name => page.getByRole('button', { name, exact: true }).click()
    await click('Game options'); await click('Setup')
    await page.evaluate(() => {
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        if (!this.closest('[data-motion="5"]')) return play.call(this)
        HTMLMediaElement.prototype.play = play
        return new Promise((_, reject) => { window.rejectEntry = () => reject(new Error('Failed entry')) })
      }
    })
    await click('Continue')
    await page.waitForFunction(() => window.rejectEntry && document.querySelector('[data-motion="5"] canvas')
      ?.getContext('2d').getImageData(640, 100, 1, 1).data[3] === 255)
    await page.evaluate(() => window.rejectEntry())
    const canvas = page.locator('[data-screen="text"] [data-motion="0"] canvas')
    await canvas.waitFor()
    assert.equal(await canvas.evaluate(el => el.getContext('2d').getImageData(640, 100, 1, 1).data[3]), 255,
      'Entry fallback must retain the already decoded Small page')
    await click('Back')
  }

  // Failure of the secondary, detached seek must not erase a successful transition.
  async function endpointFallback() {
    const click = name => page.getByRole('button', { name, exact: true }).click()
    await click('Game options'); await click('Setup')
    await page.waitForFunction(() => document.querySelector('canvas')?.getContext('2d').getImageData(640, 100, 1, 1).data[3] === 255)
    await page.evaluate(() => {
      const proto = HTMLMediaElement.prototype
      const src = Object.getOwnPropertyDescriptor(proto, 'src')
      Object.defineProperty(proto, 'src', { ...src, set(value) {
        if (this.isConnected) return src.set.call(this, value)
        Object.defineProperty(proto, 'src', src)
        this.addEventListener('error', () => { window.failedSeek = true }, { once: true })
        src.set.call(this, 'data:video/mp4,invalid')
      } })
    })
    await click('Next choice')
    await page.waitForFunction(() => document.querySelector('[data-motion="1"] video')?.currentTime > .1)
    await page.waitForFunction(() => window.failedSeek)
    await page.getByText('Minimap & Compass (Dynamic)', { exact: true }).waitFor()
    assert.equal(await page.locator('canvas').evaluate(el => el.getContext('2d').getImageData(640, 100, 1, 1).data[3]), 255,
      'Retain the completed clip frame on a failed destination seek')
  }

  await games.waitFor()
  for (const check of [startupFallback, transitionFallback, entryFallback, endpointFallback]) {
    try { await check() } catch (error) { failures.push(error) }
    if (await page.locator('[data-screen="text"]').isVisible()) await page.keyboard.press('Escape')
    if (!await games.isVisible()) await page.keyboard.press('Escape')
    await games.waitFor()
  }
  if (failures.length) throw new AggregateError(failures, 'Fallback checks failed')
}
