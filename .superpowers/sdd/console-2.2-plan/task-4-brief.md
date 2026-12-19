> **From the plan header.** Its Global Constraints bind this task. The
> rest is context for the whole plan, not work for this task: your
> requirements are the Task 4 section after the line of dashes.

# Console 2.2 Implementation Plan

**Plan goal (owner build):** An offline Android 2.2 APK from the supplied recording, with photo and bio profiles, phone controls and both Home modes.

**Architecture:** Extend the existing Rust/Wasm state machine with recorded setup, panel, resume and control actions. React presents media and accepts input. Android provides the existing offline host plus an image picker. Use the approved work branch; preserve `public/ps5-emulator.apk` and the 2.1 release file.

**Tech Stack:** Rust, wasm-bindgen 0.2.130, React/Vite, Android Java, cached Playwright and Gradle.

**Spec:** `reviews/console-2.2-design.md` (latest additions supersede prior setup).

## Global Constraints

Android only. No network, installs, listeners, publishing, edits under public/ or docs/, new dependencies, permissions, external uploads, credentials or nested agents. Use only supplied local media. Preserve app identity, signed 2.1 baseline, 7.549s startup, original audio, 11 setup motions and exact Follow URL https://www.instagram.com/anandhan.apk?cnvx=Nm1vM3Zwc3JwMm0z . Cargo offline locked. Work by named paths, no broad stage. Physical acceptance separate. Only the owner uses offline Gradle and the staging directory `/tmp/opencode/console-2.2-QA8mH2aZ/`. No prank ending or claim of real gameplay.

## Review Focus

- Cancelling a picker or switching during decode cannot apply a photo to another player.
- Wrong clip, stale seek and rapid Continue must not advance the next screen.
- Two thumb inputs and pointer cancellation must not stick or trigger Back twice.
- A panel edit must not restart a decoder or commit the underlying setup draft.
- Fresh/Personalized and progress isolation must persist without losing older data or overwriting unreadable records.

---

### Task 4: Integrated APK verification

**Child write scope:** `scripts/check-live-apk.mjs`, `scripts/check-live-artifact.py`, `scripts/live-profile.mjs`, `scripts/live-pad.mjs`, `scripts/live-center.mjs`, `scripts/check-live-core.mjs`, `android/app/build.gradle`, `android/app/src/main/java/com/v4time/ps5emulator/MainActivity.java`, `package.json` and `.superpowers/sdd/console-2.2-plan/task-4-report.md`.

**Owner only:** Build the APK offline with Gradle and supply the artifact identity,
SHA-256 and verification evidence pinned to that candidate. Supply fresh evidence
after corrections. The inherited staging directory is for the owner only.

**Child checklist (after Task 3 scoped acceptance):**

- [ ] Confirm old artifact and behavioral regressions. Compare the control contract to the spec including owner additions. Resolve failures test-first within the named paths, using only approved local verification actions.
- [ ] Check the owner's evidence for offline Rust tests and Clippy, Wasm, native JVM, Gradle build/lint, exactly 15 pinned packaged videos (original 14 plus `gta6-opening.mp4` at the specified hash), Chromium packaged controls, upgrade, visual QA and coverage. Verify Android 2.2/code 14, the pinned signing cert and zero permissions against that digest.
- [ ] Check task reports and full change review. Recheck fresh evidence after corrections and retain the checksum, test notes and separate device checklist for owner handoff. The supervisor and its children never build, copy, deliver or publish an APK.

## Local supervisor evidence contract

No external staging, service actions or nested agents. Keep evidence and the
device checklist in the Task 4 report. Commit by path.

Record status `DONE` only for complete evidence: files, base and implementation
commits, named tests, exact offline commands, RED/GREEN results, exit statuses,
output references, self-review, limitations and claims tied to a single
owner-supplied APK SHA-256 and artifact identity. Missing evidence blocks;
never infer device acceptance. Independent evidence review ends at owner handoff.
