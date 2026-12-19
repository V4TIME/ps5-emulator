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

**Files:** `crates/console-core/src/live.rs`, `scripts/check-live-core.mjs`, `src/live/{Setup,RecordedSetup,TouchPad}.jsx`, `src/live/{recorded,console,library,settings}.css`, `src/App.jsx`, `src/live/console.js`, `src/system/recording.js`, `scripts/{check-live-apk,live-controls,live-home,live-focus,live-motion,live-pad}.mjs`, `vite.config.js`, `scripts/check-live-artifact.py`, `android/app/build.gradle`, `android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java`, `package.json`.

**Interfaces:** Preserve Rust/JS ABI positions, including reserved routes 5/6/9 and action hole 29. Retire subtitle-size UI and setter, but preserve/validate v2.1 `subtitleSize` at preference index 2 through every normal write/reset/reload. Keep Settings → Display app brightness. Text is the last preference page before recorded setup.

Append routes `recorded=20` and `practice=21`; append actions `recordedNext=39` and `virtualInput=40`; add `get(66)` for route-20 stage 0/1/2 and −1 elsewhere. Preserve all old fields. Text Continue enters Brightness at 65.800s. Stage 0 uses `get(4)`, action9, normal save handshake/Retry or explicit session-only action13; overlay a real slider and Restore default (17) at lower-left safe bounds. Advance to Finish at 75.000s only after matching durable save success or explicit session application; stage 1→Controller at 79.200s; stage 2→Practice only on explicit Continue. Never advance from a clock, ended event, frame or seek assignment. Use explicit stage/history transition helper shared by ordinary and failed-save Back: Text→Navigation, Brightness→Text, Finish→Brightness with current applied brightness draft, Controller→Finish, Practice→Controller. Practice completes to Home only via explicit Continue. Failed Brightness save cannot seek; retry needs a fresh matching token. Settings changes/reset/session-only resolution stay in Settings; Controller-stage Settings opens Control scheme and Back returns to the exact stage/focus. Session-only completion must not persist or clear durable progress. Reject stage-mismatched actions.

`get(64)` is pad context; `get(65)` is last accepted practice action. `virtualInput(value)` is Practice-only: 0 Up, 1 Right, 2 Down, 3 Left, 4 Confirm, 5 Back, 6 Change scheme, 7 Pause/Resume. Keep pad state separate from existing Settings preview fields 5–8; reject invalid values and JS malformed numeric values before i32 conversion, without Wasm call or write. `recordedNext=39` accepts payload zero only. Confirm in Practice updates feedback only, never completes the tour. Keyboard arrows and physical gamepad D-pad are route-scoped; Enter/Space activate focused semantic buttons; Escape/Backspace, Android Back and B/Circle map to one Back. Gamepad A/B/X/Y maps to Confirm/Back/Scheme/Pause using edge-triggered presses. L1/R1 only move Settings tabs. No extra shoulder action is added to 0..7.

Recorded media is 1×, URL/source/1280×720/duration (82.415656s ±0.02)/seek target/current route+stage+attempt+generation and decoded frame must all match before controls enable. Retire old callbacks on Back/retry/replacement/suspension/re-entry; stale seek/play/frame/error events cannot touch the new element or commit/advance. Hold frames until explicit Continue; after host/app suspension pause and require explicit Resume. Duplicate Continue, key repeat or pointer+click can cause one transition/write only. Preserve centered video and existing audio; slider changes app display brightness once (restore default 17 maps to 1), not baked video brightness. Package `gta6-opening.mp4` byte-identically (sha256 `b4d3e88d8e1e358a8ac19fdca6aaa018a5a21139bf10044b5401586d615e7848`, 11,022,371 bytes) as the 15th MP4. Actual duration is shorter than the rounded 82.416 label; use validated natural end, never strict `>=82.416`.

Touch buttons use per-pointer ownership; two pointers remain independent and up/cancel/lost-capture/visibility loss/unmount clears state without double-dispatch. Scope `touch-action:none` to stick only. At 640×320 use >=48×48 targets with safe insets: d-pad centers (98,174)/(48,224)/(148,224)/(98,274), face centers (542,174)/(492,224)/(592,224)/(542,274), central lane clear. Follow 64×64 at safe top-right +8px. Check at 640×320, 844×390 with 34px side and 12/16px top/bottom insets, 1280×720 and XL. Reduced motion keeps immediate pressed/focus feedback. Controller scene exposes Settings/Continue without implying the prerecorded game is live. Practice gives responsive controller/map feedback, then returns Home on explicit Continue; no further footage/character gameplay.

- [ ] Verify RED against accepted 2.1 bytes: long video absent, Follow midpoint, Subtitles/brightness/Finish pages present, no practice touch screen. Add Rust cases for observable stage/history/save context and invalid payloads; compare against accepted Wasm before rebuilding. Keep `subtitleSize` value round-trip while proving UI/setter absent.
- [ ] Implement explicit Rust stage/history/save transitions, seek-generation/decoded-frame gating and 1× media; add route-scoped keyboard/gamepad and cancellable multi-pointer touch controls. Move Follow to safe top-right. Pin long-video digest and 2.2/code 14 identity.
- [ ] Exercise Wasm save/retry/session/rejection paths; packaged real-speed sequence, wrong-source/delayed seek, Back/re-entry, rapid Continue, host pause/return, audio/brightness, touch/gamepad/keyboard, 640×320/XL/insets. Keep device-only checks separate. Commit tested paths only.

### Task 3: Personalization, activity and Control Center

**Files:** `src/live/{ControlCenter,Playback,Library,Setup}.jsx`, `src/live/{console,activity}.js`, `src/live/center.css`, `src/App.jsx`, `crates/console-core/src/live.rs`, `scripts/{live-center,check-live-core,check-live-apk,live-home}.mjs`, `PRIVACY.md`.

**Interfaces:** Fresh Home defaults to original Play, Personalized toggled under UI. New quick controls and resume use the same preferences and separate per-player progress. Panel closes on Back; explicit video resume. See spec for ownership and checkpoint rules.

- [ ] Prove missing Home mode, panel and activity on 2.1. Add tests for two profiles, post-reload saved place, resumed media vs setup, no decoder restart and focus restoration.
- [ ] Freeze and append Task 2 route/action ABI without renumbering existing values. Rust owns mode, eligibility, owner, bounded recents, checkpoints, panel state, route return and accepted actions; JS is storage/media host, not a competing state machine.
- [ ] Implement versioned Fresh default/Personalized mode and per-player recents/main/replay checkpoints. Validate complete records before import; preserve unreadable bytes, 20 favorite bits, player identity across rename, and guest ephemerality. Add selected-player Clear activity preserving profile/settings. Update `PRIVACY.md` with local activity, guest lifetime, checkpoints and Clear behavior.
- [ ] Before adding the panel, isolate `Playback` resource lifetime from unrelated `view` updates: panel/volume/mute/brightness must retain the same video node/source/decoded frame/time and make no new fetch. Preserve explicit pause-on-open and explicit Resume. Capture owner and playback generation in every progress/seek callback; reject stale callbacks after player switch, cancellation, replacement or host suspension.
- [ ] Add panel/card/focus/input behavior after the media identity boundary is fixed. Home shortcut only appears when personalized activity exists; compact/XL collapses to Activity. Preserve nested route return, selected profile isolation and keyboard focus.
- [ ] Test injected quota failures, corrupt migrations, byte preservation, replay handoff, Back, guest behavior, two-player switching, and video node/source/time/fetch-count through panel and preference changes.
- [ ] Run focused checks and review each feature diff. Commit by path.

### Task 4: Integrated APK verification

**Files:** `scripts/check-live-apk.mjs`, `scripts/check-live-artifact.py`, `scripts/live-profile.mjs`, tests added by Tasks 2–3, `android/app/build.gradle`, `android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java`, `package.json`, APK stage evidence and local phone checklist.

- [ ] Confirm old artifact and behavioral regressions before final APK. Compare updated control contract to spec including owner additions. Resolve any failures test-first.
- [ ] Run offline Rust tests and Clippy, Wasm, native JVM, offline Gradle build/lint, artifact gate updated for exactly 15 pinned packaged videos (original 14 plus `gta6-opening.mp4` at the specified hash), Chromium packaged controls, upgrade, visual QA and coverage. Set Android version 2.2/code 14, retain the pinned signing cert, zero permissions. Record every run with digest. Check task reports and full change review; rerun after corrections.
- [ ] Deliver the local APK, checksum and test notes, retaining a separate device checklist.
