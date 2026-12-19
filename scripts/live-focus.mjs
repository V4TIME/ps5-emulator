import assert from 'node:assert/strict'

// After Reset all, both setup pages start at their first choice. Only the
// first press targets a button explicitly: later presses rely on real focus.
export async function checkReducedFocus(page) {
  const button = name => page.getByRole('button', { name, exact:true })
  const click = name => button(name).click()
  const toggle = async () => {
    await click('Settings'); await click('Accessibility'); await click('Reduce motion'); await click('Back')
  }
  await toggle()
  await click('Game options'); await click('Setup')
  for (const [screen, steps] of [['navigation',2], ['text',3]]) {
    await page.locator(`[data-screen="${screen}"] [data-motion="0"]`).waitFor()
    const next = button('Next choice'), prev = button('Previous choice')
    assert(await prev.isDisabled())
    await next.focus()
    for (const [active,other] of [[next,prev],[prev,next]]) {
      for (let step = 1; step <= steps; step++) {
        await page.keyboard.press('Enter')
        assert.equal(await page.locator('[data-motion]').getAttribute('data-motion'), '0')
        assert.equal(await active.isDisabled(), step === steps)
        assert(await (step === steps ? other : active).evaluate(el => document.activeElement === el),
          `${screen}: keep focus on an enabled choice with Reduce Motion, step ${step}`)
      }
    }
    if (screen === 'navigation') await click('Continue')
  }
  await click('Back'); await click('Back'); await toggle()
}

export async function checkFocus(page, shot) {
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const screen = name => page.locator(`[data-screen="${name}"]`).waitFor()
  const failures = []
  const check = (ok, message) => { if (!ok) failures.push(message) }
  const hit = el => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  }

  await screen('games')
  await page.setViewportSize({ width: 640, height: 320 })
  for (const name of ['User profile', 'Local players']) {
    await click(name)
    await page.getByRole('textbox', { name: 'Nickname' }).waitFor()
    check(await page.locator('.hub-page :is(input,button):enabled:focus').isVisible(),
      `${name}: empty panel must focus an enabled control`)
    await click('Back')
  }

  await click('Search')
  const search = page.getByRole('searchbox')
  await search.focus()
  check(await search.evaluate(el => {
    const composing = new KeyboardEvent('keydown', { key:'ArrowDown', bubbles:true, cancelable:true, isComposing:true })
    return el.dispatchEvent(composing) && el === document.activeElement
  }), 'Search: let the keyboard handle composition candidates')
  const last = page.locator('.hub-list button[aria-label]').last()
  const title = await last.getAttribute('aria-label')
  await last.click()
  await screen('details')
  await click('Back')
  await screen('search')
  // Don't focus or scroll the result ourselves after returning.
  await shot('focus-search-back')
  const result = button(title)
  check(await result.evaluate(el => el === document.activeElement) && await result.evaluate(hit),
    `Search: Back must restore visible focus to ${title}`)
  await click('Back')

  await click('Settings'); await click('Audio')
  const volume = page.getByRole('slider', { name: 'Volume' })
  await volume.focus()
  await page.keyboard.press('ArrowLeft')
  check(await volume.inputValue() === '99', 'ArrowLeft must decrease Volume from 100')
  await page.keyboard.press('ArrowRight')
  check(await volume.inputValue() === '100', 'ArrowRight must increase Volume')
  await page.keyboard.press('ArrowDown')
  check(await volume.evaluate(el => el !== document.activeElement && el.value === '100' &&
    document.activeElement.matches('.settings :is(button,input):enabled')),
    'ArrowDown must leave Volume for another control without changing its value')

  const reset = button('Reset all')
  for (const dismissal of ['Cancel', 'Escape', 'host Back']) {
    await reset.click()
    check(await button('Cancel').evaluate(el => el === document.activeElement), 'Reset confirmation must focus Cancel')
    if (dismissal === 'Cancel') await click('Cancel')
    else if (dismissal === 'Escape') await page.keyboard.press('Escape')
    else check(await page.evaluate(() => window.__gtaBack()) === 'handled', 'Reset confirmation must consume host Back')
    check(await reset.evaluate(el => el === document.activeElement) && await reset.evaluate(hit),
      `${dismissal}: restore visible focus to Reset all`)
  }
  await reset.click()
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = write
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })
  await button('Confirm reset').press('Enter')
  await button('Retry').waitFor()
  check(await button('Retry').evaluate(el => el === document.activeElement), 'A failed reset must focus Retry, not session-only')
  await page.keyboard.press('Escape')
  check(await reset.evaluate(el => el === document.activeElement), 'Back after a failed reset must restore focus to Reset all')
  await click('UI'); await click('Next text size'); await click('Next text size')
  // Fail just the XL preference write to exercise the actual session-only dialog.
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = original
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })
  await click('Next text size'); await click('Use for this session')
  await page.getByText('X Large', { exact: true }).waitFor()
  await page.getByRole('status').filter({ hasText: /session only/i }).waitFor()
  await shot('focus-xl-session-footer')
  check(await page.locator('.session-only').evaluate(el => el.getBoundingClientRect().top >=
    document.querySelector('footer').getBoundingClientRect().bottom), 'Session notice obscures the Settings footer')
  for (const name of ['Back', 'Restore defaults', 'Reset all']) {
    check(await button(name).evaluate(hit), `640x320 XL: session-only footer blocks ${name}`)
  }
  await click('Back'); await screen('games')
  assert.deepEqual(failures, [], 'Compact focus and footer regressions')
}
