import assert from 'node:assert/strict'
import { HOME_CONTROLS, HOME_SIZE, SCENES, OPENING_CLIPS, RECORDING, CHOICE_CLIPS, SETUP_OPTIONS, DEFAULT_SETUP, normalizeSetup, sceneTime, sceneFrame, choiceClip, sceneControls } from '../src/system/recording.js'

assert.deepEqual(OPENING_CLIPS, ['transitions/loading.mp4', 'transitions/loading-page.mp4'])
assert.deepEqual(Object.values(SETUP_OPTIONS).map(options => options.map(option => option.time)), [[42,46,54], [56,58,59,60], [62,63,64.8,64]])
assert.deepEqual(normalizeSetup({ textSize: 3, navigation: -1, subtitleSize: '2', brightness: 31 }), { ...DEFAULT_SETUP, textSize: 3 })
assert.equal(sceneTime(2, { ...DEFAULT_SETUP, textSize: 3 }), 60)
assert.deepEqual(sceneFrame(1), { source: 'transitions/navigation-dynamic-to-compass.mp4', time: 0 })
assert.deepEqual(sceneFrame(2), { source: 'transitions/text-page.mp4', time: 'end' }, 'Small text re-entry holds its settled frame, not the intro start')
for (const [scene, key] of [[1, 'navigation'], [2, 'textSize']]) {
  const count = SETUP_OPTIONS[key].length
  assert.equal(CHOICE_CLIPS[key].length, count - 1)
  assert.equal(choiceClip(scene, 0, -1), null, 'No unprovided wraparound clip')
  assert.equal(choiceClip(scene, count - 1, 1), null, 'No unprovided wraparound clip')
  for (let index = 0; index < count; index++) {
    const setup = { ...DEFAULT_SETUP, [key]: index }
    const controls = sceneControls(scene, setup)
    assert.equal(controls.find(c => c.id === 'left').disabled, index === 0)
    assert.equal(controls.find(c => c.id === 'right').disabled, index === count - 1)
    if (index > 0) assert.deepEqual(sceneFrame(scene, setup), { source: `transitions/${CHOICE_CLIPS[key][index - 1][0]}`, time: 'end' })
    if (index < count - 1) {
      assert.equal(choiceClip(scene, index, 1), `transitions/${CHOICE_CLIPS[key][index][0]}`)
      assert.equal(choiceClip(scene, index + 1, -1), `transitions/${CHOICE_CLIPS[key][index][1]}`)
    }
  }
}
for (let scene = 3; scene < SCENES.length; scene++) assert.deepEqual(sceneFrame(scene), { source: RECORDING, time: sceneTime(scene) })

assert.equal(SCENES[0].time, 0)
assert(SCENES.at(-1).time < 82.415656)
for (let index = 0; index < SCENES.length; index++) {
  if (index) assert(SCENES[index].time > SCENES[index - 1].time)
  const controls = index === 0 ? HOME_CONTROLS : sceneControls(index)
  const [frameWidth, frameHeight] = index === 0 ? HOME_SIZE : [1280, 720]
  assert.equal(new Set(controls.map(({ id }) => id)).size, controls.length)
  for (const { label, action, rect: [x, y, width, height] } of controls) {
    assert(label)
    assert(['pending', 'continue', 'back', 'settings', 'navigation-left', 'navigation-right', 'option-left', 'option-right', 'brightness', 'adjust', 'restore'].includes(action))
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

for (const [textSize, boundary] of [[0,1185], [1,1185], [2,1165], [3,1148]]) {
  const controls = sceneControls(2, { ...DEFAULT_SETUP, textSize })
  const next = controls.find(c => c.id === 'continue').rect
  const back = controls.find(c => c.id === 'back').rect
  assert.equal(next[0] + next[2], boundary)
  assert.equal(back[0], boundary)
}
console.log('PASS captioned adjacent clips, bounded arrows, retained later pages, schema validation and four footer variants')
