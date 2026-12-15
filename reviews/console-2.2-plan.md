# Console 2.2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an offline Android 2.2 APK from the supplied recording, with photo and bio profiles, phone controls and both Home modes.

**Architecture:** Extend the existing Rust/Wasm state machine with recorded setup, panel, resume and control actions. React presents media and accepts input. Android provides the existing offline host plus an image picker. Use the approved work branch; preserve `public/ps5-emulator.apk` and the 2.1 release file.

**Tech Stack:** Rust, wasm-bindgen 0.2.130, React/Vite, Android Java, cached Playwright and Gradle.

**Spec:** `reviews/console-2.2-design.md` (latest additions supersede prior setup).

## Global Constraints

Android only. No network, installs, listeners, publishing, edits under public/ or docs/, new dependencies, permissions, external uploads, credentials or nested agents. Use only supplied local media. Preserve app identity, signed 2.1 baseline, 7.549s startup, original audio, 11 setup motions and exact Follow URL https://www.instagram.com/anandhan.apk?cnvx=Nm1vM3Zwc3JwMm0z . Use Gradle offline and Cargo offline locked. Work by named paths, no broad stage. Physical acceptance separate. Stage `/tmp/opencode/console-2.2-QA8mH2aZ/`. No prank ending or claim of real gameplay.

## Review Focus

- Cancelling a picker or switching during decode cannot apply a photo to another player.
- Wrong clip, stale seek and rapid Continue must not advance the next screen.
- Two thumb inputs and pointer cancellation must not stick or trigger Back twice.
- A panel edit must not restart a decoder or commit the underlying setup draft.
- Fresh/Personalized and progress isolation must persist without losing older data or overwriting unreadable records.

---

### Task 1: Local profile photo and bio

**Files:** Modify only `android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java`, `src/live/Library.jsx`, `src/live/console.js`, `PRIVACY.md`; create `src/live/ProfilePhoto.jsx`, `src/live/profile.css`, `scripts/live-profile.mjs` and optionally a scoped native helper/test. Do not touch other files or run Vite/Gradle (lead handles packaging). Use `scripts/live-profile.mjs` as a test module for integration by lead.

**Interfaces:** Keep existing `v4time-local-players-v2` shape with optional per-index arrays `photos` (empty string or base64 JPEG data URL, square-cropped, 192x192, max 32 KiB) and `bios` (plain text ≤160 characters). Validate prior fields before import. `players.photos`, `players.bios` also returned by `readPlayers`; synchronous `profile('identity', {index,photo,bio})` updates the active player only and persists using the existing temporary-mode logic. Keep nickname input and Save name flow, all avatar buttons/favorites, rename/switch behavior and existing accessible labels. `export async function checkProfile(page)` starts on Home with empty local players, ends on Home. No changes to Home controls except showing the chosen portrait where the avatar appears. Lead later integrates other files and tests. Account for a 62px wide fixed Follow overlay at top-right.

- [ ] Write the profile interaction test first, covering auto-cropped synthetic image, local reload, Unicode bio, invalid image, removal and player isolation. Run against 2.1 packaged assets using a temporary test launcher if needed; confirm missing upload control. Record RED. Prior APK `/tmp/opencode/console-2.1-accepted-EjgFfXH9/ps5-emulator-v2.1-local.apk`.
- [ ] Implement the native picker on existing WebChromeClient for single selection by the app, local content only, cancel on destruction, no extra permissions or blanket WebView access. Handle unsupported and failed selections. Add a polished, accessible photo/bio editor in User profile with preview, save, cancel and remove. Enforce size/type, bounded output, ignore late results. Display thumbnail in Home header, local player card, active/list avatars. Plain text only; update PRIVACY for local photo and bio.
- [ ] Run local syntax and focused tests without modifying shared generated files (e.g. bundle to your own temporary folder using cached esbuild and an in-memory Playwright origin). Lead runs real APK tests after integration. Self-review and commit only named paths. Report exact test results and anything unverified.

### Task 2: Supplied scenes and phone controller

**Files:** `crates/console-core/src/live.rs`, `scripts/check-live-core.mjs`, `src/live/{Setup,RecordedSetup,TouchPad}.jsx`, `src/live/{recorded,console,library,settings}.css`, `src/App.jsx`, `src/live/console.js`, `scripts/{check-live-apk,live-controls,live-home,live-focus,live-motion,live-pad}.mjs`, `vite.config.js`, `scripts/check-live-artifact.py`, `android/app/build.gradle`, `android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java`, `package.json`.

**Interfaces:** Skip custom Subtitles route 5 and custom Finish view. Remove subtitle-size controls from Settings → UI as well; preserve reading and storing the old v2.1 `subtitleSize` field for backward compatibility, but expose no UI or new update action. Leave Text as the last preferences step before the recording. Existing Display brightness remains available; the custom setup brightness page is replaced with the recorded video scene and overlay.

Append Rust routes `recorded` and `practice` after existing route 19; append action `recordedNext` and one `virtualInput` action after existing action 38. Text Continue enters `recorded` at 65.8s. The recorded-stage enum is Brightness=0, Finish=1, Controller=2. Brightness uses `get(4)` and action9 for the Rust draft, plus the existing save acknowledgement, retry and session-only actions. Overlay a real slider and Restore default on the lower left below Follow's safe bounds. `recordedNext` at stage 0 commits normally and seeks to 75s, at stage 1 seeks to 79.2s, and at stage 2 enters `practice`. Back decrements the stage without committing its draft; Back at stage0 returns to Text and restores focus. Video time alone never completes a step. Existing Navigation and UI-text motion clips stay unchanged.

`get(64)` is selected controller context (0..4), `get(65)` is latest accepted practice action (0..7). `virtualInput(value)` accepts 0 Up, 1 Right, 2 Down, 3 Left, 4 Confirm, 5 Back, 6 Change scheme, 7 Pause/Resume. Invalid values are rejected; the practice preview remains Rust-authoritative. Touch targets dispatch this action. Stick/hat gestures map to these four directional actions without retaining pointer state; pointer cancel releases the gesture.

Controller stage retains centered source footage and exposes accessible Settings and Continue (labels match the recorded menu; do not imply external game execution). Continue enters `practice` with thumb-area d-pad/stick and face controls. Mapping: d-pad/stick moves context, ×/A confirms, ○/B backs, □/X changes the existing Standard/Alternate scheme, △/Y pauses/resumes practice; Settings opens existing local controller settings. Practice shows the accepted action name and responsive mapping diagram. Continue completes the tour and returns Home; Back returns to recorded Controller. Show selected, pressed and focused states. Support multiple pointer IDs. Follow is logo-first at the top-right safe inset; it never obstructs the controller targets. Playback pauses with Android lifecycle; returning requires explicit Resume. The video ends at 82.416s; no extra video or real gameplay is claimed.

- [ ] Verify RED against accepted 2.1 bytes: long video absent, Follow midpoint, Subtitles/brightness/Finish pages present, no practice touch screen. Write Rust cases for recorded-stage flow, screen time IDs, navigation/Back, invalid input and virtual-pad actions; watch them fail against 2.1. Assert subtitle-size UI is absent while the v2.1 stored `subtitleSize` loads unchanged.
- [ ] Implement Rust transitions, bind live video, display responsive touch controls with stick, face buttons, shoulders and per-action feedback. Move Follow and other colliding controls. Pin long-video digest and 2.2/code 14 identity in artifact and packaged checks.
- [ ] Exercise the actual Wasm and functional media/touch controls on the build; use native assertions and screenshots. Check host return, compact, XL and motion behavior. Commit only tested paths.

### Task 3: Personalization, activity and Control Center

**Files:** `src/live/{ControlCenter,Playback,Library,Setup}.jsx`, `src/live/{console,activity}.js`, `src/live/center.css`, `src/App.jsx`, `crates/console-core/src/live.rs`, `scripts/{live-center,check-live-core,check-live-apk,live-home}.mjs`, `PRIVACY.md`.

**Interfaces:** Fresh Home defaults to original Play, Personalized toggled under UI. New quick controls and resume use the same preferences and separate per-player progress. Panel closes on Back; explicit video resume. See spec for ownership and checkpoint rules.

- [ ] Prove missing Home mode, panel and activity on 2.1. Add tests for two profiles, post-reload saved place, resumed media vs setup, no decoder restart and focus restoration.
- [ ] Implement local modes, card, panel, quick settings, input shortcuts, bounded recents, favorites, progress and clear. Preserve old data and corrupt records. Test injected failures, replay handoff and Back.
- [ ] Run focused checks and review each feature diff. Commit by path.

### Task 4: Integrated APK verification

**Files:** `scripts/check-live-apk.mjs`, `scripts/check-live-artifact.py`, tests added by Tasks 1–3, `android/app/build.gradle`, `android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java`, `package.json`, APK stage evidence and local phone checklist.

- [ ] Confirm old artifact and behavioral regressions before final APK. Compare updated control contract to spec including owner additions. Resolve any failures test-first.
- [ ] Run offline Rust tests and Clippy, Wasm, native JVM, offline Gradle build/lint, artifact gate updated for exactly 15 pinned packaged videos (original 14 plus `gta6-opening.mp4` at the specified hash), Chromium packaged controls, upgrade, visual QA and coverage. Set Android version 2.2/code 14, retain the pinned signing cert, zero permissions. Record every run with digest. Check task reports and full change review; rerun after corrections.
- [ ] Deliver the local APK, checksum and test notes, retaining a separate device checklist.
