# GTA 6 — Emulator (Prank)

A mobile-first, installable, fan-made prank web app. It simulates a PS5 emulator loading GTA VI, then Rickrolls the viewer and links to Instagram.

**Unofficial fan project. Not affiliated with Rockstar Games. It does not actually run or emulate GTA VI.**

## Flow

1. Simulated security notice (CANCEL / CONTINUE)
2. Emulator library with a single GTA VI image mounted
3. PS5-style game hub: PLAY, CONTROLS, settings, trophies, storage and scene status
4. Interactive 82-second opening captured from the supplied PS5 video. It starts on the first frame and pauses at seven real scene checkpoints (library, title, opening, navigation, interface, accessibility and final setup); each segment advances only after PLAY
5. 25-second simulated boot: emulator core, firmware, image mount, GPU, shader compilation
6. "In-app playback" of the official Rick Astley video (unmuted when the browser allows it, with a tap-to-start fallback)
7. Final screen with Replay, Home and an Instagram follow link

## PS5 system layer

The interface includes a console-style Control Center that opens from the PS
button or the `Escape` key. It has Users, Settings, Controls, Audio, Video,
Storage and Power panels:

- Display and audio options (resolution, HDR, 120 Hz, performance mode,
  brightness, volume, mute, 3D audio, subtitles).
- A control remapping screen for Control Center, play, skip, back and replay.
- A scene check that verifies assets, shaders, controller and scene layers.
- Settings and key bindings persist in `localStorage` under
  `gta6-emulator-system-v1`.
- The operator persona `V4TIME` appears in the library, Control Center, game
  hub and final screen.

The opening uses the local `public/gta6-opening.mp4` asset, so checkpoint
playback does not depend on YouTube or Telegram. Its player bar supports
PLAY/pause, restart-current-part, skip-opening, volume and controls. The
remappable play key also advances the opening; Android Back returns to the
game hub.

The Rickroll screen has a separate PS5-style player bar for pause/resume,
restart, volume, controls and a skip-to-result action after 25 seconds.

## Android APK

The native Android app is a fullscreen WebView wrapper around the live site, so it always shows exactly the deployed website (no reinstall needed after a web update). Inside the installed app, the APK download and PWA install prompts are hidden automatically. Friends only need to download and install the APK:

- Direct download: `https://v4time.github.io/ps5-emulator/ps5-emulator.apk`
- Or tap **GET APP** / **DOWNLOAD THE ANDROID APP** inside the site.
- Android will ask to allow installs from the browser the first time (normal for sideloaded apps).

The APK is built from `android/` with the local Android SDK:

```bash
cd android
JAVA_HOME=/opt/tools/jdk-17.0.21+9 ANDROID_HOME=/opt/tools/sdk \
  /opt/tools/gradle-8.10.2/bin/gradle assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk ../public/ps5-emulator.apk
```

## Install as a PWA

Open the site in Chrome or Safari and use **Install app** / **Add to Home Screen** (or the INSTALL APP link in the footer). The PWA runs fullscreen like a native app. This is the fallback for iOS, which does not allow APK installs.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173/ps5-emulator/
```

## Build

```bash
npm run build    # static output in dist/
npm run preview  # http://localhost:4173/ps5-emulator/
```

## Deploy

GitHub Pages serves the committed `docs/` folder. After changing the app:

```bash
npm run deploy:pages   # build + copy dist/ to docs/
git add docs && git commit -m "Update Pages build" && git push
```

You can also deploy `dist/` to any static host (Netlify, Vercel, Cloudflare Pages).

## Notes

- Live site: `https://v4time.github.io/ps5-emulator/` (GitHub Pages, `main` → `/docs`).
- YouTube may block unmuted autoplay; the app then shows a TAP TO START overlay and enables audio on tap.
- Everything shown is simulated. No game files, BIOS, accounts, payments or device permissions are used.
- Dev-only URL shortcuts: `?screen=notice`, `?screen=declined`, `?screen=launcher`, `?screen=gamehub`, `?screen=opening`, `?screen=connecting`, `?screen=video`, `?screen=final` (stripped from production builds).
