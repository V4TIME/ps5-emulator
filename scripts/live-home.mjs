import assert from 'node:assert/strict'

const gta = 'Grand Theft Auto VI'
const header = ['Games', 'Media', 'Search', 'Settings', 'User profile']
const rail = ['Game hub', gta, 'Call of Duty', 'Grand Theft Auto V', 'The Sims 4', 'Destiny 2',
  'Call of Duty: Infinite Warfare', 'Call of Duty: Modern Warfare Remastered',
  'Call of Duty: Modern Warfare 2 Campaign Remastered', 'Call of Duty: WWII', 'Battlefield 2042', 'Game library']
const actions = ['Play Game', 'Game options', 'Local players', 'Player options']

export async function checkHome(page, shot) {
  const button = name => page.getByRole('button', { name, exact: true })
  const key = name => page.keyboard.press(name)
  const back = () => page.evaluate(() => window.__gtaBack())
  const settle = () => page.evaluate(() => Promise.all(document.getAnimations()
    .filter(a => a.effect.getComputedTiming().endTime < Infinity).map(a => a.finished.catch(() => {}))))
  const focus = async name => assert.equal(await page.evaluate(() =>
    document.activeElement.getAttribute('aria-label') || document.activeElement.textContent), name)
  async function layout(expanded, left = 0, right = 0) {
    await settle()
    const controls = await page.getByRole('button').evaluateAll(nodes => nodes.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect()
      const hit = [.25,.5,.75].every(u => el.contains(document.elementFromPoint(x + u * width, y + height/2)))
      return { name: el.getAttribute('aria-label') || el.textContent, x, y, width, height, hit }
    }))
    assert.deepEqual(controls.map(b => b.name), [...header, ...(expanded ? rail : [gta]), ...actions])
    const size = page.viewportSize()
    for (const b of controls) {
      assert(b.hit && b.x >= left - .5 && b.y >= -.5 && b.x + b.width <= size.width - right + .5 &&
        b.y + b.height <= size.height + .5 && b.width >= 44 && b.height >= 44, `Unsafe Home target: ${JSON.stringify(b)}`)
    }
    return controls
  }
  await page.setViewportSize({ width:1280, height:720 })
  await page.evaluate(() => document.fonts.ready)
  const collapsed = await layout(false)
  await shot('photo-home')
  assert(await button('Games').isEnabled(), 'Games must expose the expanded library row on touch')
  const description = page.getByText(/Experience the biggest, most immersive evolution/)
  assert(await description.isVisible(), 'Missing two-line Home description')
  const close = (value, expected, tolerance = 8) => assert(Math.abs(value - expected) <= tolerance, `${value} vs ${expected}`)
  for (const [name,x,y,w] of [[gta,111,84,120],['Play Game',114,563,224],['Game options',349,563,48],['Local players',114,652]]) {
    const box = collapsed.find(b => b.name === name)
    close(box.x,x); close(box.y,y); if (w) close(box.width,w)
  }
  const text = await description.boundingBox()
  close(text.x,114); close(text.y,466); close(text.height,56,10)
  await key('ArrowUp'); await focus(gta)
  const row = await layout(true)
  await shot('expanded-home')
  for (const [index,name] of rail.entries()) {
    const b = row.find(b => b.name === name)
    close(b.x, index < 2 ? [34,111][index] : 238 + (index-2)*76); close(b.y,84)
    close(b.width, name === gta ? 120 : 70)
  }
  await key('ArrowUp'); await focus('Games')
  for (const name of header.slice(1)) { await key('ArrowRight'); await focus(name) }
  await key('ArrowDown'); await focus(gta)
  await key('ArrowRight'); await focus('Call of Duty')
  await key('ArrowRight'); await focus('Grand Theft Auto V')
  await key('Enter'); await page.getByRole('heading',{name:'Grand Theft Auto V',exact:true}).waitFor()
  assert.equal(await button('Play Game').count(),0)
  await back(); await focus('Grand Theft Auto V')
  await key('Escape'); await focus('Play Game'); await layout(false)
  await key('ArrowRight'); await focus('Game options')
  await key('Enter'); await button('Details').tap(); await back(); await focus('Details')
  await back(); await focus('Game options')
  await key('ArrowDown'); await focus('Player options')
  await key('ArrowLeft'); await focus('Local players')
  await key('ArrowUp'); await focus('Play Game')
  await button('Games').tap(); await focus(gta)
  for (const name of ['Game hub','Game library']) {
    await button(name).tap(); await page.getByRole('searchbox').waitFor()
    await back(); await focus(name)
  }
  await page.setViewportSize({ width:640, height:320 })
  for (const [left,right] of [[34,0],[0,34]]) {
    await page.evaluate(([l,r]) => {
      document.documentElement.style.setProperty('--native-left',`${l}px`)
      document.documentElement.style.setProperty('--native-right',`${r}px`)
    },[left,right])
    await layout(true,left,right); await shot(`home-rail-${left}`)
    await button('Battlefield 2042').tap(); await page.getByText('Catalog only',{exact:true}).waitFor()
    await button('Back').tap(); await focus('Battlefield 2042')
    assert.equal(await back(),'handled'); await focus('Play Game'); await layout(false,left,right)
    await button('Games').tap()
  }
  await page.evaluate(() => document.documentElement.style.removeProperty('--native-right'))
  await back(); await page.setViewportSize({ width:844, height:390 })
  for (const reduced of [false,true]) {
    await page.emulateMedia({ reducedMotion:reduced ? 'reduce' : 'no-preference' })
    const moving = await button('Play Game').evaluate(el => {
      el.click()
      return new Promise(resolve => requestAnimationFrame(() => {
        const animations = document.querySelector('[data-screen=connecting]').getAnimations({subtree:true})
        resolve(animations.some(a => a.effect.getKeyframes().some(k => k.transform?.includes('scale'))))
      }))
    })
    assert.equal(moving,!reduced, 'Launch depth motion must respect Reduce Motion')
    await button('Cancel').tap(); await focus('Play Game')
  }
  await page.emulateMedia({ reducedMotion:'no-preference' })
}
