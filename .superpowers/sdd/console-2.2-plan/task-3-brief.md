> **From the plan header.** Its Global Constraints bind this task. The
> rest is context for the whole plan, not work for this task: your
> requirements are the Task 3 section after the line of dashes.

# Console 2.2 Implementation Plan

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

## Local supervisor report contract

Only after Task 1 acceptance and Task 2 scoped acceptance. The exact named
Task 3 paths above plus `.superpowers/sdd/console-2.2-plan/task-3-report.md`
are the write scope. Commit by path. Record status `DONE` only for completed
work, files, base and implementation commits, named tests, exact offline
commands, RED/GREEN results and exit statuses, limitations and self-review.
Keep device checks separate. Use only approved local verification actions.
No APK build or delivery, external staging, service actions or nested agents.
