# GTA 6 — Emulator (Prank)

A mobile-first, installable, fan-made prank web app. It simulates a PS5 emulator loading GTA VI, then Rickrolls the viewer and links to Instagram.

**Unofficial fan project. Not affiliated with Rockstar Games. It does not actually run or emulate GTA VI.**

## Flow

1. Simulated security notice (CANCEL / CONTINUE)
2. Emulator library with a single GTA VI image mounted
3. 25-second simulated boot: emulator core, firmware, image mount, GPU, shader compilation
4. "In-app playback" of the official Rick Astley video (unmuted when the browser allows it, with a tap-to-start fallback)
5. Final screen with Replay, Home and an Instagram follow link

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
- Dev-only URL shortcuts: `?screen=launcher`, `?screen=connecting`, `?screen=video`, `?screen=final` (stripped from production builds).
