import assert from 'node:assert/strict'
import { HOME_CONTROLS, HOME_SIZE, SCENES, sceneControls } from '../src/system/recording.js'

assert.equal(SCENES[0].time, 0)
assert(SCENES.at(-1).time < 82.415656)
for (let index = 0; index < SCENES.length; index++) {
  if (index) assert(SCENES[index].time > SCENES[index - 1].time)
  const controls = index === 0 ? HOME_CONTROLS : sceneControls(index)
  const [frameWidth, frameHeight] = index === 0 ? HOME_SIZE : [1280, 720]
  assert.equal(new Set(controls.map(({ id }) => id)).size, controls.length)
  for (const { label, action, rect: [x, y, width, height] } of controls) {
    assert(label)
    assert(['pending', 'continue', 'back', 'settings', 'navigation-left', 'navigation-right'].includes(action))
    assert(x >= 0 && y >= 0 && width > 0 && height > 0)
    assert(x + width <= frameWidth && y + height <= frameHeight, `${label} exceeds source frame`)
  }
  for (let a = 0; a < controls.length; a++) {
    for (let b = a + 1; b < controls.length; b++) {
      const [x, y, w, h] = controls[a].rect
      const [xx, yy, ww, hh] = controls[b].rect
      assert(!(x < xx + ww && x + w > xx && y < yy + hh && y + h > yy), `${controls[a].id} overlaps ${controls[b].id}`)
    }
  }
  console.log(`PASS ${SCENES[index].id}: ${controls.length} named, in-bounds, nonoverlapping controls`)
}
