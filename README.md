# GTA 6 — Emulator (Prank)

A fan-made, recording-backed PS5-style interface. The supplied 82.416-second,
1280×720 recording is the interface artwork; transparent buttons sit over its
original controls. No replacement footage or stock backgrounds are shown.

**Unofficial fan project. Not affiliated with Rockstar Games or Sony. It does
not actually run or emulate GTA VI.**

## Current experience

- Starts on the supplied recording's game-library frame.
- Play Game advances playback; setup screens pause until Continue is pressed.
- Back returns to the previous checkpoint.
- Navigation arrows select the three recorded navigation choices.
- Settings on Finish Setup opens the recorded control-scheme screen.
- Unimplemented controls display **Update in progress**.
- No skip-opening button, separate player toolbar, YouTube video or simulated
  boot sequence is part of the active flow. Older screen components remain in
  the source but are not mounted by `src/App.jsx`.

The seven checkpoints are at **0, 42, 58, 62, 70, 78 and 82.3 seconds**:
home, navigation, UI text size, subtitles, brightness, finish setup and settings.
Hit areas are defined in source-video coordinates in `src/system/recording.js`.
The video remains uncropped at 16:9, with letterboxing where needed.

## Android APK

The APK bundles the React build and recording under `assets/www`. Android
WebView intercepts an internal `https://appassets.androidplatform.net` origin
and reads those files directly from the APK. **It does not start a localhost
web server or depend on the deployed website.**

- Version: **1.2** (`versionCode 3`)
- Android: **7.0+** (`minSdk 24`), landscape orientation
- Committed APK: [`public/ps5-emulator.apk`](public/ps5-emulator.apk)
- Build output: `android/app/build/outputs/apk/debug/app-debug.apk`
- Signature: Android debug key; release signing is required for production distribution.

```bash
npm install
npm run apk
```

The APK build script uses the local Android SDK, Gradle and JDK. Set `JAVA_HOME`
and `GRADLE_BIN` if their paths differ from the script's defaults. The video is
stored uncompressed and served with byte ranges for checkpoint seeking.

## Validation

```bash
node scripts/check-recording.mjs
npm run build
```

The coordinate check validates 58 named, in-bounds, nonoverlapping hit areas.
Browser checks previously verified the full checkpoint flow and pixel identity
between paused screens and decoded recording frames at 1280×720. Physical
Android device testing remains outstanding.

## Website builds

`npm run build` creates static output in `dist/`; `npm run build:app` creates
the relative-path Android bundle in `dist-app/`. Neither starts a server.

GitHub Pages is configured to serve the committed `docs/` folder. Updating
source files or `public/ps5-emulator.apk` alone does **not** update that deployed
copy. Regenerating `docs/` with `npm run deploy:pages` is a separate deployment
step and should only be done when requested.

Development and preview servers are intentionally stopped. Do not start
`npm run dev` or `npm run preview` without permission.
