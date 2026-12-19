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
  await page.evaluate(() => {
    const prototype = HTMLVideoElement.prototype
    window.__task2OriginalFrame = prototype.requestVideoFrameCallback
    window.__task2Frames = []
    window.__task2AutoFrames = false
    window.__task2NoFrame = true
    Object.defineProperty(prototype, 'requestVideoFrameCallback', { configurable: true, get() {
      if (window.__task2NoFrame) return undefined
      return callback => {
        if (!this.matches('[data-recorded]')) return window.__task2OriginalFrame.call(this, callback)
        if (window.__task2AutoFrames) return window.__task2OriginalFrame.call(this, (now, frame) => {
          window.__task2LastFrame = frame.mediaTime
          callback(now, frame)
        })
        const id = window.__task2Frames.length + 1
        window.__task2Frames.push({ id, node: this, callback })
        return id
      }
    } })
  })
  await button('Continue').click()
  await screen('recorded')

  const stage = page.locator('main[data-screen="recorded"][data-stage="0"]')
  await stage.waitFor()
  const video = page.locator('video[data-recorded]')
  await video.waitFor()
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.phase === 'unavailable')
  assert(await button('Continue').isDisabled(), 'Missing decoded-frame support cannot claim settlement')
  assert.match(await page.locator('.recorded-recovery[role="status"]').innerText(), /Decoded frame verification is unavailable/i)
  await page.evaluate(() => { window.__task2NoFrame = false })
  await video.evaluate(v => v.dispatchEvent(new Event('seeked')))
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && v.readyState >= 2 && v.currentTime >= 65.8 && v.currentTime < 66.5 && !v.seeking
  })
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.waitForTimeout(280)
  assert.notEqual(await page.locator('.recorded-scene').getAttribute('data-settled'), 'true',
    'A delayed frame callback cannot be replaced by a currentTime-only timeout')
  assert(await button('Continue').isDisabled(), 'A delayed frame callback cannot enable Continue')
  await page.evaluate(() => window.__gtaPause())
  await button('Resume').waitFor()
  const frame = mediaTime => page.evaluate(time => {
    const pending = window.__task2Frames.shift()
    if (!pending) throw new Error('Expected a pending decoded-frame callback')
    pending.callback(performance.now(), { mediaTime: time })
  }, mediaTime)
  await frame(66.8)
  await page.waitForTimeout(80)
  assert(await button('Resume').isVisible(), 'A stale callback cannot mask early suspension')
  assert(await button('Continue').isDisabled(), 'A stale callback cannot authorize Continue')
  await button('Resume').click()
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(65.8)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.phase === 'playing')
  let originalNode = await video.evaluate(v => {
    v.__task2Loads = 0
    v.addEventListener('loadstart', () => v.__task2Loads++)
    return { src: v.currentSrc, loads: v.__task2Loads }
  })
  assert.deepEqual(await video.evaluate(v => [new URL(v.currentSrc).pathname.split('/').at(-1),
    v.videoWidth, v.videoHeight, v.playbackRate, v.defaultPlaybackRate, v.controls,
    Math.abs(v.duration - 82.415656) <= .02]),
  ['gta6-opening.mp4', 1280, 720, 1, 1, false, true])
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true' ||
    document.querySelector('.recorded-scene')?.dataset.phase === 'error', null, { timeout: 14000 }).catch(async () => {
    const details = await video.evaluate(v => ({ phase:v.closest('.recorded-scene')?.dataset.phase,
      time:v.currentTime, paused:v.paused, frame:window.__task2LastFrame,
      callbacks:window.__task2Frames.length, readyState:v.readyState }))
    throw new Error(`Initial recorded stage stalled: ${JSON.stringify(details)}`)
  }).then(async () => {
    const details = await video.evaluate(v => ({ phase:v.closest('.recorded-scene')?.dataset.phase,
      time:v.currentTime, paused:v.paused, frame:window.__task2LastFrame }))
    if (details.phase === 'error') throw new Error(`Initial recorded stage failed: ${JSON.stringify(details)}`)
  })
  assert(await video.evaluate(v => v.paused && v.currentTime >= 74.56 && v.currentTime <= 74.64))
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0')

  await page.evaluate(() => {
    const video = document.querySelector('video[data-recorded]')
    video.src = new URL('transitions/loading-page.mp4', document.baseURI).href
    document.querySelector('.recorded-controls .primary').dispatchEvent(new MouseEvent('click',
      { bubbles: true, cancelable: true, detail: 1 }))
  })
  await page.waitForTimeout(80)
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0',
    'Replacing the source and immediately activating Continue must not advance')
  await page.getByRole('alert').filter({ hasText:'Recording could not be verified.' }).waitFor()
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0', 'An unapproved source cannot unlock a later stage')
  assert(await button('Continue').isDisabled(), 'An unapproved source leaves Continue disabled')
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await button('Retry this scene').click()
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && v.readyState >= 2 && !v.seeking && v.currentSrc.includes('gta6-opening.mp4') &&
      Math.abs(v.currentTime - 65.8) < .04
  })
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(65.8)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert.equal(await page.locator('main').getAttribute('data-stage'), '0', 'Retry resumes the same explicit stage')
  originalNode = await video.evaluate(v => ({ src:v.currentSrc, loads:v.__task2Loads }))

  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await page.evaluate(() => {
    const button = document.querySelector('.recorded-controls .primary')
    for (let i = 0; i < 2; i++) button.dispatchEvent(new MouseEvent('click',
      { bubbles:true, cancelable:true, detail:1 }))
  })
  await page.locator('main[data-screen="recorded"][data-stage="1"]').waitFor()
  await page.waitForTimeout(80)
  assert.equal(await page.locator('main').getAttribute('data-stage'), '1', 'Rapid recorded Continue advances one stage only')
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && !v.seeking && Math.abs(v.currentTime - 75) < .04
  })
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(75)
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && !v.paused && Math.abs(v.currentTime - 75) < .04
  })
  assert(await video.evaluate((v, previous) => v === document.querySelector('video[data-recorded]') &&
    v.currentSrc === previous.src && v.__task2Loads === previous.loads, originalNode))
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert(await video.evaluate(v => Math.abs(v.currentTime - 78.2) <= .04 && v.paused))
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await button('Continue').click()
  await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(79.2)
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && (!v.seeking && !v.paused && Math.abs(v.currentTime - 79.2) < .04 ||
      document.querySelector('.recorded-scene')?.dataset.phase === 'error')
  }).then(async () => {
    const details = await video.evaluate(v => ({ phase:v.closest('.recorded-scene')?.dataset.phase,
      time:v.currentTime, seeking:v.seeking, paused:v.paused, error:v.error?.message,
      callback:typeof v.requestVideoFrameCallback, frame:window.__task2LastFrame }))
    if (details.phase === 'error') throw new Error(`Stage 2 player failed: ${JSON.stringify(details)}`)
  })
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.ended ||
    document.querySelector('.recorded-scene')?.dataset.settled === 'true' ||
    document.querySelector('.recorded-scene')?.dataset.phase === 'error', null, { timeout: 8000 }).catch(async () => {
    const details = await video.evaluate(v => ({ phase:v.closest('.recorded-scene')?.dataset.phase,
      settled:v.closest('.recorded-scene')?.dataset.settled, time:v.currentTime, ended:v.ended,
      paused:v.paused, seeking:v.seeking, readyState:v.readyState, duration:v.duration,
      media:window.__task2LastFrame, failure:window.__gtaRecordedFailure }))
    throw new Error(`Stage 2 did not reach an explicit endpoint: ${JSON.stringify(details)}`)
  }).then(async () => {
    const details = await video.evaluate(v => ({ phase:v.closest('.recorded-scene')?.dataset.phase,
      settled:v.closest('.recorded-scene')?.dataset.settled, time:v.currentTime, ended:v.ended,
      paused:v.paused, seeking:v.seeking, readyState:v.readyState, duration:v.duration,
      media:window.__task2LastFrame, callbacks:window.__task2Frames.length }))
    if (!details.ended && details.settled !== 'true') throw new Error(`Stage 2 did not reach an explicit endpoint: ${JSON.stringify(details)}`)
  })
  assert.equal(await page.locator('main').getAttribute('data-stage'), '2', 'natural end cannot complete the scene')
  await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
  await button('Resume').waitFor()
  assert(await button('Continue').isDisabled(), 'Continue stays disabled until explicit Resume after suspension')
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await button('Resume').click()
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(82.395)
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.ended ||
    document.querySelector('.recorded-scene')?.dataset.settled === 'true')

  await page.evaluate(() => {
    const gamepad = { buttons: Array.from({ length: 16 }, () => ({ pressed: false })) }
    window.__task2Gamepad = gamepad
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [gamepad] })
  })
  const gp = (buttonIndex, pressed) => page.evaluate(([index, down]) => {
    window.__task2Gamepad.buttons[index].pressed = down
  }, [buttonIndex, pressed])
  await button('Settings').click()
  await screen('settings')
  await page.getByRole('heading',{name:'Control scheme'}).waitFor()
  await gp(4, true)
  await page.getByRole('heading', { name: 'Credits' }).waitFor()
  await gp(4, false)
  await gp(5, true)
  await page.getByRole('heading', { name: 'Control scheme' }).waitFor()
  await gp(5, false)
  await button('Next scheme').click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('v4time-console-v3')).setup.scheme === 1)
  assert(await video.evaluate((v, previous) => v === document.querySelector('video[data-recorded]') &&
    v.currentSrc === previous.src && v.__task2Loads === previous.loads && v.paused && Math.abs(v.currentTime - 82.415656) < .04, originalNode),
  'controller Settings suspends but must not reload or move the recorded element')
  await button('Back').click()
  await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  assert(await button('Settings').evaluate(el => el === document.activeElement), 'Back restores controller Settings focus')
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await button('Resume').click()
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(82.395)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  await button('Settings').click()
  await screen('settings')
  await gp(1, true)
  await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  await page.waitForTimeout(100)
  assert.equal(await page.locator('main').getAttribute('data-stage'), '2', 'Circle/Back works from controller Settings')
  await gp(1, false)
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await button('Resume').click()
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(82.395)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert(await video.evaluate(v => v.paused && Math.abs(v.currentTime - 82.415656) < .04),
    'Resume at the natural endpoint re-decodes and holds the last frame')
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await gp(1, true)
  await page.locator('main[data-screen="recorded"][data-stage="1"]').waitFor()
  await gp(1, false)
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(75)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert.equal(await page.locator('main').getAttribute('data-stage'), '1', 'Recorded Circle/Back dispatches exactly once')
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await button('Continue').click()
  await page.locator('main[data-screen="recorded"][data-stage="2"]').waitFor()
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(79.2)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true' ||
    document.querySelector('video[data-recorded]')?.ended)

  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', bubbles:true }))
    document.querySelector('main[data-screen="recorded"] .recorded-controls .primary')
      .dispatchEvent(new MouseEvent('click', { bubbles:true, cancelable:true, detail:0 }))
  })
  await screen('practice')
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter', repeat:true, bubbles:true }))
    document.activeElement.dispatchEvent(new MouseEvent('click', { bubbles:true, cancelable:true, detail:0 }))
  })
  await page.waitForTimeout(80)
  assert.equal(await page.locator('main').getAttribute('data-screen'), 'practice',
    'Held Enter cannot activate Continue to Home on the new Practice screen')
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { key:'Enter', bubbles:true })))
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
  await touch('Right').evaluate(el => el.dispatchEvent(new PointerEvent('pointerup',
    { pointerId:11, pointerType:'touch', button:0, bubbles:true, cancelable:true })))
  assert(!(await touch('Left').evaluate(el => el.classList.contains('is-pressed'))),
    'A release on a different node clears the original owner')
  assert.equal(await feedback.innerText(), 'Left', 'A release target uses the pointer-down action')
  await touch('Left').evaluate(el => el.dispatchEvent(new PointerEvent('pointerup',
    { pointerId:11, pointerType:'touch', button:0, bubbles:true, cancelable:true })))
  assert.equal(await feedback.innerText(), 'Left', 'Pointer-up uses the stored owning action')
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
  const selectedBeforeUp = Number(await selected())
  await page.evaluate(() => {
    const up = document.querySelector('.touch-pad button[aria-label="Up"]')
    up.dispatchEvent(new PointerEvent('pointerdown', { pointerId:46, pointerType:'touch', button:0, bubbles:true }))
    up.dispatchEvent(new PointerEvent('pointerup', { pointerId:46, pointerType:'touch', button:0, bubbles:true }))
  })
  await touch('Up').focus(); await page.keyboard.press('Enter')
  const selectedAfterUp = Number(await selected())
  assert.equal(selectedAfterUp, selectedBeforeUp > 2 ? selectedBeforeUp - 2 : selectedBeforeUp + 3,
    'A failed pointer capture cannot let click suppression swallow keyboard activation')
  await page.keyboard.press('ArrowUp')
  assert.equal(Number(await selected()), selectedAfterUp > 1 ? selectedAfterUp - 1 : 5,
    'practice arrows use the route-scoped pad path')
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await page.keyboard.press('Escape')
  await screen('recorded')
  assert.equal(await page.locator('main').getAttribute('data-stage'), '2')

  const resumed = page.locator('video[data-recorded]')
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && !v.seeking && Math.abs(v.currentTime - 79.2) < .04
  })
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(79.2)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.phase === 'playing')
  await page.evaluate(() => { window.__gtaPause(); window.__gtaResume() })
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.paused)
  assert(await resumed.evaluate(v => v.currentTime >= 79.16 && v.currentTime < 82.3))
  await button('Resume').waitFor()
  assert(await button('Continue').isDisabled(), 'Android suspension invalidates the held controller frame')
  assert(await resumed.evaluate(v => v.paused), 'Android return cannot autoplay')
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await button('Resume').click()
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(await resumed.evaluate(v => v.currentTime))
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.phase === 'playing')
  await page.waitForFunction(() => document.querySelector('video[data-recorded]')?.ended ||
    document.querySelector('.recorded-scene')?.dataset.settled === 'true')
  assert.equal(await page.locator('main').getAttribute('data-stage'), '2')
  await button('Continue').click()
  await screen('practice')

  const beforeShoulders = await feedback.innerText()
  await gp(4, true)
  await page.waitForTimeout(100)
  assert.equal(await feedback.innerText(), beforeShoulders, 'Practice has no undefined shoulder action')
  await gp(4, false); await gp(5, true)
  await page.waitForTimeout(100)
  assert.equal(await feedback.innerText(), beforeShoulders, 'Practice ignores both shoulder buttons')
  await gp(5, false)
  const beforeDpad = Number(await selected())
  await gp(12,true)
  await page.waitForFunction(() => document.querySelector('.practice-feedback > span')?.textContent === 'Up')
  await page.evaluate(() => new Promise(resolve => {
    const until=performance.now()+180
    function wait(){ if(performance.now()>=until) resolve(); else requestAnimationFrame(wait) }
    requestAnimationFrame(wait)
  }))
  const afterDpad = beforeDpad > 1 ? beforeDpad - 1 : 5
  assert.equal(Number(await selected()), afterDpad, 'held D-pad press is edge-triggered')
  await gp(12,false); await gp(0,true)
  await page.waitForFunction(() => document.querySelector('.practice-feedback > span')?.textContent === 'Confirm')
  await gp(0,false); await gp(3,true)
  await page.waitForFunction(() => document.querySelector('.pad-pause')?.getAttribute('aria-pressed') === 'true')
  const pausedContext = Number(await selected())
  await gp(3,false); await gp(12,true)
  await page.evaluate(() => new Promise(resolve => {
    const until=performance.now()+120
    function wait(){ if(performance.now()>=until) resolve(); else requestAnimationFrame(wait) }
    requestAnimationFrame(wait)
  }))
  assert.equal(Number(await selected()), pausedContext, 'paused practice ignores directional inputs')
  await gp(12,false); await gp(3,true)
  await page.waitForFunction(() => document.querySelector('.pad-pause')?.getAttribute('aria-pressed') === 'false')
  await gp(3,false); await gp(2,true)
  await page.waitForFunction(() => document.querySelector('.practice-feedback > span')?.textContent === 'Scheme')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('v4time-console-v3')).setup.scheme), 0,
    'gamepad X toggles the scheme through the saved Rust path')
  await gp(2,false)
  await page.evaluate(() => { window.__task2AutoFrames = false; window.__task2Frames.length = 0 })
  await gp(1,true)
  await screen('recorded')
  assert.equal(await page.locator('main').getAttribute('data-stage'),'2','gamepad B maps to one Back')
  await gp(1,false)
  await page.waitForFunction(() => {
    const v = document.querySelector('video[data-recorded]')
    return v && !v.seeking && Math.abs(v.currentTime - 79.2) < .04
  })
  await page.waitForFunction(() => window.__task2Frames.length > 0)
  await page.evaluate(() => { window.__task2AutoFrames = true })
  await frame(79.2)
  await page.waitForFunction(() => document.querySelector('.recorded-scene')?.dataset.settled === 'true' ||
    document.querySelector('video[data-recorded]')?.ended)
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
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key:' ', bubbles:true }))
    document.querySelector('.practice-tour footer .primary').dispatchEvent(new MouseEvent('click',
      { bubbles:true, cancelable:true, detail:0 }))
  })
  await screen('games')
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key:' ', repeat:true, bubbles:true }))
    document.activeElement.dispatchEvent(new MouseEvent('click', { bubbles:true, cancelable:true, detail:0 }))
  })
  await page.waitForTimeout(80)
  assert.equal(await page.locator('main').getAttribute('data-screen'), 'games',
    'Held Space cannot activate Play Game after Practice')
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { key:' ', bubbles:true })))
}
