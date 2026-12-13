# Recorded-console audit and completion checklist

> Historical multi-version audit checklist. Earlier publication/internet
> restrictions and APK identities below describe their dated snapshots, not the
> current instruction. On 13 December the owner explicitly authorized internet
> access, repository push and a new APK pre-release with previous logs. See
> `verification-v1.8-preview.1.json` for current results and `TODO.engineering.md`
> for remaining device/provenance gates. Historical checkmarks are not new-APK passes.

Scope: finish the supplied-recording Android app in `/home/kali/gta6-prank`,
fix reproducible defects, rebuild and re-audit the APK. The owner now approves
git publication, but forbids searches/downloads; keep websites/deployment and
the deferred prank out of scope. Current candidate: v1.8/code 9. Updated evidence
and the final verdict belong in `AUDIT.md`.

Legend: `[x]` verified or explicitly dispositioned; `[ ]` outstanding.
`BLOCKED` means unavailable hardware, not a pass. `DEFERRED` requires user approval.
Every phase states its customer and acceptance criteria; IDs link findings/tests.

## 1. Fundamentals and scope
For the maintainer: understand the actual workspace, tools, source of truth, and limits before changing code. No dependencies.
- [x] F01 Read the prior checkpoint and inspect actual git status; preserve existing changes.
- [x] F02 Load Napkin and curate its recurring guidance; load Ponytail for small complete changes.
- [x] F03 Inspect applicable AGENTS instructions and active app entrypoints/callers.
- [x] F04 Inventory Linux/architecture, Node, Python, JDK, Gradle, Android SDK, Playwright, and device availability.
- [x] F05 Confirm only provided photo/video are allowed, landscape, transparent controls, no skip/toolbar.
- [x] F06 Confirm pending controls say exactly “Update in progress”; prank is deferred.
- [x] F07 Keep website servers/docs/deploy untouched; git publication alone is now approved, without searches or downloads.
- [x] F08 Record dependency audit and distinguish exploitable runtime issues from development-tool risks.
- [x] F09 Reconcile original FreeLLMAPI plan and current audit planner result/failure honestly.
- [x] F10 Record environment, skills/tools used, evidence commands, and remaining acceptance gates in final report.

## 2. Assets and visual truth
For the player: see the original artwork without replacement, crop, distortion, or overlays. Depends on phase 1; can run independently of lifecycle work.
- [x] A01 Compare supplied home JPEG bytes and dimensions with packaged photo.
- [x] A02 Compare supplied recording bytes, codec metadata, duration and dimensions with APK.
- [x] A03 Inspect supplied logo and compare launcher/browser icons; fix mismatches without inventing artwork.
- [x] A04 Verify full home screenshot pixel identity at 1280×751.
- [x] A05 Verify all six paused checkpoints against decoded recording frames at 1280×720.
- [x] A06 Verify navigation choice screenshots at 42/46/54 seconds.
- [x] A07 Confirm no older screen/stock artwork, Rickroll, skip button or player controls in active flow.
- [x] A08 Check scaled 800×360, 1280×720, 1920×1080 and tablet layouts for aspect ratio, bounds and alignment.
- [x] A09 Check portrait browser fallback, resize and fullscreen entry/exit without stretched controls.
- [x] A10 Check clean screenshots separately from visible keyboard-focus outlines.
- [ ] A11 BLOCKED: inspect physical display cutouts/system bars/gesture areas on Android.

## 3. Coordinates, interaction and accessibility
For touch/keyboard users: every supplied visible control has a named, aligned, predictable response. Depends on phases 1–2.
- [x] I01 Validate 49 unique, in-bounds, nonoverlapping source-pixel hit areas and action names.
- [x] I02 Test Play Game and the GTA tile; no duplicate fetch on rapid activation.
- [x] I03 Test every Continue and each Back path, including settings→finish→home.
- [x] I04 Test all three navigation choices and left/right wraparound.
- [x] I05 Test Finish Setup→Settings, then return and replay.
- [x] I06 Test every pending control and repeated “Update in progress” notification.
- [x] I07 Confirm recorded fullscreen control remains pending (not an unrequested new feature).
- [x] I08 Fix/test Escape and Backspace when a hotspot is focused.
- [x] I09 Test Enter/Space activation, tab order, focus visibility and held-key repeat.
- [x] I10 Test rapid Continue/arrows during seeking; no skipped checkpoints or overlapping operations.
- [x] I11 Verify rendered hit boxes equal scaled source rectangles and test boundary hit detection.
- [x] I12 Verify loading status, error alert/recovery naming, and notification live regions.
- [ ] I13 BLOCKED: TalkBack, physical controller, and compact-device target-size usability.

## 4. Core playback and lifecycle
For interrupted players: never autoplay in background, get stuck, skip a stop, or lose the ability to exit. Depends on phases 1–3.
- [x] L01 Keep native home/Play immediately available with zero video fetch before activation.
- [x] L02 Fetch bundled video once into a Blob; later seeks/replays reuse it unless recovery resets it.
- [x] L03 Verify natural playback stops at all six checkpoints, with source-accurate media times.
- [x] L04 Verify requestVideoFrameCallback and requestAnimationFrame fallback paths.
- [x] L05 Cancel initial fetch on backgrounding and ignore late completion.
- [x] L06 Pause/rewind safely during playback; no automatic resume on foreground.
- [x] L07 Handle backgrounding during seek and repeated background/foreground cycles.
- [x] L08 Give Android Back meaningful behavior while playing, loading, seeking, error and paused.
- [x] L09 Allow native Back at home to return “exit” instead of trapping the player.
- [x] L10 Guard stale media events and outstanding promises after cancellation/home recovery.
- [x] L11 Test repeated full runs/home returns, pause state and single cached Blob reuse.
- [x] L12 Ensure unmount aborts work/revokes object URLs and removes hooks/timers.
- [ ] L13 BLOCKED: physical Activity lifecycle/process recreation, WebView versions and actual audio behavior.

## 5. Failures and bounded recovery
For the player/support: all loading/decoding failures have bounded, usable recovery. Depends on phase 4.
- [x] E01 Retain watchdog until actual playback, not merely canplay.
- [x] E02 Test HTTP failure, empty media and corrupt/unsupported media.
- [x] E03 Test indefinitely pending fetch, body read, play promise, buffering and seek.
- [x] E04 Test unexpected AbortError and autoplay NotAllowedError without stranded state.
- [x] E05 Recovery aborts work, clears pending seek, revokes failed Blob and resets source/time.
- [x] E06 Retry fetches new bytes and successfully reaches navigation after failure.
- [x] E07 Error during playing/seeking clears busy state and does not expose wrong controls.
- [x] E08 Late canplay/playing/seeked/error events cannot replace recovered home or a newer operation.
- [ ] E09 BLOCKED: verify original large-play-symbol/Loading screenshot symptom on the user's installed Android.

## 6. Native wrapper, privacy and security
For offline users: only bundled assets load, inputs fail safely, and no private data leaves the APK. Depends on phase 1; native checks can run alongside UI work.
- [x] N01 Verify Android landscape, SDK/version/package identity and WebView settings.
- [x] N02 Remove obsolete external-navigation/embed assumptions; deny unapproved native requests/navigation.
- [x] N03 Review local origin scheme/port/path validation and traversal/missing assets.
- [x] N04 Test valid closed/open/suffix ranges and invalid/out-of-bounds ranges in production Java logic.
- [x] N05 Test limited response stream boundaries/skip/EOF and resource ownership (JVM tests + native code review; actual Android in N09).
- [x] N06 Confirm no network requests in native flows, no native service worker, no localhost requirement (packaged browser test + compiled manifest review).
- [x] N07 Review active storage behavior and blocked/corrupt localStorage handling.
- [x] N08 Review bundled/source secrets and scope any retained unused assets honestly.
- [ ] N09 BLOCKED: run actual Android WebResourceResponse/AssetManager and lifecycle hooks on device.
- [x] N10 Document debug signature/IP disclaimer; do not claim real GTA emulation or official affiliation.
- [x] N11 Run Android lintDebug; inspect and disposition all warnings rather than hiding them (0 errors, 8 warnings; AUDIT.md section 6).
- [x] N12 Verify Android 13+ predictive Back registration and the legacy Back fallback share the React-aware handler.

## 7. Reproducible checks and package
For future maintainers: checks operate on the finished artifact, not only source. Depends on completed fixes.
- [x] P01 Add reproducible packaged-APK regression test without adding runtime dependencies or a listening server.
- [x] P02 Demonstrate seven bugs fail on saved v1.3; demonstrate three queued-event failures on first v1.4 candidate.
- [x] P03 Build website and native production bundles successfully without regenerating deployed docs.
- [x] P04 Build updated local v1.6 APK with versionCode 7 and matching package/lock/UA metadata using installed tools offline.
- [x] P05 Verify APK ZIP integrity, v2 signature, signer compatibility, metadata and reproducible asset inventory.
- [x] P06 Verify every assets/www entry equals dist-app and provided asset hashes are unchanged.
- [x] P07 Verify downloadable APK equals Gradle output and no recursive APK is bundled.
- [x] P08 Run mouse/touch packaged flows, negative cases, fallback and visual checks after rebuild; include the natural-end checkpoint regression.
- [x] P09 Run git diff --check and ensure protected docs/unrelated user files were not altered.
- [x] P10 Confirm ports 5173/4173/4175/8765 stay closed.
- [x] P11 Record final APK SHA-256, evidence locations, results count and limitations.
- [x] P12 Owner approved commit/push on 10 December 2026; Pages regeneration, deployment and production signing remain separately deferred.
- [x] P13 Complete native security/renderer changes, correct unavailable BuildConfig use, and verify their presence in all compiled DEX files (not just classes.dex).
- [x] P14 Rerun 32 packaged checks, 55 artifact checks and 35 native assertions on the exact v1.5 APK; record lint 0 errors/8 warnings and unchanged signer.
- [x] P15 Use installed Vite and Gradle offline with SDK downloads disabled; no online search, dependency audit/install, or asset retrieval under the latest restriction.
- [x] P16 Reproduce missed frame, silent decoder stall, early/missing seek event, stale Back/frame callback and keyboard-focus bugs against saved v1.5; patch, rebuild and verify on v1.6.
- [x] P17 Repeat final exact-APK suite: 40/40 packaged checks, 56 artifact checks, 35 native assertions, lint 0 errors/8 reviewed warnings; a second 8/8 targeted race/seek/focus pass passed. Exact identity is `reviews/verification-v1.6.json`.

## 8. Final reconciliation loop
For the owner: receive a professional audit, not another unfinished checklist. Depends on all local checks above.
- [x] R01 Classify every earlier finding as fixed, verified, blocked or intentionally deferred.
- [x] R02 Fix the natural-end checkpoint race and repeat the full packaged suite; local checks are green.
- [x] R03 Curate Napkin with reusable cancellation/retry/Back/testing lessons (not a chronological bug dump).
- [x] R04 Complete this checklist with evidence references; keep unavailable hardware items unchecked.
- [x] R05 Write reviews/AUDIT.md with scope, architecture, findings, test matrix, artifact and release verdict.
- [x] R06 Answer only after local work and final audit finish; do not imply unavailable hardware passed.

## 9. v1.7 user-reported acceptance (11 December 2026)
- [x] U01 Play begins on the first clean source frame and stops before the setup fade; verify decoded presentation independently of application timing constants.
- [x] U02 Continue/Back seek directly between saved choices; compare every available navigation, text and subtitle frame with independent decoded RGBA fixtures.
- [x] U03 Persist navigation, text size, subtitle size and brightness through reload, Back/Continue, Retry and restart; report unreadable/unwritable storage without overwriting its bytes.
- [x] U04 Verify Continue/Back source-pixel hit areas against all text-size variants, including separate label/icon coordinate taps.
- [x] U05 Retry returns to the selected screen, Start from beginning returns to the photo, and late events from an old attempt cannot replace either state.
- [x] U06 Browser lifecycle hooks test app-switch pause/resume while retaining the saved decoded choice; this is not Activity/hardware validation.
- [x] U07 Keep home and video in one undistorted stage; test brightness as a real slider, its recorded thumb mask and reset behavior.
- [x] U08 Rebuild offline and run the final packaged suite, artifact, native, lint and v2 signature checks against the exact APK hash in `verification-v1.7.json`.
- [ ] U09 BLOCKED: install and cold-launch on physical Android; check app switch/process recreation, decoder/audio, cutouts/system bars/gesture edges and assistive technology.
- [ ] U10 NOT PROVIDED: this APK does not create/export recordings or shareable media URIs. Confirm the external app and intended media-sharing workflow before adding export support.

## 10. v1.8 startup, branding and profile acceptance (12 December 2026)
- [x] B01 Identify the confirmed local 7.549s PS5 startup and pin its original SHA-256 without downloads or re-encoding.
- [ ] B02 BLOCKED: confirm the owner's corrected approximately 101 KB Instagram / 11 KB GTA originals. Existing visually identified local originals are retained provisionally, with edge-connected checkerboard removal and real-alpha checks; their technical preservation does not prove they are the corrected intended pair.
- [x] B03 Proportionally contain the GTA wordmark in all 10 RGBA launcher/browser icons; reject RGB-only and alpha-only corruption.
- [x] B04 Preserve the user's exact Instagram URL; JVM-test the main-frame, gesture, nonredirect GET allowlist and block other destinations/schemes.
- [x] B05 Reproduce pending-transition loss and silent visible-pause recovery on the exact saved v1.7 APK before patching.
- [x] B06 Candidate 2 rebuilt offline with opening handoff/native initial-resume fixes; Sol2 repeated 22/22 packaged startup/Follow checks plus 6/6 opening regressions on its exact new hash. Natural completion, exactly-once handoff, cancellation, autoplay denial, stalls, lifecycle and recovery passed; normal-speed exposed range 2.000000–38.742198 seconds with zero out-of-window exposures. This is Chromium evidence, not Android execution.
- [x] B07 Follow keyboard activation and reserved-header geometry pass on candidate 2 at compact landscape, maximum text, storage warning and DPR 2; full packaged suite also passes fullscreen/asymmetric-safe-inset geometry without cropping source controls.
- [x] B08 Repeat all 67/67 packaged console flows, independent frame/pixel comparisons, accurate source-coordinate taps and lifecycle regressions on candidate 2. Parent normal-speed exposed range 2.000000–38.759414 seconds; 1,206 exposed samples, zero out-of-window exposures, no timestamp-range filtering.
- [x] B09 Candidate 2 SHA `e314fada7bdebe77f125434000bf17f00437340a266518960a27831e89335527`: 95/95 artifact, 49/49 independent RGBA, 55/55 JVM, 14/14 native source, 33/33 all-DEX token and 8/8 compiled manifest checks; lint 0 errors/3 reviewed warnings, valid v2 signature and unchanged signer. Current public, Gradle and immutable test APKs match; candidate 1 totals remain historical only.
- [x] B10 Kimi and both Sol agents executed new exact-APK audits and found no locally fixable technical failures in their scopes. All three explicitly withhold release acceptance for B02/B11. Gemini's earlier extra bug review/quota failure is historical, not a fourth final audit; user closed it without further retries.
- [ ] B11 BLOCKED: install on Android and verify cold launch, decoder/audio, actual intents/missing handler, app switch/process recreation, OEM launcher masking, cutouts and TalkBack.
- [x] B12 Reconcile report counts and artifact hashes, confirm app/source inputs did not change after build, inspect new packaged screenshots, and repeat diff/credential checks. Keep the APK labeled candidate and publication paused while B02/B11 remain open; no deployed docs or web servers touched.

## 11. Owner-requested second audit and Git review
- [x] D01 Pin the unchanged candidate APK and all active source/test inputs before a fresh second audit; use the same three approved agents with rotated Sol scopes.
- [ ] D02 Sol1 independently reruns the complete console suite and reviews playback/settings/cancellation code for missed defects. Second-round probe reproduced SOL1-R2-CANCELLED-RESUME-TARGET on candidate 2; minimal source fix and a new failing-before packaged regression are required before a replacement build.
- [ ] D03 Sol2 reviews tracked/untracked prospective Git changes, Startup/App integration and the full 22-check startup/Follow suite.
- [x] D04 Kimi freshly repeated 95/95 artifact, 55/55 JVM, 18/18 source/security/inset, 34/34 all-DEX token and 8/8 compiled-manifest checks plus signature on candidate 2. These are historical scoped passes only: the independently found app-state bug supersedes candidate 2; new candidate checks are required.
- [x] D05 Audit local Git metadata, ignore rules, credentials in remote configuration and object integrity without fetch/reset/prune. All 375 normal loose objects pass independent header/size/SHA-1 checks; all 362 reachable objects are present; 750 hidden `.l2s` sidecars are byte-identical copies/aliases, not missing history. Preserve sidecars and dangling objects. Main/locally cached origin agree; the working tree is not clean and no changes are staged/published.
- [ ] D06 Reconcile the second-round reports, fix/retest any real findings, and record the final Git/source/publication limits without treating the remote-tracking cache as a fresh GitHub check.
- [x] D07 Fix stale resume targets after an explicit Back/recovery seek, prove the new regression fails on candidate 2 and passes on candidate 3, then repeat full console/startup/artifact/native checks and all three final reviews. Done: 68/68 console, 22/22 startup, 95/95 artifact, 55/55 JVM, 18 source, 4 interplay, 34 DEX-token, 8 manifest, 49/49 independent branding, lint 0 errors; all three technical verdicts PASS within reviewed scope, preview only. Original capped Sol sessions were replaced by fresh sessions of the same model/roles; provider failure was never treated as an audit pass.

## 12. Cropped forward/reverse video clarification

The completed still-based checks above remain historical. They do not validate
the owner's ten cropped Lodak uploads or a reverse UI-text-size transition.
Publication is paused; this round uses exactly two GPT-6.1 Sol/Xingchi agents,
superseding the earlier three-auditor/model requirement for the new work.

- [x] T01 Retrieve all nine below-limit user-supplied Lodak clips and recover the 28 MB second-loading clip from the user's existing local Telegram gallery export. Keep the size-limited remote container distinction explicit; no new credentials/dependencies or Lodak writes.
- [x] T02 Visually identify all ten clip roles, endpoints, forward/reverse direction and caption mapping; preserve the nine exact Lodak originals and the local export bytes; keep private IDs/captions outside the repository.
- [x] T03 Derive all three missing UI-text-size reverse clips locally; decode/compare all 105/91/76 source frames in reverse order, preserve VFR durations, and retain a no-install preparation method. Reverses are video-only; audio policy review remains part of integration.
- [ ] T04 Integrate only the requested directional transitions into the existing offline player. Preserve original geometry, persisted preferences, synchronous still cover, cancellation, Retry, keyboard/touch and app-switch handling.
- [ ] T05 Prove the new directional-playback regression fails on saved candidate 3, then passes against the new packaged APK; verify actual source-frame order rather than only changed labels or timestamps.
- [ ] T06 Rebuild offline, pin the new exact APK/source hashes, and rerun full applicable console/startup/artifact/native/branding/lint/signature checks. Both current agents review their final scopes; no old verdict is inherited.
- [ ] T07 Reconcile the repository's downloads/checksums/audit status with that final identity, review the frozen staged snapshot, then resume the already-approved commit/push and marked preview release. Do not deploy Pages or imply physical-device acceptance.
