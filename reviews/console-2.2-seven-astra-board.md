# Console 2.2 — Seven-Astra work board

**Purpose:** Give seven Astra seats equal, bounded review responsibility while the v2.2 implementation advances. This board supplements the sequential implementation plan; it does not authorize parallel source writers.

**Shared constraints for every seat:** local repository only; no web, network, uploads, installs, credentials, publishing, public/docs edits, APK release changes, or nested agents. Read-only source/review work. Use the current `work/cropped-transitions-20261213` checkout and the exact v2.2 plan/spec. Each seat returns: (1) concrete findings, (2) acceptance gaps, (3) exact evidence or commands to run later, (4) severity/blocker rating, and (5) one recommended next action. Equal weighting means every seat has one independent surface and the same report contract; no seat approves its own implementation.

## Assignments

- [x] **Seat 1 — Task 1 profile gate** · `xingchi3/gpt-6.3-astra#max` · `ses_d886e0063ffeob6etORFECm1uf` · malformed-scan finding fixed in `6d0490f`; scoped re-review PASS, no new breakage.
  - Review `485d046` against Task 1: local photo/bio data shape, picker callback lifecycle, validation, stale decode, player isolation, accessibility, privacy and migration. Return separate spec and quality verdicts.

- [x] **Seat 2 — Rust state-machine contract** · `keyruo/gpt-6.3-astra#max` · `ses_d884dd483ffe7BeHNAc4uddJAg` · FAIL recommendation: add observable stage, explicit shared Back history/save context, and numeric payload validation before implementation.
  - Read the Task 2 brief, `crates/console-core/src/live.rs`, core tests and JS ABI. Design-review the recorded/ practice route and action contract, save/retry/session-only behavior, Back history, invalid inputs and stale operation IDs. Identify exact failing assertions the implementer must add. No edits.

- [x] **Seat 3 — Recorded media handoff** · `omniai/gpt-6.3-astra#max` · `ses_d884dd294ffeqnUx3YWQSf3MxE` · BLOCKED: require 1× real-speed scene/seek/lifecycle gates; duration is 82.415656s, not a strict rounded 82.416 threshold.
  - Review `Playback.jsx`, `Setup.jsx`, `SetupMotion.jsx`, `recording.js`, Vite emission and Android asset serving against the supplied `gta6-opening.mp4` timing/hash. Check pause/resume, seek identity, rapid Continue, wrong clip, lifecycle and centered video. No edits.

- [x] **Seat 4 — Touch and accessibility surface** · `openminds2/gpt-6.3-astra#max` · `ses_d884dd249ffe94tSyzeiyVFefT` · findings: route-scoped keyboard/gamepad, multi-pointer cancellation, top-right Follow geometry, exact Back/Continue, and undefined shoulder mapping.
  - Review the planned thumb controls at 640×320 and XL/insets: pointer ownership, multi-touch, cancellation, pressed/focus feedback, Follow collision, keyboard/D-pad mappings, Back/Continue semantics and reduced motion. Compare existing CSS/component conventions and list testable geometry. No edits.

- [x] **Seat 5 — Personalized data architecture** · `xingchi/gpt-6.3-astra#max` · `ses_d884dd227ffeJlobzYAhS9P56E` · Rust-owned progress/migration; isolate playback resource before panel integration.
  - Read the v2.2 design and current profile/storage implementation. Review Fresh default versus Personalized mode, recents/checkpoints, player isolation, migration/corrupt records, guest behavior, clear activity and Control Center boundaries. Produce a dependency-aware implementation checklist for Task 3. No edits.

- [x] **Seat 6 — Android/WebView security and lifecycle** · `xingchi2/gpt-6.3-astra#max` · `ses_d884dd220ffeUmEgRu2eqwGE24` · Security PASS; provider/lifecycle behavior device-only; 2.2 identity update required.
  - Read `MainActivity.java`, manifest/Gradle and the Task 1 picker change. Review no-permission/offline guarantees, document URI grants, renderer/activity destruction, callback exactly-once behavior, media lifecycle and version/UA changes needed for 2.2. Separate host evidence from device-only acceptance. No edits.

- [x] **Seat 7 — Integrated verification and artifact gate** · `xingchi4/gpt-6.3-astra#max` · `ses_d884dd1efffeupeNWQRyfdR2lK` · P0 gate requires 2.2/code14 and exactly 15 MP4s; feature/upgrade/device checks remain for implementation.
  - Review the existing packaged harness, artifact checker, native checks, upgrade evidence and final Task 4 requirements. Produce a complete 2.2 verification matrix: 15 videos with the supplied recording hash, code 14/version 2.2, signature, zero permissions, profile/recorded/touch regressions, visual sizes, coverage and device blocker. No edits.

## Integration order

1. Collect all seven reports and reconcile duplicates or conflicts in this ledger.
2. Finish the Task 1 review/fix loop; only then dispatch the single Task 2 implementation writer.
3. Feed Seats 2–4 findings into Task 2, then run its scoped review.
4. Feed Seat 5 into Task 3, preserving the stable Task 1/2 interfaces.
5. Use Seats 6–7 during the final integrated verification and final whole-branch review.

## Persistent bookkeeping

Reports remain in the SDD workspace or in the subagent result messages. Mark a seat complete only after its report is read and its blockers are either fixed or recorded as a dated ruling in `progress.md`. “Persistent mode” means this board and the session handoff preserve assignments across server restarts; it does not claim work continues after the harness stops.
