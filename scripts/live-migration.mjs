import assert from 'node:assert/strict'

export async function checkMigration(page) {
  const oldPlayers = 'v4time-local-players-v1', players = 'v4time-local-players-v2'
  const oldSettings = 'v4time-console-v2', settings = 'v4time-console-v3'
  const legacy = 'gta6-emulator-system-v1'
  const title = 'Grand Theft Auto VI'
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const pressed = async name => assert.equal(await button(name).getAttribute('aria-pressed'), 'true', name)
  const nickname = page.getByRole('textbox', { name: 'Nickname' })
  const brightness = page.getByRole('slider', { name: 'App brightness' })
  const stored = key => page.evaluate(k => localStorage.getItem(k), key)
  const reload = async () => {
    await page.reload()
    await page.locator('[data-screen="games"]').waitFor()
  }
  const clean = () => page.evaluate(keys => keys.forEach(k => localStorage.removeItem(k)),
    [oldPlayers, players, oldSettings, settings])
  const harnessSettings = await stored(legacy)
  const roster = JSON.stringify({ names: ['Zoe', 'Ada'], active: 1 })
  const setup = { navigation: 2, textSize: 2, subtitleSize: 1, brightness: 23, scheme: 1, invert: 1 }
  const preferences = JSON.stringify({ schemaVersion: 2, setup })
  async function originals() {
    assert.equal(await stored(legacy), harnessSettings)
    assert.equal(await stored(oldPlayers), roster)
    assert.equal(await stored(oldSettings), preferences)
  }

  await clean()
  const oldWebView = await page.addInitScript(() => { Array.prototype.findLastIndex = undefined })
  try {
    await page.evaluate(records => {
      for (const [key, value] of Object.entries(records)) localStorage.setItem(key, value)
    }, { [oldPlayers]: roster, [oldSettings]: preferences })
    await reload()
    assert.equal(await page.evaluate(() => typeof Array.prototype.findLastIndex), 'undefined')
    assert.equal(await stored(players), null, 'Loading alone must not upgrade players')
    assert.equal(await stored(settings), null, 'Loading alone must not upgrade settings')
    assert.equal(await button('Local players').textContent(), 'Ada')
    await click('User profile')
    assert.deepEqual(await page.locator('.hub-player b').allTextContents(), ['Zoe', 'Ada'])
    assert.equal(await nickname.inputValue(), 'Ada')
    await pressed('Avatar 2')
    await click('Switch')
    assert.equal(await nickname.inputValue(), 'Zoe')
    const renamed = 'பாலா 🎮'
    await nickname.fill(renamed); await click('Save name'); await click('Avatar 5')
    await click('Back'); await click(title); await click('Add to favorites'); await click('Back')
    const upgraded = await stored(players)
    const profile = JSON.parse(upgraded)
    assert.deepEqual(profile.names, [renamed, 'Ada'])
    assert.equal(profile.active, 0)
    assert.deepEqual(profile.avatars, [4, 1])
    assert.deepEqual(profile.favorites, [1, 0])

    await click('Settings'); await click('Display')
    assert.equal(await brightness.inputValue(), '23')
    await click('Camera'); await pressed('Invert vertical: On')
    await click('Audio'); await click('Mute'); await pressed('Mute')
    const saved = JSON.parse(await stored(settings))
    assert.equal(saved.schemaVersion, 3)
    assert.deepEqual(saved.setup, { ...setup, volume: 100, mute: 1, reduceMotion: 0, contrast: 0,
      clock12: 0, captionShade: 1, focusBold: 0 })
    await originals()

    // A failed write makes the whole player session temporary. Exercise each
    // action as the first failure, with a fresh document and real saved data.
    for (const avatar of [true, false]) {
      await reload()
      await click('Settings'); await click('Audio'); await pressed('Mute'); await click('Back')
      assert.equal(await button('Local players').textContent(), renamed)
      await click('User profile'); await pressed('Avatar 5')
      await button(title).waitFor()
      if (!avatar) await click(title)
      await page.evaluate(key => {
        const set = Storage.prototype.setItem
        Storage.prototype.setItem = function (name, value) {
          if (name === key) throw new DOMException('Storage full', 'QuotaExceededError')
          return set.call(this, name, value)
        }
      }, players)
      if (avatar) {
        await click('Avatar 6'); await pressed('Avatar 6')
      } else {
        await click('Remove from favorites'); await button('Add to favorites').waitFor()
      }
      assert.match(await page.getByRole('status').innerText(), /session only/i)
      assert.equal(await stored(players), upgraded)
    }
    await reload()
    await click('User profile'); await pressed('Avatar 5'); await button(title).waitFor()
    await click('Back'); await click('Games'); await click('Battlefield 2042'); await click('Add to favorites')
    assert.deepEqual(JSON.parse(await stored(players)).favorites, [524289, 0])
    await reload(); await click('User profile'); await button(title).waitFor(); await button('Battlefield 2042').waitFor()
    await click('Switch'); assert.equal(await button('Battlefield 2042').count(), 0)
    await click('Switch'); await button(title).waitFor(); await button('Battlefield 2042').waitFor()
    assert.deepEqual(JSON.parse(await stored(players)).favorites, [524289, 0])

    // Invalid current records must survive edits even with valid older copies.
    const badSettings = JSON.stringify({ schemaVersion: 3, setup: { ...saved.setup, brightness: 23.5 } })
    for (const invalid of [{ avatars: [6, 1] }, { names: ['Rae', 'Sam\tLee'] },
      { names: ['Rae', 'Sam\uD800'] }, { favorites: [1, 1048576] }]) {
      const badPlayers = JSON.stringify({ ...profile, ...invalid })
      await page.evaluate(records => {
        for (const [key, value] of Object.entries(records)) localStorage.setItem(key, value)
      }, { [players]: badPlayers, [settings]: badSettings })
      await reload()
      await click('Local players')
      await page.getByText(/Player changes.*session only/i).waitFor()
      assert.deepEqual(await page.locator('.hub-player b').allTextContents(), [], 'No partial roster')
      await nickname.fill('Temp'); await click('Add player')
      await page.getByText('Playing as Temp', { exact: true }).waitFor()
      assert.deepEqual(await page.locator('.hub-player b').allTextContents(), ['Temp'])
      assert.equal(await stored(players), badPlayers)
    }
    await click('Back'); await click('Settings'); await click('Display')
    assert.equal(await brightness.inputValue(), '17')
    await click('Audio'); await click('Mute'); await pressed('Mute')
    await page.getByText(/Settings apply to this session only/i).waitFor()
    assert.equal(await stored(settings), badSettings)
    await originals()
  } finally {
    await oldWebView.dispose()
    await clean()
    await reload()
  }
}
