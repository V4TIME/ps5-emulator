# GTA 6 Transition Preview Implementation Plan

> **For agentic workers:** Use the `executing-plans` skill for inline execution, or `subagent-driven-development` only within the owner's already authorized delegation scope. Follow the checkboxes in dependency order. Do not interpret this planning update as a new build, test pass, or publication approval.

**Updated:** 2026-12-13, after the completed offline transition APK build and the returned documentation/cadence reports.

**Goal:** Deliver the locally supplied forward/reverse video interface and new PS5 intro in an exactly identified, audited debug-preview APK, then reconcile and publish the authorized repository changes without losing historical releases.

**Architecture:** Preserve the recording-backed React interface and offline Android asset server. Finish verification against one frozen APK, not a development preview; keep source/JVM checks, packaged Chromium checks, and physical Android acceptance separate.

**Tech stack:** Existing React/Vite, Android Java/Gradle, installed Chromium/Playwright, Python/Pillow, and Node.js. No dependency installations.

**Spec / established requirements:** Owner's supplied-video instructions; `../src/system/recording.js`; `startup-media.json`; `../scripts/fixtures/transitions.frames.json`; `team-skill-contract.md`.

**Owner:** GPT-6.1 Sol (2), supervisor. Sol 3 owns assigned implementation fixes, Sol 1 independently reviews app changes, and Sol 4 reviews native/security and supervisor evidence. Auditors remain read-only. Update this board after significant results; checked means evidence exists for the stated scope only.

## Current status and critical path

- **Offline build: complete.** `public/ps5-emulator.apk`, **56,870,664 bytes**; hash independently read from that file after the build:
  ```text
  5aac62342c96477cf52608b0d0cd606405761e9d2a915445d2926875c1697cec
  ```
- **Source/preview milestone: passed.** 31/31 focused transition checks and a later 2/2 pending-play rerun. These are not packaged-APK acceptance.
- **Exact new APK: 23/23 startup, 31/31 transitions and 71/71 full-console checks passed.** Initial startup run was 22/23 due to an external-page instrumentation error; its failure and isolated 0/1 RED are preserved. Harness-only correction passed the full 23-check rerun; no APK bytes changed. No previous candidate's passing totals transfer automatically.
- **Documentation first pass: returned.** Five approved documents updated; exact new artifact identity/results still need reconciliation.
- **Cadence fixes: returned.** Worker reports GREEN unit/syntax checks; independent re-review and live cadence acceptance remain pending.
- **Physical Android: blocked.** No compatible device/emulator available. Rights/provenance and corrected-logo identity also remain explicit gates.

**Order:** freeze APK → artifact/signature/compiled checks → startup + transitions + full console checks → resolve failures and independent review → reconcile documents/checksums → safe staging/commit/push. Cadence tooling is a separate track, not an app acceptance substitute.

**Publication steering, 13 December:** the owner explicitly requests the GitHub
push and new APK release with previous logs, and permits internet access for it.
Proceed as `v1.8-preview.1`, preserving history and disclosing incomplete device,
branding/provenance and any software gates; do not silently turn this into stable
or production approval. Do not block on another routine publication confirmation.

## Global constraints

- Use only supplied local artwork/video and locally derived reverse clips; no downloaded replacements.
- Preserve supplied AAC on original clips; keep all three derived UI-text reverse clips video-only/silent (D02). Never reverse speech or invent audio.
- Play the 7.549-second PS5 intro once per app load before Home, not on every Play. Keep Back escape; no Skip overlay/player chrome.
- Keep strict landscape, bundled offline playback, and no Android Internet permission. External Instagram handling is a separate browser/app action.
- Keep the exact profile URL: `https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z` and logo-first Instagram-gradient FOLLOW ME branding.
- Keep the prank payoff deferred. Do not add unrelated screens, footage, or behavior.
- Use offline Gradle and installed tools; no listening test servers. Run only one Chromium suite at a time.
- Preserve user changes, old APKs and release history. No force push, branch deletion, history cleanup, Pages deployment, or production signing by implication.
- Routine project reads/edits are preapproved; do not require repeated Allow clicks. Credential, external, destructive, and publication boundaries remain separate.

## Review focus

1. Late play/decode/seek completion after Back must not revive a cancelled destination, including two later app switches (APP-02, APP-06, BUILD-02).
2. Saved nondefault text size must hold the correct endpoint without replaying Small on Continue/re-entry (APP-05).
3. Arrow boundaries and reverse playback must show the correct ordered source frames, not a still jump, unrelated footage, or wrapping (TEST-05, BUILD-02).
4. Startup/Follow must not prefetch game clips, remount the intro, or bypass the exact native URL policy (APP-07, NATIVE-01, BUILD-02).
5. Test runs must fail closed for empty selections, stale output, mutable artifact input, Python optimization, and misleading old-candidate results (TEST-03, TEST-07, VERIFY-01).

## 1. Fundamentals, ownership, and endpoint health

- [x] **ORG-01 — Register the requested roster.** For the owner: keep reusable project agent files with exact provider/model/variant IDs and restricted permissions. Done: OpenCode loaded 27/27 original profiles; exact-model checks recorded in `model-evaluations.json`.
- [x] **ORG-02 — Add explicitly requested DeepSeek/Kimi.** For the supervisor: discovered `opencode/deepseek-v4.1-flash-free#max` and `nvidia/moonshotai/kimi-k3.1-pro#max`; created two additional profiles. DeepSeek currently quota-blocked; Kimi passed the new, separate synthetic reliability test. Earlier Kimi rejection remains in the historical record and is not a pass.
- [x] **ORG-03 — Route compaction to Nemotron Ultra.** For future handoffs: actual completed OpenCode compaction used `nvidia/nvidia/nemotron-3-ultra-550b-a55b#high`.
- [x] **ORG-04 — Load the requested todo skill.** For the owner: `free-todo` was invoked with the latest request verbatim. Its local FreeLLMAPI endpoint refused the connection. The exact prompt/failure is retained in `TODO.engineering.free.md`; this board is the supervisor's fallback, not a claimed generated response.
- [ ] **ORG-05 — Refresh the running task ledger after each result.** For the team: task ID, owner, status, finding, verification, next action. Done when the ledger matches the current evidence, with failed endpoints explicitly reassigned.
- [x] **ORG-06 — Validate newly added profiles through OpenCode.** For the owner: all 29 custom profiles load; new DeepSeek/Kimi model selectors match. Do not equate loaded profiles with continuous processes or endpoint quota.
- [x] **ORG-07 — Dispatch every configured profile as a subagent before implementation.** The latest owner request is fulfilled by 29 actual child calls; all returned session IDs, goals and outcomes belong in `agent-wave-20261213.md`. Completion or endpoint failure is not perpetual activity.
- [x] **ORG-08 — Install requested Superpowers/Mantis/NVIDIA memory tooling.** Official source locks, live discovery and installation boundaries recorded in `tooling-setup.md`; Mantis is skills-only, no unattended runtime campaign.
- [x] **ORG-09 — Install ECC without conflicting activation.** Official2.2.3 installer dry-runs include legacyplatformconfig even for selectedskills; rejected that broad plan. Officialrepo skills-CLI installed9namedcoreworkflows, native discovery confirmed,29profiles/compaction preserved. Hooks/MCP/automaticmodelrouting notenabled.
- [ ] **ORG-10 — Independently accept the 80-step Nemotron cadence fix.** Worker returned fixes in `.opencode/plugins/compaction-cadence/index.js` and `scripts/check-compaction-cadence.mjs`; reports unit/syntax GREEN, including finish-code filtering, aborted reservation refunds and coalesced-ID handling. Sol 1 must re-review before acceptance.
  - [ ] Re-run `node scripts/check-compaction-cadence.mjs` and syntax checks on both files; retain actual output.
  - [ ] Review successful finish codes, 79→80 boundary, deduplication, cleanup during persistence, restart recovery, bounded retries, native acknowledgment and reset-on-completed-compaction behavior.
  - [ ] Verify loaded plugin registration separately from a live cadence-triggered native request/completion using the configured Nemotron model. A manual request, registration, or mocked unit pass is not that proof.
  - [ ] Record the hard-crash/coalesced-acknowledgment ambiguity and missed-completion limitation; retain the native 20% context-buffer / 15,000-token backstop.

## 2. Core playback and state acceptance

- [x] **APP-01 — Integrate supplied opening/choice clips.** For the player: the two supplied opening clips chain to navigation; adjacent forward/reverse nav and text clips play. Existing implementation is local; final APK verification remains below.
- [x] **APP-02 — Cover rollback edge cases at preview scope.** Focused suite now has 31 checks: reverse cancellation during actual playback, rollback failure + Retry, storage failure, repeated suspension, sampler generations, capture failure and pending-play outcomes. Exact new APK run remains pending.
- [x] **APP-03 — Independent source review and focused preview milestone.** Six findings addressed; Sol 1 cleared the atomic pending-play guard. Fresh preview: 31/31, tree SHA-256 `15ba47784f5e5edba456aa6bdf991d348d8faf1428d2af14731c5720c96915c4`; later pending-play rerun: 2/2. Three old-preview RED controls failed as expected. Exact APK gate remains BUILD-02.
- [x] **APP-04 — Apply the exact owner-approved Instagram URL.** For profile visitors: one logo-first Instagram-gradient FOLLOW ME anchor; native allowlist pins the same URL. Source/JVM checks passed. Final packaged UI checks pending.
- [x] **APP-05 — Verify persisted nondefault Continue on the new APK.** Frozen-APK 31/31 transition suite includes all four persisted text-size endpoints, no replay of Small for nondefault Continue, and Small → Subtitles → Back/repeated resumes. Full console also passed 71/71 on the same hash.
- [x] **APP-06 — Accept lifecycle, cancellation and recovery at packaged-Chromium scope.** Frozen-APK focused suite passed opening cancellation/B Retry, same/cross-scene rollback, actual-playing reverse Back, pending-play outcomes, capture failure Retry, storage failure and repeated app switches. No Android-device pass is implied.
- [x] **APP-07 — Integrate the exact new owner-supplied PS5 intro.** Public file is unchanged from the supplied 1,108,956-byte upload; SHA-256 `f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9`, 7.549 s, 1280×720. Five frames sampled and source visuals inspected; host-decoded stereo audio is non-silent. Pins and `startup-media.json` updated. Packaged once-only, retry, Back, foreground and no-prefetch checks remain BUILD-02.
- [ ] **APP-08 — Confirm final visual/input behavior on packaged assets.** Validate supplied Home, held transition frames and cover stacking across supported landscape sizes; bounded mouse/touch arrows; no exposed seek flashes; accessible keyboard actions and correct pending-control notices. Use original-derived image comparisons, not visual opinion alone.

## 3. Test-harness correctness — before release claims

- [x] **TEST-01 — Separate startup from Home prefetch.** Owner: supervisor. For audit consumers: only startup fetches are excluded, so any unexpected setup prefetch still fails. Rerun full flow to verify.
- [x] **TEST-02 — Identify live Blob URLs.** Owner: supervisor. For low-memory devices: use a live URL Set plus fetched-file association, reject duplicate/unknown revocations, and require only the actual active source after recovery. Rerun regression group.
- [x] **TEST-03 — Frame APP_DIR identity and preserve evidence.** Owners: supervisor + Sol 3 (different scripts). Preview identity and successful focused runtime runs use sorted filename + NUL + decimal byte-length + NUL + bytes, fresh output directories, and explicit APP_DIR/APK mode. Final reports must instead identify the exact new APK bytes.
- [x] **TEST-04 — Prove natural-end fallbacks independently in preview.** Owner: supervisor, strategy reviewed by Step 5 and Iceman. Source-tagged second-clip pause-first, ended-only and native-suspend: **3/3**, `/tmp/opencode/gta6-natural-20261213-a`. Repeat against exact APK under BUILD-02.
- [x] **TEST-05 — Add bounded-arrow no-wrap assertions.** For navigation/text, first/last options reject even programmatic activation without changing selection, frame or play count. Focused preview mouse/touch checks passed; repeat the applicable coverage on the APK.
- [ ] **TEST-06 — Complete console suites and investigate the keyboard failure.** Earlier previews: revision 31/31, regression 10/10, audit 8/8, flow 2/2 and realtime 1/1. Edge was 18/19; an isolated keyboard rerun passed but does not close the original failure. Root cause remains unconfirmed, not an established fake-clock bug.
  - [ ] Preserve the failed full-edge evidence and successful isolated rerun separately.
  - [ ] Reproduce Enter/Space activation with intended focus and source-seek timing; determine fixture versus app behavior without dropping keyboard coverage or merely increasing timeouts.
  - [ ] If code or fixtures change, add the smallest relevant regression, prove the old failure, independently review, and rerun the full affected group.
  - [ ] Run all six groups on the frozen APK, sequentially with fresh output directories. Verify the complete selected-check set and record actual totals; a filtered pass cannot replace the full group.
  - [x] Current frozen-APK `AUDIT_GROUP=all` completed **71/71** including keyboard cases. This is a new complete pass, not proof that the earlier intermittent preview root cause was fixed; old failed evidence remains preserved.
- [ ] **TEST-07 — Finish negative controls against frozen candidate 3.** Baseline: `/tmp/opencode/gta6-v18-rebuild-3/candidate3.apk`, SHA-256 `5ba35bf2bf6bc7b53d03e8b534274ff116ad5cc5a8247fdf42eb015d97ae38c9`.
  - [x] New transition-inventory control rejected candidate 3 as expected (0/1).
  - [ ] Run selected opening, directional frame-order and nondefault Continue checks against that exact baseline; failures must be for their intended assertion, not setup/selection errors.
  - [ ] Pair each expected baseline failure with a passing check on the frozen new APK and retain both identities. Keep prior preview RED evidence distinct.
- [ ] **TEST-08 — Finish source/media/branding-to-APK comparison.** Recording controls, transparent branding, ten icon outputs and all three reverse full-frame comparisons (105 + 91 + 76 frames) already passed. New intro inspection is complete; packaged comparisons remain pending.
  - [ ] Verify every supplied/derived transition role and hash inside `assets/www/transitions/`; require all 13 with no unexpected substitutions.
  - [ ] Compare packaged startup, Home, logos and icons with their pinned/local sources; verify complete RGBA where applicable.
  - [ ] Verify original AAC remains decodable/non-silent and derived text reverses remain video-only/silent; no reversed speech.
  - [ ] Re-run `node scripts/check-recording.mjs`, `python3 scripts/prepare-branding.py --check`, and `python3 scripts/make-icons.py --check`; retain outputs without regenerating website assets.
- [ ] **TEST-10 — Reconcile the evidence bundle.** Each suite must have a fresh directory, nonempty selected checks, pass/fail details, artifact identity and clear execution scope. Retain failures, negative controls and later reruns; reject reports for a different hash or old source overlay.

## 4. Packaging, native behavior, and release evidence

- [x] **NATIVE-01 — Verify source-level native boundary.** Owner: Sol 4. For offline/privacy: exact gesture/main-frame/nonredirect GET profile navigation; no declared app permissions; range/lifecycle code reviewed. JVM results: 35 range/stream + 29 follow-policy assertions. Not Android execution.
- [x] **BUILD-01 — Preserve the prior APK and rebuild offline.** Prior candidate remains frozen. `bash scripts/build-apk.sh` completed successfully; current public APK is 56,870,664 bytes, SHA-256 `5aac62342c96477cf52608b0d0cd606405761e9d2a915445d2926875c1697cec`. Build success does not prove packaging inventory, signature, playback or release readiness.
- [x] **BUILD-01A — Freeze and record the new artifact identity.** Frozen copy and public/Gradle outputs match the pinned hash. Compiled ID `com.v4time.ps5emulator`, version 1.8/code 9; 34 bundled web files. Current build-input hashes recorded separately; no invented source commit. Publication evidence is under the fresh `/tmp/opencode/gta6-release-20261213-o9r5jr83` directory until attached as release logs.
- [ ] **BUILD-02 — Run all software gates on this exact new APK.** Owner: supervisor; reviewers independently assess their assigned scope.
  - [x] Run `python3 scripts/check-artifact.py`: 169/169 checks, captured hash matches the frozen candidate. This script reads `public/ps5-emulator.apk` directly, not `APK_PATH`.
  - [x] Artifact verifier captured actual signature/pinned certificate, compiled metadata, landscape/no-permission manifest and native-token checks. Static/token inspection is not Android execution.
  - [x] Run `bash scripts/check-native.sh`: 35 range/stream + 29 Follow-policy assertions. Source/JVM evidence only, not execution of APK native code.
  - [x] Full corrected `scripts/check-startup.mjs` passed 23/23 in APK mode: new intro hash/dimensions, natural completion, once-before-Home, no game-prefetch, Back, Retry, autoplay denial, suspension and Follow. The original 22/23 and isolated 0/1 harness RED remain logged; APK unchanged.
  - [x] All 31 current `scripts/check-transitions.mjs` checks passed in APK mode on the pinned hash; actual directional frames, endpoints, cancellation/rollback/recovery and Blob cleanup covered.
  - [x] Full `scripts/check-apk.mjs` `AUDIT_GROUP=all` passed **71/71** on the same APK, covering regression/revision/flow/edge/audit/realtime and natural-end cases.
  - [x] Fresh offline Android lint: 0 errors, 3 warnings (OldTargetApi, UnusedAttribute, DiscouragedApi, one each); retained current API-compatibility warnings, not hidden or copied totals.
  - [ ] If any app/media/native fix changes APK bytes, rebuild, pin a new identity, and rerun the final gates on that identity. Never splice passing results across candidates.
- [ ] **BUILD-03 — Reconcile release documents and historical evidence.** First pass returned for README, RELEASES, CHANGELOG, CONTRIBUTING and `reviews/AUDIT.md`; final new-candidate fields remain pending.
  - [ ] Update `reviews/verification-v1.8.json` without relabeling old candidate 3 results as new passes. Preserve candidate 1/2/3 identity, failures, review scopes and evidence.
  - [ ] Replace stale current-state claims such as public APK still missing transitions, build pending, old startup identity or provider work still running. Preserve accurate historical statements.
  - [ ] Reconcile exact new APK bytes/hash, compiled version/code, source identity, packaged inventory, suite totals, signature, debug-preview wording and known limitations across all five documents and verification records.
  - [ ] Add the current APK checksum to `SHA256SUMS` only after artifact identity is locked; retain all valid historical checksum entries.
  - [ ] Preserve all seven archive entries/downloads. Validate local file hashes and repository links; do not invent a tag, hosted download, remote verification or release that does not exist.
  - [ ] Update this board and `agent-task-ledger.md` to distinguish current assignments from superseded 17/21-check milestones and candidate-3 history. Provider failures are not successful reviews.
- [ ] **BUILD-04 — Independent final snapshot review.** Sol 1 reviews app/transition behavior and regressions; Sol 4 reviews native/artifact/supervisor claims. Give reviewers the exact artifact hash and frozen source/staged snapshot; resolve findings and record actual commands, scope and limitations. Preview/source clearance alone is insufficient.
- [x] **VERIFY-01 — Fail-closed artifact verifier source repair.** Sol4 rereviewed optimizationguard, onebytecaptureincludingprivatepathonlytools, independent13roles andactualapksignerpinnedcert; all4sourcefindings addressed. OptimizationRED(25falsePASS)→GREEN(-O/PYTHONOPTIMIZErejectbeforePASS) verified; fullnewAPKrun remainsBUILD-02.
- [ ] **DEVICE-01 — Physical Android acceptance — BLOCKED.** No connected compatible device/emulator. Keep this unchecked even if all host software gates pass.
  - [ ] Install/update the exact APK and confirm launch, debug-signature compatibility and startup audio/decoder behavior.
  - [ ] Check landscape lock, rotation, cutouts/system bars, hit regions, readable layout, launcher icon and accessibility.
  - [ ] Exercise Back and app-switches during startup, opening A/B, forward/reverse playback, pending seeks, Retry and rollback; check process recreation and memory/Blob behavior.
  - [ ] Check the external Instagram intent, valid browser/app target, no-handler response and offline behavior. The external app/browser needs its own network connection.
- [ ] **PROVENANCE-01 — Resolve or clearly gate media/branding provenance.** User-corrected approximately 101 KB Instagram / 11 KB GTA originals remain unidentified; retain provisional supplied sources without blind replacement. Redistribution rights remain unresolved. Do not publish restricted media/APKs unless that boundary is cleared; document any approved source-only scope accurately.
- [ ] **PUB-01 — Safely commit/push and create the explicitly requested APK pre-release.** Owner authorized repository push, APK release and internet access on 13 December. Preserve all historical logs/downloads and disclose device/provenance/software limits; this is not hardware acceptance, production signing, Pages deployment or an unrestricted stable release.
  - [ ] Review `git status`, the branch diff and staged paths; preserve all user work and avoid including credentials, temporary evidence, private upload IDs, local runtime state or unrelated skill/tooling files.
  - [ ] Check the prospective staged text/history for secrets, unintended paths and oversized/generated duplicates. Preserve filesystem Git sidecars; no cleanup/reset/prune by implication.
  - [ ] Stage explicit approved paths, then run `git diff --cached --check` and review the staged diff, including new files absent from ordinary unstaged diffs.
  - [ ] Obtain the scoped final staged-snapshot review, create a descriptive commit, and record its hash against the tested artifact.
  - [ ] Push the reviewed `work/cropped-transitions-20261213` branch and release tag normally, after a fresh remote check. Keep main unchanged to avoid its active Pages deployment workflow. Never force or fetch/pull/merge/deploy by implication; stop on unexpected divergence.
  - [ ] Verify the actual pushed commit, create the authorized `v1.8-preview.1` GitHub pre-release, attach APK/checksum/verification and previous logs, then download the uploaded APK and confirm its hash. Preserve all historical downloads; source push alone is not release publication.
  - [ ] Deliver the APK path/download, SHA-256, concise change summary, current test results and honest device/provenance limitations.

## Verification command reference

Do not run these while merely updating the plan. At execution time, first freeze the artifact, set `APK_PATH` to that frozen file, and use a distinct, new `AUDIT_OUT` for every invocation. Unset `APP_DIR`, `AUDIT_FILTER` and any unintended startup overrides for full acceptance. Do not reuse the example evidence paths for reruns.

```bash
python3 scripts/check-artifact.py
bash scripts/check-native.sh
APK_PATH="$APK_PATH" AUDIT_OUT=/tmp/opencode/gta6-new-apk-startup-run-1 node scripts/check-startup.mjs
APK_PATH="$APK_PATH" AUDIT_OUT=/tmp/opencode/gta6-new-apk-transitions-run-1 node scripts/check-transitions.mjs
APK_PATH="$APK_PATH" AUDIT_GROUP=all AUDIT_OUT=/tmp/opencode/gta6-new-apk-console-run-1 node scripts/check-apk.mjs
```

`AUDIT_GROUP=all` covers the six console groups; alternatively run each group sequentially with a separate fresh evidence directory. Record the actual resulting totals. The artifact verifier uses the public APK and the native script tests current Java source, so neither acquires frozen-APK scope merely from an exported `APK_PATH`.

## Exit criteria

- [ ] One unchanged final APK identity is tied to all applicable packaged verification, signature/compiled reports and release documents.
- [ ] Every software-gate failure has a verified fix or an explicitly accepted limitation; the keyboard group is not closed by an isolated rerun alone.
- [ ] Independent app and native/supervisor reviews are reconciled; no passing scope or reviewer identity is invented.
- [ ] Device, corrected-branding and rights gates are resolved or explicitly blocked with publication limits respected.
- [ ] Historical downloads/user work are preserved; only the authorized, reviewed snapshot is committed/pushed.
- [ ] Final delivery identifies the artifact, available download, tests and limitations without claiming a complete prank payoff or Android hardware pass.

## 5. Work allocation and explicit replacements

| Requested owner / endpoint | Current role or task | Replacement policy / current action |
|---|---|---|
| Step 5 | Natural-end isolation strategy | Report received; supervisor implements only evidence-backed recommendations |
| MiMo | Lead implementation | Free quota blocked → Sol 3 owns current scoped implementation; no hidden endpoint substitution |
| Nemotron Ultra | Compaction + difficult reasoning reserve | Actual compaction tested; activate at handoff or unresolved reasoning trigger |
| SubQ | Independent audit lead | Bounded future finding review; Sol 1 is current independent app reviewer |
| MiniMax | Offline integration evidence design | Reviewing hash/freshness/Blob test guarantees; supervisor runs heavy suites sequentially |
| Mistral | Independent technical quality | Available for final difficult-finding second opinion; not a substitute for device tests |
| Nemotron Super VL Free | Screenshot review | Free quota blocked → NVIDIA Super VL 120B qualitative review, exact geometry checked by automated tests |
| NVIDIA Super VL 120B | Visual QA | Reserve for new approved packaged screenshots after candidate rebuild |
| Inkling 2 Small | Architecture/callback review | Available for unresolved asynchronous edge-case review |
| Flint | Regression matrix | Report received; supervisor reconciles checklist with actual tests |
| Iceman | Adversarial test review | Explicit replacement for DeepSeek's quota-blocked false-pass audit |
| Big Pickle / Hy4 / Tidepool | Independent challenges | Quota/unavailable → Iceman or Inkling 2 Small, explicitly named in each assignment |
| Laguna | Experimental analyst | Provisional only; no critical ownership |
| Lightning Free / Lightning 30B / Bolt | Small test tasks and issue triage | Available for concrete bounded tasks, not architecture sign-off |
| Inkling 2 Mini | Text-described hit-area QA | Catalog is text-only; never claim screenshot inspection |
| Nano Omni | Media evidence | Reserve for approved metadata/frame question; not blind runtime-performance sign-off |
| Riva | Localisation | Tool incompatible and quality-failed; no translations assigned. Use reviewed English now |
| Ising | Calibration specialist | Failed synthetic quality test; reserve, no unrelated Android work |
| Two safety endpoints | User-copy moderation | Direct stateless safe-copy tests passed, subagent tool transport blocked; supervisor checks current unchanged copy |
| DeepSeek V4.1 Flash Free | Independent regression critique | Current call quota-blocked → Iceman, original failure retained |
| Kimi K3.1 Pro | Reliability/test design | New synthetic call passed; may review test-design questions, no device/code acceptance by reputation |
| Sol 1 | Independent app/code audit | Read-only; current APP-03 assignment |
| Sol 3 | Scoped implementation | Owns only transition-harness evidence improvements; must receive Sol 1 review before acceptance |
| Sol 4 | Native/security/release gates | Source/JVM report received; exact APK artifact checks owned by supervisor |

## Planner reconciliation

| Planner output | Status | Decision |
|---|---|---|
| FreeLLMAPI request | Blocked | Connection refused; prompt retained, no generated plan claimed |
| Fundamentals-first / customer outcome / done criteria | Covered | Phases 1–4 above name user, owner, dependency and evidence |
| Failed-endpoint fallback | Covered | Explicit table and reassignment in task prompts, never rename a replacement as the failed model |
| Continuous watcher | Out of scope as an always-running claim | Session receives completion events; no daemon or unsupervised polling installed |
| Every-profile dispatch | Covered by latest owner direction | 29 bounded subagent goals dispatched; translation/calibration roles limited to relevant label/numeric checks and never APK sign-off |
