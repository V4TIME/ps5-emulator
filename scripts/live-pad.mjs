import assert from 'node:assert/strict'

export async function checkPad(page) {
  const button = name => page.getByRole('button', { name, exact: true })
  const screen = name => page.locator(`[data-screen="${name}"]`).waitFor()

  await screen('games')
  await button('Game options').click()
  await button('Setup').click()
  await screen('navigation')
  await button('Continue').click()
  await screen('text')
  await page.locator('[data-motion="0"]').waitFor()
  await button('Continue').click()
  await screen('recorded')

  const stage = page.locator('main[data-screen="recorded"][data-stage="0"]')
  await stage.waitFor()
  const video = page.locator('video[data-recorded]')
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && v.readyState >= 2 && v.currentTime >= 65.8 && v.currentTime < 66.5 && !v.seeking
  })
  let originalNode = await video.evaluate(v => {
    v.__task2Loads = 0
    v.addEventListener('loadstart', () => v.__task2Loads++)
    return { src: v.currentSrc, loads: v.__task2Loads }
  })
  assert.deepEqual(await video.evaluate(v => [new URL(v.currentSrc).pathname.split('/').at(-1),
    v.videoWidth, v.videoHeight, v.playbackRate, v.defaultPlaybackRate, v.controls,
    Math.abs(v.duration - 82.415656) <= .02]),
  ['gta6-opening.mp4', 1280, 720, 1, 1, false, true])
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert(await video.evaluate(v => v.paused && v.currentTime >= 74.56 && v.currentTime <= 74.64))
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0')

  await video.evaluate(v => { v.src = new URL('transitions/loading-page.mp4', document.baseURI).href })
  await page.getByRole('alert').filter({ hasText:'Recording could not be verified.' }).waitFor()
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0', 'An unapproved source cannot unlock a later stage')
  assert(await button('Continue').isDisabled(), 'An unapproved source leaves Continue disabled')
  await button('Retry this scene').click()
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && v.readyState >= 2 && !v.seeking && v.currentSrc.includes('gta6-opening.mp4') &&
      Math.abs(v.currentTime - 65.8) < .04
  })
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0', 'Retry resumes the same explicit stage')
  originalNode = await video.evaluate(v => ({ src:v.currentSrc, loads:v.__task2Loads }))

  await button('Continue').click()
  await page.locator('main[data-screen="recorded"][data-stage="1"]').waitFor()
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && !v.seeking && !v.paused && Math.abs(v.currentTime - 75) < .04
  })
  assert(await video.evaluate((v, previous) => v === document.querySelector('video[data-recorded]') &&
    v.currentSrc === previous.src && v.__task2Loads === previous.loads, originalNode))
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert(await video.evaluate(v => Math.abs(v.currentTime - 78.2) <= .04 && v.paused))
  await button('Continue').click()
  await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && !v.seeking && !v.paused && Math.abs(v.currentTime - 79.2) < .04
  })
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.ended)
  assert.equal(await page.locator('main').getAttribute('data-stage'), '2', 'natural end cannot complete the scene')
  await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
  await button('Resume').waitFor()
  assert(await button('Continue').isDisabled(), 'Continue stays disabled until explicit Resume after suspension')
  await button('Resume').click()
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.ended)

  await button('Settings').click()
  await screen('settings')
  await page.getByRole('heading',{name:'Control scheme'}).waitFor()
  await button('Next scheme').click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('v4time-console-v3')).setup.scheme === 1)
  assert(await video.evaluate((v, previous) => v === document.querySelector('video[data-recorded]') &&
    v.currentSrc === previous.src && v.__task2Loads === previous.loads && v.ended, originalNode),
  'controller Settings must not reload or seek the recorded element')
  await button('Back').click()
  await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  assert(await button('Settings').evaluate(el => el === document.activeElement), 'Back restores controller Settings focus')
  await button('Resume').click()
  assert(await video.evaluate(v => v.ended), 'Resume at the natural endpoint keeps the last frame')

  await button('Continue').click()
  await screen('practice')
  assert.equal(await page.locator('video[data-recorded]').count(), 0)
  const pad = page.locator('.touch-pad')
  await pad.waitFor()
  const geometry = [
    [640,320,0,0,0,0], [844,390,34,0,12,16], [844,390,0,34,12,16], [1280,720,16,24,12,16],
  ]
  for (const [width,height,left,right,top,bottom] of geometry) {
    await page.setViewportSize({ width, height })
    await page.evaluate(([l,r,t,b]) => {
      for (const [key,value] of Object.entries({ left:l, right:r, top:t, bottom:b }))
        document.documentElement.style.setProperty(`--native-${key}`,`${value}px`)
      document.querySelector('main').style.setProperty('--scale','1.24')
    }, [left,right,top,bottom])
    const controls = await page.evaluate(() => [...document.querySelectorAll('.touch-pad button')].map(button => {
      const r = button.getBoundingClientRect()
      return { name: button.getAttribute('aria-label'), x: r.x + r.width / 2, y: r.y + r.height / 2,
        left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height }
    }))
    const expected = [
      ['Up',left+98,height-bottom-146],['Right',left+148,height-bottom-96],
      ['Down',left+98,height-bottom-46],['Left',left+48,height-bottom-96],
      ['Pause',width-right-98,height-bottom-146],['Scheme',width-right-148,height-bottom-96],
      ['Back',width-right-48,height-bottom-96],['Confirm',width-right-98,height-bottom-46],
    ]
    assert.deepEqual(controls.map(({name,x,y}) => [name,x,y]), expected.map(([name,x,y]) => [name,x,y]), `${width}x${height} safe geometry`)
    for (const control of controls) {
      assert(control.width >= 48 && control.height >= 48, JSON.stringify(control))
      assert(control.left >= left-1 && control.right <= width-right+1 && control.top >= top-1 && control.bottom <= height-bottom+1)
    }
    for (let i=0;i<controls.length;i++) for (let j=i+1;j<controls.length;j++) {
      const a=controls[i],b=controls[j]
      assert(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
        `Controls overlap at ${width}x${height}: ${a.name}/${b.name}`)
    }
    const follow = await page.locator('.floating-follow').boundingBox()
    assert(follow && Math.abs(follow.x-(width-right-72))<=1 && Math.abs(follow.y-(top+8))<=1,
      `Follow safe-corner position: ${JSON.stringify(follow)}`)
    assert(controls.every(c => c.right <= follow.x || c.left >= follow.x+follow.width || c.bottom <= follow.y || c.top >= follow.y+follow.height))
  }
  await page.setViewportSize({width:844,height:390})
  await page.evaluate(() => {
    for (const side of ['left','right','top','bottom']) document.documentElement.style.setProperty(`--native-${side}`,'0px')
    document.querySelector('main').style.setProperty('--scale','1')
  })

  const feedback = page.locator('.practice-feedback > span')
  const selected = () => page.locator('.practice-map i.selected').innerText()
  await button('Confirm').click()
  assert.equal(await feedback.innerText(), 'Confirm', 'pointer activation sends Confirm once')
  const touch = name => page.locator(`.touch-pad button[aria-label="${name}"]`)
  await page.evaluate(() => {
    const pointer=(node,type,id)=>node.dispatchEvent(new PointerEvent(type,
      { pointerId:id, pointerType:'touch', button:0, bubbles:true, cancelable:true }))
    window.__task2Controls=Object.fromEntries([...document.querySelectorAll('.touch-pad button')]
      .map(node=>[node.getAttribute('aria-label'),node]))
    pointer(window.__task2Controls.Left,'pointerdown',11)
    pointer(window.__task2Controls.Confirm,'pointerdown',22)
  })
  assert(await touch('Left').evaluate(el => el.classList.contains('is-pressed')))
  assert(await touch('Confirm').evaluate(el => el.classList.contains('is-pressed')))
  await touch('Left').evaluate(el => el.dispatchEvent(new PointerEvent('pointerup',
    { pointerId:11, pointerType:'touch', button:0, bubbles:true, cancelable:true })))
  assert.equal(await feedback.innerText(), 'Left')
  assert(await touch('Confirm').evaluate(el => el.classList.contains('is-pressed')), 'other pointer remains owned')
  await touch('Confirm').evaluate(el => el.dispatchEvent(new PointerEvent('pointercancel',
    { pointerId:22, pointerType:'touch', button:0, bubbles:true, cancelable:true })))
  assert(!(await touch('Confirm').evaluate(el => el.classList.contains('is-pressed'))))
  assert.equal(await feedback.innerText(), 'Left', 'cancelled pointer does not dispatch')
  await page.evaluate(() => {
    const pointer=(node,type,id)=>node.dispatchEvent(new PointerEvent(type,
      { pointerId:id, pointerType:'touch', button:0, bubbles:true, cancelable:true }))
    pointer(window.__task2Controls.Back,'pointerdown',33)
    pointer(window.__task2Controls.Back,'lostpointercapture',33)
  })
  assert(!(await touch('Back').evaluate(el => el.classList.contains('is-pressed'))))
  assert.equal(await feedback.innerText(),'Left','lost capture does not trigger Back')
  await page.evaluate(() => {
    const pointer=(node,type,id)=>node.dispatchEvent(new PointerEvent(type,
      { pointerId:id, pointerType:'touch', button:0, bubbles:true, cancelable:true }))
    pointer(window.__task2Controls.Up,'pointerdown',44)
    document.dispatchEvent(new Event('visibilitychange'))
    pointer(window.__task2Controls.Up,'pointerup',44)
  })
  assert(!(await touch('Up').evaluate(el => el.classList.contains('is-pressed'))))
  assert.equal(await feedback.innerText(),'Left','visibility loss cancels without dispatch')
  await page.evaluate(() => {
    const node=window.__task2Controls.Up
    node.dispatchEvent(new PointerEvent('pointerdown',{pointerId:45,pointerType:'touch',button:0,bubbles:true}))
    node.dispatchEvent(new PointerEvent('pointerup',{pointerId:45,pointerType:'touch',button:0,bubbles:true}))
  })
  assert.equal(await feedback.innerText(),'Up','a fresh pointer works after cancellation')
  await touch('Right').focus(); await page.keyboard.press('Enter')
  assert.equal(await selected(), '5', 'focused semantic button activates one Right action')
  assert.equal(await feedback.innerText(), 'Right')
  await page.keyboard.press('ArrowUp')
  assert.equal(await selected(), '4', 'practice arrows use the route-scoped pad path')
  await page.keyboard.press('Escape')
  await screen('recorded')
  assert.equal(await page.locator('main').getAttribute('data-stage'), '2')

  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.phase === 'playing')
  await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
  const resumed = page.locator('video[data-recorded]')
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.paused)
  assert(await resumed.evaluate(v => v.currentTime >= 79.16 && v.currentTime < 82.3))
  await button('Resume').waitFor()
  assert(await resumed.evaluate(v => v.paused), 'Android return cannot autoplay')
  await button('Resume').click()
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.ended)
  assert.equal(await page.locator('main').getAttribute('data-stage'), '2')
  await button('Continue').click()
  await screen('practice')

  await page.evaluate(() => {
    const gamepad={buttons:Array.from({length:16},()=>({pressed:false}))}
    window.__task2Gamepad=gamepad
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[gamepad]})
  })
  const gp = (buttonIndex,pressed) => page.evaluate(([index,down]) => { window.__task2Gamepad.buttons[index].pressed=down },[buttonIndex,pressed])
  await gp(12,true)
  await page.waitForFunction(() => document.querySelector('.practice-feedback > span')?.textContent === 'Up')
  await page.evaluate(() => new Promise(resolve => {
    const until=performance.now()+180
    function wait(){ if(performance.now()>=until) resolve(); else requestAnimationFrame(wait) }
    requestAnimationFrame(wait)
  }))
  assert.equal(await selected(),'3','held D-pad press is edge-triggered')
  await gp(12,false); await gp(0,true)
  await page.waitForFunction(() => document.querySelector('.practice-feedback > span')?.textContent === 'Confirm')
  await gp(0,false); await gp(3,true)
  await page.waitForFunction(() => document.querySelector('.pad-pause')?.getAttribute('aria-pressed') === 'true')
  await gp(3,false); await gp(12,true)
  await page.evaluate(() => new Promise(resolve => {
    const until=performance.now()+120
    function wait(){ if(performance.now()>=until) resolve(); else requestAnimationFrame(wait) }
    requestAnimationFrame(wait)
  }))
  assert.equal(await selected(),'3','paused practice ignores directional inputs')
  await gp(12,false); await gp(3,true)
  await page.waitForFunction(() => document.querySelector('.pad-pause')?.getAttribute('aria-pressed') === 'false')
  await gp(3,false); await gp(2,true)
  await page.waitForFunction(() => document.querySelector('.practice-feedback > span')?.textContent === 'Scheme')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('v4time-console-v3')).setup.scheme), 0,
    'gamepad X toggles the scheme through the saved Rust path')
  await gp(2,false)
  await gp(1,true)
  await screen('recorded')
  assert.equal(await page.locator('main').getAttribute('data-stage'),'2','gamepad B maps to one Back')
  await gp(1,false)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await button('Continue').click(); await screen('practice')
  await page.evaluate(key => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      Storage.prototype.setItem = write
      if (name === key) throw new DOMException('Storage full', 'QuotaExceededError')
      return write.call(this, name, value)
    }
  }, 'v4time-console-v3')
  await touch('Scheme').click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor()
  await gp(2,true)
  await page.evaluate(() => new Promise(resolve => {
    const until = performance.now() + 120
    function wait() { if (performance.now() >= until) resolve(); else requestAnimationFrame(wait) }
    requestAnimationFrame(wait)
  }))
  await dialog.getByRole('button', { name:'Back', exact:true }).click()
  await dialog.waitFor({ state:'hidden' })
  await page.evaluate(() => new Promise(resolve => {
    const until = performance.now() + 120
    function wait() { if (performance.now() >= until) resolve(); else requestAnimationFrame(wait) }
    requestAnimationFrame(wait)
  }))
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('v4time-console-v3')).setup.scheme), 0,
    'A button held through a modal must not become a new gamepad press when it closes')
  await gp(2,false)
}
