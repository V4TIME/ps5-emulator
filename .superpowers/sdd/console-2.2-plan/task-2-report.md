# Console 2.2 Task 2 — Verification report

**Scope:** Supplied recording stages and practice controller, on
`work/cropped-transitions-20261213` from base
`60c909b1f390a1405d1de2d3e9b580a6fc489380`.

## Original 2.1 RED evidence

The accepted 2.1 APK was available at
`/tmp/opencode/console-2.1-accepted-EjgFfXH9/ps5-emulator-v2.1-local.apk`:

- APK SHA-256: `32e6b6c325ed97c8ffb52834f0e7c7e887e5c66de7435377b40ec18aa45760e0`
- Its `assets/www/console.wasm` SHA-256 (also the baseline bindgen module):
  `0442dfdd35c0b4beb46aec1d07a52882667113cdc190e1422ba8f5f1a7912e78`
- The captured baseline notes are in
  `/tmp/opencode/console-2.2-QA8mH2aZ/task-2-red.txt`.

The accepted Wasm was directly initialized with a valid preference record and
driven through Options → Setup → Navigation → Text. After Text's save
acknowledgement, the observed fields `[route, stage, draft, subtitleSize,
brightness]` were `[5, -1, 3, 3, 23]`: the accepted module entered reserved
route 5 instead of a recorded Brightness stage. The baseline notes also record
that the recording was absent, Follow used midpoint placement, old Subtitles,
Brightness and Finish routes were present, and there was no Practice touch pad.

The supplied recording was independently verified before and after the final
build: `public/gta6-opening.mp4`, 11,022,371 bytes, SHA-256
`b4d3e88d8e1e358a8ac19fdca6aaa018a5a21139bf10044b5401586d615e7848`.

## Implementation paths

- `crates/console-core/src/live.rs`
- `src/live/console.js`, `src/live/Setup.jsx`, `src/live/RecordedSetup.jsx`,
  `src/live/TouchPad.jsx`, `src/live/console.css`, `src/live/recorded.css`,
  `src/App.jsx`, `src/system/recording.js`
- `scripts/check-live-core.mjs`, `scripts/check-live-apk.mjs`,
  `scripts/check-live-artifact.py`, `scripts/live-controls.mjs`,
  `scripts/live-pad.mjs`
- `vite.config.js`, `package.json`, `android/app/build.gradle`,
  `android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java`

The implementation appends routes 20/21 and actions 39/40 while retaining the
reserved IDs, old preference layout and dormant `subtitleSize` data. Rust
exposes stage and independent Practice state; setup history and failed-save
Back use explicit transitions. The recorded player validates its packaged
source, dimensions, duration, seek and decoded frame, plays at 1×, holds each
scene for explicit Continue, and requires explicit Resume after suspension.
The practice UI uses per-pointer cleanup, route-scoped keyboard/gamepad input,
safe-inset thumb controls, and modal-aware edge tracking. Follow is in the
top-right safe corner.

## Final checks

All commands below were run locally/offline. `check-live-apk` was pointed at a
stored ZIP of the generated `dist-app` web bundle for Playwright asset-routing
coverage; that ZIP is **not an APK**.

| Check | Result |
|---|---|
| `cargo test --offline --locked --manifest-path crates/console-core/Cargo.toml` | Pass: 1 unit, 21 integration, 1 doctest |
| `cargo clippy --offline --locked --manifest-path crates/console-core/Cargo.toml -- -D warnings` | Pass |
| `cargo clippy --offline --locked --manifest-path crates/console-core/Cargo.toml --target wasm32-unknown-unknown -- -D warnings` | Pass |
| `npm --offline run build:app` | Pass; regenerated Wasm and production app bundle |
| `npm --offline run check:core` | Pass; Wasm state-machine, stage/history, save/retry/session, invalid-action, preference and storage checks |
| `node scripts/check-live-apk.mjs --task2-only /tmp/opencode/console-2.2-task2-bundle.zip` | Pass; real-speed decoded scene holds, source rejection/retry, explicit stage flow, Settings focus return, suspension, touch, layout, keyboard and gamepad checks |
| `node scripts/check-live-apk.mjs /tmp/opencode/console-2.2-task2-bundle.zip` | Pass: all 15 packaged browser checks, including the existing app regression suite |
| Stored-media package check | Pass: 15 unique MP4 paths, all `ZIP_STORED` and byte-identical to their `public/` sources |
| `git diff --check` | Pass before commit |

Final build identities:

- Wasm: `crates/console-core/target/bindgen/console_core_bg.wasm`, SHA-256
  `aa00c542f4069dbaddb45ccf7d6aa7013bb6012da5d58846b6d2228d24801084`
- Test-only `dist-app` package:
  `/tmp/opencode/console-2.2-task2-bundle.zip`, SHA-256
  `8c04d7fd80f2f0062343e9a86ebd4fcc733493a8308ebef8315b577121cb5d1c`
- Bundled recording: 11,022,371 bytes, SHA-256
  `b4d3e88d8e1e358a8ac19fdca6aaa018a5a21139bf10044b5401586d615e7848`
- Android source identity: `versionName '2.2'`, `versionCode 14`, WebView UA
  token `GTA6EmulatorApp/2.2`.

## Not verified

No APK was built and no Gradle command was run, as instructed. Consequently,
`scripts/check-live-artifact.py` could not inspect a compiled APK's signature,
manifest, permissions, compression or exact asset set. The Playwright package
route simulates asset byte ranges; it does not establish Android WebView's
actual range-handler behavior. No physical-device checks were performed for
Android Back, app suspension/resume scheduling, safe cutouts, audio output,
touch hardware or a physical controller. Those device/APK acceptance checks
remain open.
