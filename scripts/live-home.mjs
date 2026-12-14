import assert from 'node:assert/strict'

const gta = 'Grand Theft Auto VI'
const header = ['Games', 'Media', 'Search', 'Settings', 'User profile']
const rail = ['Game hub', gta, 'Call of Duty', 'Grand Theft Auto V', 'The Sims 4', 'Destiny 2',
  'Call of Duty: Infinite Warfare', 'Call of Duty: Modern Warfare Remastered',
  'Call of Duty: Modern Warfare 2 Campaign Remastered', 'Call of Duty: WWII', 'Battlefield 2042', 'Game library']
const actions = ['Play Game', 'Game options', 'Local players', 'Player options']

// Run after real-time playback checks so the controlled clock cannot affect them.
export async function checkLaunchResume(page) {
  const start = Date.now()
  await page.clock.install({ time:new Date(start) })
  await page.clock.pauseAt(new Date(start + 5000))
  const button = name => page.getByRole('button', { name, exact:true })
  const click = name => page.getByRole('button', { name, exact:true }).evaluate(b => b.click())
  const route = async name => assert.equal(await page.locator('main').getAttribute('data-screen'), name)
  try {
    await click('Play Game'); await route('connecting')
    for (const ms of [400, 650]) {
      await page.clock.fastForward(ms)
      await page.evaluate(() => { window.__gtaPause(); window.__gtaPause() })
      await page.clock.fastForward(5000); await route('connecting')
      await click('Resume launch')
      assert.equal(await button('Cancel').evaluate(b => document.activeElement === b), true,
        'Resume must move keyboard focus to the remaining launch action')
    }
    await page.clock.fastForward(740); await route('connecting')
    await page.clock.fastForward(20); await route('opening')
    await page.evaluate(() => window.__gtaBack()); await route('games')
  } finally { await page.clock.resume() }
}

async function layout(page, expanded, { left = 0, right = 0, top = 0, bottom = 0 } = {}) {
  await page.waitForFunction(() => !document.getAnimations().some(a =>
    a.playState !== 'finished' && a.effect.getComputedTiming().endTime < Infinity))
  const controls = await page.getByRole('button').evaluateAll(nodes => nodes.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect()
    const hit = [.25,.5,.75].every(u => el.contains(document.elementFromPoint(x + u * width, y + height/2)))
    return { name: el.getAttribute('aria-label') || el.textContent, x, y, width, height, hit }
  }))
  assert.deepEqual(controls.map(b => b.name), [...header, ...(expanded ? rail : [gta]), ...actions])
  const size = page.viewportSize()
  for (const b of controls) {
    assert(b.hit && b.x >= left - .5 && b.y >= top - .5 && b.x + b.width <= size.width - right + .5 &&
      b.y + b.height <= size.height - bottom + .5 && b.width >= 44 && b.height >= 44, `Unsafe Home target: ${JSON.stringify(b)}`)
  }
  return controls
}

// Exercise the expanded rail with both migrated settings and the actual XL selection.
export async function checkHomeInsets(page, shot, label) {
  for (const [width,height,left,right] of [[740,365,0,34],[640,320,34,0],[844,390,0,34],[915,412,34,0]]) {
    const edges = { left, right, top:24, bottom:24 }
    await page.setViewportSize({ width, height })
    await page.evaluate(values => {
      for (const [edge,value] of Object.entries(values)) document.documentElement.style.setProperty('--native-'+edge,`${value}px`)
    }, edges)
    const controls = await layout(page,true,edges)
    const cover = controls.find(b => b.name === gta)
    const title = await page.locator('.hub-title').boundingBox()
    const mark = await page.getByRole('img',{ name:gta }).boundingBox()
    const copy = await page.getByText(/Experience the biggest, most immersive evolution/).boundingBox()
    const name = `home-${label}-${width}x${height}`
    await shot(name)
    assert(cover.y + cover.height <= Math.min(mark.y,copy.y), `${name}: cover overlaps logo or description`)
    assert(title.y + title.height <= copy.y, `${name}: title overlaps description`)
    assert(mark.y + mark.height <= copy.y || mark.x + mark.width <= copy.x, `${name}: logo overlaps description`)
    assert(Math.max(mark.y + mark.height,copy.y + copy.height) <= controls.find(b => b.name === 'Play Game').y,
      `${name}: artwork overlaps Play`)
  }
  await page.evaluate(() => {
    for (const edge of ['left','right','top','bottom']) document.documentElement.style.removeProperty('--native-'+edge)
  })
}

export async function checkHome(page, shot) {
  const button = name => page.getByRole('button', { name, exact: true })
  const key = name => page.keyboard.press(name)
  const back = () => page.evaluate(() => window.__gtaBack())
  const focus = async name => assert.equal(await page.evaluate(() =>
    document.activeElement.getAttribute('aria-label') || document.activeElement.textContent), name)
  await page.setViewportSize({ width:1280, height:720 })
  await page.evaluate(() => document.fonts.ready)
  const collapsed = await layout(page,false)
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
  const logo = await page.getByRole('img',{ name:gta }).boundingBox()
  close(logo.x,114); close(logo.y,342); close(logo.width,129)
  assert.equal(await description.evaluate(el => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return range.getClientRects().length
  }),2)
  await key('ArrowUp'); await focus(gta)
  const row = await layout(page,true)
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
  await key('Escape'); await focus('Play Game'); await layout(page,false)
  await key('ArrowRight'); await focus('Game options')
  await key('Enter'); await button('Details').tap(); await button('Play Game').tap()
  await button('Cancel').tap(); await focus('Play Game'); await back(); await focus('Details')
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
    await layout(page,true,{left,right}); await shot(`home-rail-${left}`)
    await button('Battlefield 2042').tap(); await page.getByRole('heading',{name:'Battlefield 2042',exact:true}).waitFor()
    await page.getByText('Catalog only',{exact:true}).waitFor()
    await button('Back').tap(); await focus('Battlefield 2042')
    assert.equal(await back(),'handled'); await focus('Play Game'); await layout(page,false,{left,right})
    await button('Games').tap()
  }
  await checkHomeInsets(page,shot,'migrated')
  await back(); await page.setViewportSize({ width:844, height:390 })
  for (const reduced of [false,true]) {
    await page.emulateMedia({ reducedMotion:reduced ? 'reduce' : 'no-preference' })
    const moving = await button('Play Game').evaluate(el => {
      el.click()
      return new Promise(resolve => requestAnimationFrame(() => {
        const animations = document.querySelector('[data-screen=connecting]').getAnimations({subtree:true})
        resolve(animations.filter(a => a.animationName).map(a => ({
          name:a.animationName, duration:a.effect.getComputedTiming().duration,
          sweep:a.effect.getKeyframes().some(k => k.maskPosition || k.webkitMaskPosition || k.webkitMaskPositionX || k.clipPath)
        })))
      }))
    })
    if (reduced) assert.deepEqual(moving, [], 'Reduce Motion suppresses both press and sweep')
    else assert(moving.some(a => a.name === 'cover-press' && a.duration <= 220) &&
      moving.some(a => a.name === 'cover-sweep' && a.sweep && a.duration >= 400),
      'Expected short press and directional depth sweep')
    await button('Cancel').tap(); await focus('Play Game')
  }
  await page.emulateMedia({ reducedMotion:'no-preference' })
}
