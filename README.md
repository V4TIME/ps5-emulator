# GTA 6 — Emulator (Prank)

A fan-made, recording-backed PS5-style interface. The supplied 82.416-second,
1280×720 recording and supplied home-screen photo are the interface artwork;
transparent buttons sit over their original controls. No replacement footage
or stock backgrounds are shown.

**Unofficial fan project. Not affiliated with Rockstar Games or Sony. It does
not actually run or emulate GTA VI.**

## Current experience

- Starts on the supplied home-screen photo, with only the GTA tile visible.
- Play Game advances playback; setup screens pause until Continue is pressed.
- Back returns to the previous checkpoint. During loading/playback it cancels
  the operation and restores the current checkpoint; at home Android Back exits.
- Navigation arrows select the three recorded navigation choices.
- Settings on Finish Setup opens the recorded control-scheme screen.
- Unimplemented controls display **Update in progress**.
- No skip-opening button, separate player toolbar, YouTube video or simulated
  boot sequence is part of the active flow. Older screen components remain in
  the source but are not mounted by `src/App.jsx`.

The seven checkpoints are at **0, 42, 58, 62, 70, 78 and 82.3 seconds**:
home, navigation, UI text size, subtitles, brightness, finish setup and settings.
Hit areas are defined in source-artwork coordinates in `src/system/recording.js`.
The video remains uncropped at 16:9; the home photo retains its original
1280×751 proportions. Both use letterboxing where needed.

## Android APK

The APK bundles the React build and recording under `assets/www`. Android
WebView intercepts an internal `https://appassets.androidplatform.net` origin
and reads those files directly from the APK. **It does not start a localhost
web server or depend on the deployed website.**

- Version: **1.6** (`versionCode 7`); same application ID and debug signer as v1.5
- Android: **7.0+** (`minSdk 24`), landscape orientation
- Audited debug APK: [`public/ps5-emulator.apk`](public/ps5-emulator.apk)
- Build output: `android/app/build/outputs/apk/debug/app-debug.apk`
- Signature: Android debug key; release signing is required for production distribution.

```bash
# Requires already-installed dependencies, JDK, Gradle and Android SDK/cache.
npm run apk
```

Home and its Play button do not wait for Android to decode a video frame.
On Play, Android loads the bundled recording into a local Blob (about 11 MB)
to avoid WebView's separate media-loader path. Loading failures show recovery
controls rather than remaining on Loading indefinitely.
Loading and seeking time out after 20 seconds; recovery discards failed media
before retrying. Backgrounding cancels loading or rewinds to the current
checkpoint, without automatically resuming. The native package requests no
Internet permission and blocks navigation outside its bundled HTTPS origin.
Android 13+ predictive Back and older Android Back dispatch through the same
React-aware handler.

v1.6 fixes missed media-frame/seek-completion callbacks, recovers from silent
decoder stalls, prevents stale frame callbacks from overriding Back, and
preserves keyboard focus as recorded controls advance. Native hardening includes
explicit cleartext rejection, file-URL and popup restrictions, debug-only WebView
inspection, and renderer-loss cleanup. The supplied artwork and menus are not
changed, and this remains a prank interface, not a real emulator.

Launcher and browser icons are derived from your supplied logo in
`public/gta6-logo.jpg`, not a substitute VI-only mark. Regenerate them with
`python3 scripts/make-icons.py` (requires Pillow on the build host).

The APK build script uses the installed Android SDK, Gradle and JDK. Set `JAVA_HOME`
and `GRADLE_BIN` if their paths differ from the script's defaults. The video is
stored uncompressed and served with byte ranges for checkpoint seeking.
The APK build invokes installed Vite directly, runs Gradle with `--offline`,
and disables SDK downloads. Missing dependencies must be supplied locally; this
build must not search online or download tools/assets. The committed Gradle
wrapper is optional and is not used by this offline build path.

## Validation

```bash
node scripts/check-recording.mjs
npm run apk
npm run check:native
npm run check:artifact
npm run check:apk
```

The coordinate check validates 49 named, in-bounds, nonoverlapping hit areas.
The packaged-app suite verifies mouse/touch checkpoint flows, source-frame
identity, scaled coordinates, input, lifecycle, missing-frame/seek events,
silent decoder stalls, focus recovery, and deliberately injected media failures.
It reads the APK ZIP and serves responses in memory, not over a
listening server. Playwright is a build-host tool, not an app dependency; its
default location is `/home/kali/website-audit/package.json`. Override that with
`PLAYWRIGHT_MODULE=/absolute/path/to/package.json` where needed. Python artifact
and image checks require Pillow; native range checks use `JAVA_HOME` or the
documented local JDK default.

Packaged-browser evidence defaults to `/tmp/opencode/gta6-final-audit/`; use
`AUDIT_OUT` to choose another location and `APK_PATH` to test a saved candidate.
`AUDIT_GROUP` accepts `flow`, `regression`, `edge`, `realtime`, or `audit` (or
`all` by default); `AUDIT_FILTER` narrows the selected checks. The artifact report defaults
to `/tmp/opencode/gta6-final-artifact.json` and always inspects the current local
APK. Physical Android behavior is a separate
acceptance gate: Chromium simulations do not execute Android's WebView loader,
Activity callbacks, TalkBack, or hardware media decoder.

See [`reviews/TODO.audit.md`](reviews/TODO.audit.md) for the detailed checklist
and [`reviews/AUDIT.md`](reviews/AUDIT.md) for findings, evidence and limitations.
The exact v1.6 APK identity and final test totals are in
[`reviews/verification-v1.6.json`](reviews/verification-v1.6.json).

## Website builds

`npm run build` creates static output in `dist/`; `npm run build:app` creates
the relative-path Android bundle in `dist-app/`. Neither starts a server.

GitHub Pages is configured to serve the committed `docs/` folder. Updating
source files or `public/ps5-emulator.apk` alone does **not** update that deployed
copy. Regenerating `docs/` with `npm run deploy:pages` is a separate deployment
step and should only be done when requested.

Development and preview servers are intentionally stopped. Do not start
`npm run dev` or `npm run preview` without permission.
