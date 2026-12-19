// Coordinates belong to the supplied artwork, never the viewport.
export const HOME_SIZE = [1280, 751]
// Play starts the supplied loading sequence, not the old master recording.
export const OPENING_CLIPS = ['transitions/loading.mp4', 'transitions/loading-page.mp4']
// The original recording still supplies only the later setup pages.
export const RECORDING = 'gta6-opening.mp4'
export const RECORDING_DURATION = 82.415656
export const RECORDED_STAGES = [
  { label: 'Brightness', start: 65.8, hold: 74.6 },
  { label: 'Finish', start: 75, hold: 78.2 },
  { label: 'Controller', start: 79.2, hold: RECORDING_DURATION },
]
export const CHOICE_CLIPS = {
  navigation: [
    ['navigation-dynamic-to-compass.mp4', 'navigation-compass-to-dynamic.mp4'],
    ['navigation-compass-to-always.mp4', 'navigation-always-to-compass.mp4'],
  ],
  textSize: [
    ['text-small-to-medium.mp4', 'text-medium-to-small.mp4'],
    ['text-medium-to-large.mp4', 'text-large-to-medium.mp4'],
    ['text-large-to-xlarge.mp4', 'text-xlarge-to-large.mp4'],
  ],
}
export const SETUP_OPTIONS = {
  navigation: [
    { label: 'Minimap (Dynamic)', time: 42 },
    { label: 'Minimap & Compass (Dynamic)', time: 46 },
    { label: 'Minimap Always On', time: 54 },
  ],
  textSize: [
    { label: 'Small', time: 56 },
    { label: 'Medium', time: 58 },
    { label: 'Large', time: 59 },
    { label: 'X Large', time: 60 },
  ],
  subtitleSize: [
    { label: 'Off', time: 62 },
    { label: 'Small', time: 63 },
    { label: 'Medium', time: 64.8 },
    { label: 'Large', time: 64 },
  ],
}
export const DEFAULT_SETUP = { navigation: 0, textSize: 0, subtitleSize: 0, brightness: 17 }

export function normalizeSetup(value) {
  const next = { ...DEFAULT_SETUP }
  for (const key of Object.keys(next)) {
    const max = key === 'brightness' ? 30 : SETUP_OPTIONS[key].length - 1
    if (Number.isInteger(value?.[key]) && value[key] >= 0 && value[key] <= max) next[key] = value[key]
  }
  return next
}

export function sceneTime(scene, setup = DEFAULT_SETUP) {
  const key = ['navigation', 'textSize', 'subtitleSize'][scene - 1]
  return key ? SETUP_OPTIONS[key][setup[key]].time : SCENES[scene].time
}

export function sceneFrame(scene, setup = DEFAULT_SETUP) {
  if (scene === 1 || scene === 2) {
    const key = scene === 1 ? 'navigation' : 'textSize'
    const index = setup[key]
    const file = index > 0 ? CHOICE_CLIPS[key][index - 1][0]
      : scene === 1 ? CHOICE_CLIPS.navigation[0][0] : 'text-page.mp4'
    // Small holds the text-page endpoint; only default navigation holds a clip's start.
    return { source: `transitions/${file}`, time: scene === 1 && index === 0 ? 0 : 'end' }
  }
  return { source: RECORDING, time: sceneTime(scene, setup) }
}

export function choiceClip(scene, index, direction) {
  const pairs = CHOICE_CLIPS[scene === 1 ? 'navigation' : scene === 2 ? 'textSize' : '']
  const pair = pairs?.[direction > 0 ? index : index - 1]
  return pair ? `transitions/${pair[direction > 0 ? 0 : 1]}` : null
}
export const SCENES = [
  { id: 'home', time: 0, label: 'Game library' },
  { id: 'navigation', time: 42, label: 'Navigation experience' },
  { id: 'text', time: 56, label: 'UI text size' },
  { id: 'subtitles', time: 62, label: 'Subtitles' },
  { id: 'brightness', time: 70, label: 'Brightness' },
  { id: 'finish', time: 76.5, label: 'Finish setup' },
  { id: 'settings', time: 80, label: 'Control scheme' },
]

const control = (id, label, rect, action = 'pending') => ({ id, label, rect, action })

export const HOME_CONTROLS = [
  control('play', 'Play Game', [114, 576, 224, 52], 'continue'),
  control('more', 'Game options', [347, 576, 50, 52]),
  control('games', 'Games', [50, 28, 110, 50]),
  control('media', 'Media', [180, 28, 100, 50]),
  control('search', 'Search', [916, 30, 48, 48]),
  control('settings', 'System settings', [986, 30, 48, 48]),
  control('user', 'User profile', [1056, 30, 48, 48]),
  control('gta6', 'Grand Theft Auto VI', [110, 94, 124, 125], 'continue'),
  control('friends', 'Friends who play', [114, 666, 265, 68]),
  control('friend-options', 'Friend options', [383, 695, 43, 39]),
  control('fullscreen', 'Fullscreen', [1170, 622, 65, 65]),
]

export function sceneControls(scene, setup = DEFAULT_SETUP) {
  if (scene === 1) return [
    { ...control('left', 'Previous navigation option', [426, 360, 48, 48], 'navigation-left'), disabled: setup.navigation === 0 },
    { ...control('right', 'Next navigation option', [806, 360, 48, 48], 'navigation-right'), disabled: setup.navigation === 2 },
    control('continue', 'Continue', [1130, 648, 150, 72], 'continue'),
  ]
  if (scene === 2 || scene === 3) {
    const boundary = scene === 3 || setup.textSize === 2 ? 1165 : setup.textSize === 3 ? 1148 : 1185
    const start = scene === 2 && setup.textSize === 3 ? 980 : scene === 3 || setup.textSize === 2 ? 1025 : 1070
    return [
      { ...control('left', 'Previous option', [414, 348, 72, 72], 'option-left'), disabled: scene === 2 && setup.textSize === 0 },
      { ...control('right', 'Next option', [794, 348, 72, 72], 'option-right'), disabled: scene === 2 && setup.textSize === 3 },
      control('continue', 'Continue', [start, 648, boundary - start, 72], 'continue'),
      control('back', 'Back', [boundary, 648, 1280 - boundary, 72], 'back'),
    ]
  }
  if (scene === 4) return [
    control('level', 'Brightness level', [42, 104, 300, 48], 'brightness'),
    control('adjust', 'Adjust brightness', [1140, 532, 130, 48], 'adjust'),
    control('restore', 'Restore default', [1050, 580, 220, 43], 'restore'),
    control('continue', 'Continue', [1120, 623, 150, 43], 'continue'),
    control('back', 'Back', [1170, 666, 100, 54], 'back'),
  ]
  if (scene === 5) return [
    control('settings', 'Settings', [900, 660, 126, 60], 'settings'),
    control('continue', 'Continue', [1026, 660, 144, 60], 'continue'),
    control('back', 'Back', [1170, 660, 100, 60], 'back'),
  ]
  return [
    ...[
      ['Control scheme', 58, 164], ['Controller', 224, 116], ['Gameplay', 345, 104],
      ['Display', 453, 82], ['UI', 540, 36], ['Camera', 582, 78],
    ].map(([name, x, width], index) => control(`tab-${index}`, name, [x, 46, width, 48])),
    control('l1', 'Previous settings tab', [15, 46, 40, 48]),
    control('r1', 'Next settings tab', [665, 46, 45, 48]),
    control('scheme-left', 'Previous control scheme', [275, 158, 30, 54]),
    control('scheme-right', 'Next control scheme', [306, 158, 40, 54]),
    ...['On Foot', 'Aiming', 'Melee', 'Land / Water Vehicles', 'Aircraft'].map((label, index) => control(`preview-${index}`, label, [22, 278 + index * 53, 325, 48])),
    control('pause-preview', 'Pause preview', [630, 660, 176, 60]),
    control('restore-all', 'Restore all', [806, 660, 170, 60]),
    control('restore-default', 'Restore default', [976, 660, 194, 60]),
    control('back', 'Back', [1170, 660, 100, 60], 'back'),
  ]
}
