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

**Interfaces:** Keep existing `v4time-local-players-v2` shape with optional per-index arrays `photos` (empty string or local square JPEG data URL), `bios` (plain text ≤160 characters). Validate prior fields before import. `players.photos`, `players.bios` also returned by `readPlayers`; synchronous `profile('identity', {index,photo,bio})` updates the active player only and persists using the existing temporary-mode logic. Keep nickname input and Save name flow, all avatar buttons/favorites, rename/switch behavior and existing accessible labels. `export async function checkProfile(page)` starts on Home with empty local players, ends on Home. No changes to Home controls except showing the chosen portrait where the avatar appears. Lead later integrates other files and tests. Account for a 62px wide fixed Follow overlay at top-right.

- [ ] Write the profile interaction test first, covering auto-cropped synthetic image, local reload, Unicode bio, invalid image, removal and player isolation. Run against 2.1 packaged assets using a temporary test launcher if needed; confirm missing upload control. Record RED. Prior APK `/tmp/opencode/console-2.1-accepted-EjgFfXH9/ps5-emulator-v2.1-local.apk`.
- [ ] Implement the native picker on existing WebChromeClient for single selection by the app, local content only, cancel on destruction, no extra permissions or blanket WebView access. Handle unsupported and failed selections. Add a polished, accessible photo/bio editor in User profile with preview, save, cancel and remove. Enforce size/type, bounded output, ignore late results. Display thumbnail in Home header, local player card, active/list avatars. Plain text only; update PRIVACY for local photo and bio.
- [ ] Run local syntax and focused tests without modifying shared generated files (e.g. bundle to your own temporary folder using cached esbuild and an in-memory Playwright origin). Lead runs real APK tests after integration. Self-review and commit only named paths. Report exact test results and anything unverified.

### Task 2: Supplied scenes and phone controller

**Files:** `crates/console-core/src/live.rs`, `scripts/check-live-core.mjs`, `src/live/{Setup,RecordedSetup,TouchPad}.jsx`, `src/live/{recorded,console,library,settings}.css`, `src/App.jsx`, `src/live/console.js`, `scripts/{check-live-apk,live-controls,live-home,live-focus,live-motion,live-pad}.mjs`, `vite.config.js`, `scripts/check-live-artifact.py`, version files.

**Interfaces:** Skip route 5; Text → Brightness → recorded finish prompt → Controls → touch practice. Previous moves back exactly one page. Navigation and UI text retain the existing video transitions. Use recorded footage at the late setup times, with real adjustment, reset, settings and continue controls. Record input ownership and pause, support return to Home. Avoid any overlap with the top-right Follow target.

- [ ] Verify RED: 2.1 lacks gta6-opening.mp4, wrong Follow geometry, custom subtitle page and no pad. Add core assertions for navigation, settings return and pad state; test failed saves and stale motion IDs.
- [ ] Implement Rust transitions, bind live video, display responsive touch controls with stick, face buttons, shoulders and per-action feedback. Move Follow and other colliding controls. Pin long-video digest and 2.2/code 14 identity in artifact and packaged checks.
- [ ] Exercise the actual Wasm and functional media/touch controls on the build; use native assertions and screenshots. Check host return, compact, XL and motion behavior. Commit only tested paths.

### Task 3: Personalization, activity and Control Center

**Files:** `src/live/{ControlCenter,Playback,Library,Setup}.jsx`, `src/live/{console,activity}.js`, `src/live/center.css`, `src/App.jsx`, `crates/console-core/src/live.rs`, `scripts/{live-center,check-live-core,check-live-apk,live-home}.mjs`, `PRIVACY.md`.

**Interfaces:** Fresh Home defaults to original Play, Personalized toggled under UI. New quick controls and resume use the same preferences and separate per-player progress. Panel closes on Back; explicit video resume. See spec for ownership and checkpoint rules.

- [ ] Prove missing Home mode, panel and activity on 2.1. Add tests for two profiles, post-reload saved place, resumed media vs setup, no decoder restart and focus restoration.
- [ ] Implement local modes, card, panel, quick settings, input shortcuts, bounded recents, favorites, progress and clear. Preserve old data and corrupt records. Test injected failures, replay handoff and Back.
- [ ] Run focused checks and review each feature diff. Commit by path.

### Task 4: Integrated APK verification

**Files:** `scripts/check-live-apk.mjs`, `scripts/check-live-artifact.py`, related fixtures, stage evidence and local checklist.

- [ ] Confirm old artifact and behavioral regressions before final APK. Compare updated control contract to spec including owner additions. Resolve any failures test-first.
- [ ] Run offline Rust tests and Clippy, Wasm, native JVM, offline Gradle build/lint, artifact gate, Chromium packaged controls, upgrade, visual QA and coverage. Record every run with digest. Check task reports and full change review; rerun after corrections.
- [ ] Deliver the local APK, checksum and test notes, retaining a separate device checklist.
