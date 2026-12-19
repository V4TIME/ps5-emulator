import assert from 'node:assert/strict'

export async function checkProfile(page) {
  const key = 'v4time-local-players-v2'
  const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key)
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const nickname = page.getByRole('textbox', { name: 'Nickname' })
  const bio = page.getByRole('textbox', { name: 'Bio', exact: true })
  const reload = async () => {
    await page.reload()
    await button('User profile').waitFor()
  }
  await click('Local players')
  for (const name of ['Jo', 'Kai']) {
    await nickname.fill(name)
    await click('Add player')
  }
  await click('Back'); await click('User profile')
  assert.equal(await button('Choose photo').count(), 1, 'Missing local photo picker in User profile')

  // Only a centered square crop removes both red bands.
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512; canvas.height = 256
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'red'; ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = 'lime'; ctx.fillRect(128, 0, 256, 256)
    return canvas.toDataURL().split(',')[1]
  })
  const file = { name: 'wide.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }
  async function choose(label, files) {
    const [picker] = await Promise.all([page.waitForEvent('filechooser'), click(label)])
    assert.equal(picker.isMultiple(), false)
    await picker.setFiles(files)
  }
  await choose('Choose photo', file)
  const preview = page.getByAltText('Photo preview')
  await preview.waitFor()
  const photo = await preview.getAttribute('src')
  assert.match(photo, /^data:image\/jpeg;base64,/)
  assert.ok(photo.length <= 32768)
  assert.deepEqual(await preview.evaluate(async img => {
    await img.decode()
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.drawImage(img, 0, 0)
    return [img.naturalWidth, img.naturalHeight, ...[4, 187].map(x => ctx.getImageData(x, 50, 1, 1).data[1] > 240)]
  }), [192, 192, true, true])
  const text = 'பாலா 🎮 <b>Local</b>'
  await bio.fill(text)
  assert.ok(!(await stored()).photos?.[1], 'Preview must not save')
  await click('Save profile')
  assert.deepEqual((await stored()).bios, ['', text])
  assert.deepEqual((await stored()).photos, ['', photo])
  await click('Back'); await reload()
  for (const label of ['User profile', 'Local players']) {
    assert.equal(await button(label).locator('img').getAttribute('src'), photo)
  }
  await click('User profile')
  assert.equal(await bio.inputValue(), text)
  assert.equal(await page.locator('.hub-identity img').getAttribute('src'), photo)
  assert.equal(await page.locator('.hub-player img').getAttribute('src'), photo)
  await choose('Replace photo', { ...file, buffer: Buffer.concat([file.buffer, Buffer.alloc(8 * 1024 * 1024)]) })
  await page.getByRole('alert').waitFor()
  assert.equal(await preview.getAttribute('src'), photo)
  await click('Cancel changes')
  await choose('Replace photo', { ...file, buffer: Buffer.from('invalid') })
  await page.getByRole('alert').waitFor()
  assert.equal(await preview.getAttribute('src'), photo)
  await click('Remove photo'); await bio.fill('discard'); await click('Cancel changes')
  assert.equal(await preview.getAttribute('src'), photo)
  assert.equal(await bio.inputValue(), text)
  await choose('Replace photo', [])
  assert.equal(await preview.getAttribute('src'), photo)

  // Hold a real decode until another player owns the editor.
  await page.evaluate(() => {
    const decode = window.createImageBitmap
    window.createImageBitmap = async (...args) => {
      window.createImageBitmap = decode
      const image = await decode(...args)
      await new Promise(resolve => { window.releaseProfilePhoto = resolve })
      return image
    }
  })
  await choose('Replace photo', { name: 'square.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo.split(',')[1], 'base64') })
  await page.waitForFunction(() => window.releaseProfilePhoto !== undefined)
  await click('Switch')
  await page.evaluate(() => {
    window.releaseProfilePhoto()
    delete window.releaseProfilePhoto
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  assert.equal(await bio.inputValue(), '')
  assert.equal(await preview.count(), 0)
  await bio.fill('🎮'.repeat(161))
  assert.equal(await bio.inputValue(), '🎮'.repeat(160))
  await bio.fill('Jo only'); await click('Save profile')
  await click('Switch')
  assert.equal(await bio.inputValue(), text)
  await click('Remove photo'); await click('Save profile'); await click('Back')
  assert.deepEqual((await stored()).photos, ['', ''])
  assert.deepEqual((await stored()).bios, ['Jo only', text])
  assert.equal(await button('User profile').locator('img').count(), 0)

  // An unreadable extension must not result in a partial import or overwrite.
  const saved = await stored()
  const frame = 'ffd8ffc0000b0800c000c001011100' // 192×192, one component
  for (const [reason, hex] of [
    ['missing scan', frame + 'ffd9'],
    ['empty scan', frame + 'ffda0008010100003f00ffd9'],
    ['invalid JPEG', '000000'],
  ]) {
    const invalid = 'data:image/jpeg;base64,' + Buffer.from(hex, 'hex').toString('base64')
    const bad = JSON.stringify({ ...saved, photos: ['', invalid] })
    await page.evaluate(([k, raw]) => localStorage.setItem(k, raw), [key, bad])
    await reload(); await click('User profile')
    assert.equal(await page.locator('.hub-player').count(), 0, `Imported players with ${reason}`)
    await page.getByText(/Player changes.*session only/i).waitFor()
    await nickname.fill('Temp'); await click('Add player')
    assert.equal(await page.evaluate(k => localStorage.getItem(k), key), bad)
  }
  await page.evaluate(k => localStorage.removeItem(k), key)
  await reload()
}
