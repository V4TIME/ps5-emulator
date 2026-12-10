// Coordinates belong to the supplied artwork, never the viewport.
export const HOME_SIZE = [1280, 751]
export const SCENES = [
  { id: 'home', time: 0, label: 'Game library' },
  { id: 'navigation', time: 42, label: 'Navigation experience' },
  { id: 'text', time: 58, label: 'UI text size' },
  { id: 'subtitles', time: 62, label: 'Subtitles' },
  { id: 'brightness', time: 70, label: 'Brightness' },
  { id: 'finish', time: 78, label: 'Finish setup' },
  { id: 'settings', time: 82.3, label: 'Control scheme' },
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

export function sceneControls(scene) {
  if (scene === 1) return [
    control('left', 'Previous navigation option', [426, 360, 48, 48], 'navigation-left'),
    control('right', 'Next navigation option', [806, 360, 48, 48], 'navigation-right'),
    control('continue', 'Continue', [1150, 666, 120, 54], 'continue'),
  ]
  if (scene === 2 || scene === 3) return [
    control('left', 'Previous option', [426, 360, 48, 48]),
    control('right', 'Next option', [806, 360, 48, 48]),
    control('continue', 'Continue', [1030, 666, 150, 54], 'continue'),
    control('back', 'Back', [1180, 666, 90, 54], 'back'),
  ]
  if (scene === 4) return [
    control('level', 'Brightness level', [32, 72, 320, 76]),
    control('adjust', 'Adjust brightness', [1140, 532, 130, 48]),
    control('restore', 'Restore default', [1050, 580, 220, 43]),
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
