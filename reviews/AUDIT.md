# GTA 6 recorded-console APK — engineering audit

**Audit history began:** 10 December 2026

**Latest integration update:** 13 December 2026 (built transition APK; current exact-APK verification in section 15)

**Current compiled build:** v1.8 / Android versionCode 9; 56,870,664 bytes, SHA-256 `5aac62342c96477cf52608b0d0cd606405761e9d2a915445d2926875c1697cec`

**Historical audited candidate:** v1.5 / Android versionCode 6

**Workspace:** `/home/kali/gta6-prank`

**Scope owner:** the supplied-photo/video interface, not a real game emulator

**Publication status:** the owner explicitly authorized repository push and a new
APK pre-release with previous logs. The public APK is the new transition build,
not candidate 3. Fresh artifact verification passed 169 checks, native JVM passed
35+29 assertions, and offline lint found 0 errors/3 warnings. Packaged browser
outcomes are recorded in `verification-v1.8-preview.1.json`; no historical pass is
transferred. Physical Android acceptance and redistribution rights are not established.

## Executive finding

Section 15 records the built transition APK and its fresh verification. Section
14 preserves the earlier transition-source checkpoint, canonical Small-text frame,
cancellation/rollback corrections, sampler coverage and replacement startup input.
The fresh focused browser preview passed 31/31 on its identified source snapshot;
an earlier edge run retains an unresolved intermittent keyboard failure. Neither
those previews nor the startup-input checks verify a replacement APK.

The historical v1.8 candidate 2 identity, complete executed software checks and three
independent technical audit verdicts are recorded in section 12. They establish
what passed the then-existing checks, not that later probes cannot find bugs.
Section 13 records the second audit's reproduced cancellation/resume defect,
which supersedes candidate 2. Logo-source identity and Android hardware gates
also remain unapproved.

The owner's later cropped-video clarification supersedes the still-only choice
direction, not the original-artwork, offline, lifecycle or transparency guards.
The three earlier candidate-3 signoffs and DeepSeek repository review remain
historical evidence.
Do not count a historical pass as execution on the current transition build.

The v1.7 corrections and their exact verification are recorded in section 11;
the later startup, branding and Follow checks are in sections 12–13. None of
those historical results establishes the new transition flow or verifies an APK
containing the replacement startup.

The historical v1.6 app-only pass built offline and verified **40/40 packaged
checks, 56/56 artifact checks, 35/35 native assertions**, and **0 lint errors / 8
reviewed warnings**. Those numbers are retained for the old artifact only. The
historical v1.7 result is in section 11 and `verification-v1.7.json`. The app remains
the supplied-photo/recording interface; no real game functionality or prank
payoff is claimed. No online searches or downloads were performed.

The earlier v1.4 audit is retained below for the playback-fix history:

The previous response stopped at a checklist and left concrete defects unfixed.
This pass resumed that work, saved the old v1.3 APK, reproduced seven failures
against that artifact and three later event-order failures against the first
v1.4 candidate, fixed their causes, corrected the launcher logo, hardened
the offline wrapper, and added repeatable packaged-app checks. A successful build
or screenshot comparison is not treated as proof of Android device behavior.

This is an unofficial fan-made prank interface. It does **not** emulate or run
GTA VI. The later prank payoff remains explicitly deferred. No alternative
footage, new settings artwork, skip button, or player toolbar was introduced.

The full acceptance checklist is [`TODO.audit.md`](TODO.audit.md). Its hardware
items remain unchecked rather than being misrepresented as passes.

## 1. Historical baseline and constraints

### What existed when work resumed

- React 18 / Vite 6 interface mounted by `src/App.jsx` and `src/main.jsx`.
- `OpeningScreen.jsx` rendered the original home JPEG, then the original video.
- Local v1.3 APK, code 4; changes were not published. The saved baseline is
  `/tmp/opencode/gta6-v1.3-before-audit.apk`.
- Baseline SHA-256:
  `da8d50015859cce4216372288e03f98ac4f522cc2a6b471150bb3267a2b0f0fa`.
- Existing user changes included older screens, local skills, review files and
  project runbook. They were not reset or deleted.

### Rules carried through the audit

1. Home must use the original 1280×751 Lodak photo, not the video's different home.
2. Setup/playback must use the supplied approximately 82.416-second 1280×720 clip.
3. Controls must be transparent source-pixel hit areas; preserve aspect ratios.
4. Pending settings/actions must respond with **Update in progress**.
5. Native orientation is landscape. No skip opening or separate player tools.
6. The APK must be self-contained; no localhost server, Telegram, deployed site
   or third-party playback is required at runtime.
7. Do not restore the deferred payoff, regenerate deployed `docs/`, deploy or
   introduce production signing without approval. Repository publication is
   allowed under the owner's later direction.
8. Finish local fixes and audit before responding. Do not claim hardware tests
   that this environment cannot perform.
9. Latest owner direction: publishing is allowed, but network searching and
   downloads are prohibited. Use local files/tools/caches only; do not fetch,
   pull, install dependencies, run online audits, or retrieve source assets.

## 2. Historical audit environment, tools, and skills

| Area | Available / used | Boundary |
| --- | --- | --- |
| Host | Kali/Linux userspace, ARM64, Android-derived Linux kernel | Not an attached test device |
| Source tools | File read/search/patch, non-destructive git inspection | No user changes discarded |
| Runtime/build | Node 24.21.0, npm, Python 3.14, Pillow 13.0 | No new app dependencies |
| Bundled UI build | Installed React 18.3.1 and Vite 6.4.6 | APK assets only in the completion pass; no website build/server |
| Android build | Temurin JDK 17.0.21+9, installed Gradle 8.10.2, SDK/build-tools 35, ARM64 aapt2 override | `--offline -Pandroid.builder.sdkDownload=false`; debug candidate, not a store release |
| Browser checks | Existing external Playwright installation at `/home/kali/website-audit/package.json`, headless Chromium | Not Android WebView or its hardware decoder |
| Images/media | Pillow pixel comparisons, browser video decode, original MP4 header inspection | ffmpeg/ffprobe unavailable; no re-encoding |
| Native logic checks | Host-JVM compilation of production AssetRange class and assert-based tests | Does not execute Android AssetManager |
| Artifact checks | ZIP/hash inspection, aapt2 badging/xmltree, apksigner | Installation still untested |
| Skills used | Napkin, Ponytail, Free Todo Planner, DeepSeek independent review | No new provider credentials needed |
| Other available skills | OpenCode configuration and issue-report workflows | Not applicable to this app audit |
| Independent planning/review | FreeLLMAPI attempted; HTTP 502; DeepSeek review completed | DeepSeek found and helped reproduce the natural-end race; findings were fixed and rerun |
| Device access | No usable compatible adb/emulator available; SDK adb is x86-64 on an ARM64 host | Physical verification blocked |

Napkin is a curated recurring-guidance runbook at `.claude/napkin.md`, not a
chronological bug diary. New rules cover cancellation, retry, Back, the supplied
logo, packaged evidence, and the difference between simulations and real devices.
The FreeLLMAPI fallback and reconciliation are in `TODO.audit.free.md`; the earlier
product-plan reconciliation is in `TODO.free.md`.

## 3. Historical architecture and exact behavior

### Artwork and controls

| Paused scene | Source | Time | Hit areas | Functional actions |
| --- | --- | ---: | ---: | --- |
| Home | Original JPEG, 1280×751 | 0 | 11 | Play Game / GTA tile |
| Navigation | Original video, 1280×720 | 42 | 3 | Previous/next choice, Continue |
| UI text | Original video | 58 | 4 | Continue, Back; choices pending |
| Subtitles | Original video | 62 | 4 | Continue, Back; choices pending |
| Brightness | Original video | 70 | 5 | Continue, Back; adjustment pending |
| Finish setup | Original video | 78 | 3 | Settings, Continue, Back |
| Control scheme | Original video | 82.3 | 19 | Back; remaining settings pending |
| **Total** | | | **49** | No overlapping source rectangles |

Navigation choices use the three existing frames at 42, 46 and 54 seconds. Their
left/right selection wraps without adding replacement labels. The home photo and
video are letterboxed separately, never stretched into each other's aspect ratio.

The original tall logo is stored as `public/gta6-logo.jpg`. A centered square crop
of that source, without repainting or replacement art, generates five browser/
Apple icons and five Android density icons using `scripts/make-icons.py`.

### Playback state and lifecycle

- **Paused:** show source artwork and its transparent controls. Native home does
  not fetch the recording until the player activates Play or the GTA tile.
- **Playing:** fetch the local recording into a Blob once, then play it. A frame
  callback tracks the next checkpoint; requestAnimationFrame is the fallback.
- **Seeking:** hide controls until the matching target frame has decoded. Ignore
  mismatched/stale seeked events. Same-time, ready frames need not wait for events.
- **Error:** abort outstanding work, stop playback, clear busy state, and expose
  Return home. Recovery revokes failed media and clears its source before retry.
- Fetch/body/play/buffering and seek stalls are bounded by a 20-second watchdog.
  **canplay alone does not cancel that watchdog.**
- Synchronous state refs prevent same-task rapid taps from starting another
  operation before React has rendered the first state change.
- Backgrounding cancels loading or restores the active checkpoint. Foregrounding
  does not automatically resume. The Java Activity also invokes the pause hook.
- Back while busy cancels to the current checkpoint; paused Back moves to the
  previous checkpoint; error Back recovers home; home Back returns **exit**.
- Escape/Backspace work on focused buttons. Enter/Space retain normal button
  activation; editable inputs and held-key repeats are not hijacked.

### Native/offline boundary

The Android activity serves packaged `assets/www` files at
`https://appassets.androidplatform.net`. There is **no listening asset server**.
The native manifest now requests no device/network permissions. Requests and
navigation outside the exact HTTPS host/port are rejected. File/content access
and mixed content remain disabled. No JavaScript-to-native privileged bridge was
added; the small native→JS Back/pause hooks return state or stop playback only.

Byte-range handling uses the production, JVM-tested `AssetRange` helper. Closed,
open-ended and suffix ranges are accepted; unsupported, malformed, or
unsatisfiable ranges return 416 rather than being silently clamped. Streams cap
reads/skips to the promised response length and transfer descriptor ownership
to the successful response. Compressed assets can fall back to full responses.

The minimal web service worker is not registered in native mode. The website's
installability does not imply the same offline guarantee as the bundled APK.

## 4. Findings and corrections

| ID | Severity | Finding / previous omission | Correction and acceptance evidence |
| --- | --- | --- | --- |
| B01 | High | Background during initial fetch tried seeking before metadata, did not abort, and allowed later play | Abort/invalidate operation, restore photo home; delayed-fetch and visibility regression |
| B02 | High | Android Back trapped home and did nothing during loading/playback | Explicit handled/exit contract and busy/error recovery; Back matrix and exact Java response check |
| B03 | Medium | Key handler ignored Escape/Backspace on focused buttons | Process Back keys before button default activation; focused-button regression |
| B04 | High | Unexpected AbortError returned with playing/loading state stranded | Recover usable checkpoint; ignore only intentionally aborted/superseded operations |
| B05 | High | canplay cleared buffering before play actually began, disabling timeout | Clear busy only on playing; nonresolving-play watchdog regression |
| B06 | High | Retry reused a failed cached Blob indefinitely | Revoke/reset failed source and fetch fresh bytes; error→home→navigation regression |
| B07 | High | Late promises/events and rapid taps could race state transitions | AbortController identity, state refs, matched seek targets, media-state validation for queued playing/error/ended, late-event and triple-click tests |
| B08 | Medium | Existing icons used a VI-only substitute instead of the supplied GTA wordmark logo | Derive all 10 icons from original photo 7; compare generated and packaged launcher pixels |
| B09 | Medium | Native wrapper still permitted unrelated external navigation and requested network permission | Exact bundled-origin policy, remove obsolete embed/download paths and Internet permission |
| B10 | Medium | Native ranges silently clamped invalid requests; stream contract and cleanup edge cases untested | Validated single-range parser, 416 errors, explicit stream ownership and 35 host-JVM assertions |
| B11 | Medium | Native pause froze WebView timers while React cancellation had not necessarily run | Notify React without explicit `pauseTimers`; actual WebView callback/timer delivery remains a device gate |
| B12 | Low | Previous tests lived only under /tmp and package checks missed manifest/icon/inventory details | Repository scripts, compiled metadata/icon checks and exact inventory comparison |
| B13 | Low | GitHub Pages hidden marker in dist-app did not appear in Android's asset inventory | Omit native-only redundant .nojekyll before packaging; enforce exact bundle equality |
| B14 | High | Natural video end could emit `pause` before `ended`, causing the final frame callback to be missed and leaving the flow at Finish setup | Natural-end detection now accepts ended/duration-near-end state before suspension; three pause/ended ordering regressions pass |
| B15 | Medium | Follow-up native hardening was not built; `BuildConfig.DEBUG` failed compilation because BuildConfig generation is disabled | Use the installed application's debuggable flag; verify the built DEX contains the new settings/renderer callback and manifest blocks cleartext |
| B16 | Low | Old and updated candidates shared version 1.4/code 5; build commands could download tools | v1.5/code 6 across package/lock/Gradle/UA and tests; installed Vite invocation, Gradle offline and SDK downloads disabled |
| B17 | High | `requestVideoFrameCallback` could be lost and playback ended before the next checkpoint; no independent poll noticed | A media-time poll complements frame callbacks; full flow with deliberately missing callbacks reaches every exact checkpoint |
| B18 | High | Decoder could stall without emitting `waiting`/`stalled`, leaving playback indefinite | Independent progress watchdog fails safely after 20 seconds; silent-stall/return-home/retry regression |
| B19 | High | `seeked` before decoded data exposed controls too early, while a missing completion event stranded the seek | `readyState >= 2` and target-time validation; independent completion poll; both early and missing event regressions |
| B20 | Medium | A late frame callback could race synchronous Back and mark the wrong checkpoint | Frame callback validates scene, operation identity and abort state before changing screens; reproduction fails on v1.5, passes on v1.6 |
| B21 | Medium | Keyboard focus was lost after scene/option changes and error recovery | Keyboard-origin focus restoration for primary/back/error controls and preservation of the selected navigation arrow; focus regressions |
| B22 | Medium | Android fullscreen cleanup could call into a destroyed WebView and left attached views during Activity destruction | Null-safe fullscreen restoration; exit fullscreen and detach WebView before destroy; static/compiled check (physical execution blocked) |

The earlier home-photo correction and native Blob-loading workaround were retained,
not reverted. Their original physical-Android symptom is **not** declared resolved
on a phone merely because the browser suite succeeds.

## 5. Verification method and audit loop

1. Saved the old v1.3 artifact before rebuilding.
2. Added seven targeted packaged regressions. All seven failed on that old APK
   for the specific intended reasons; output and state were retained.
3. Fixed production behavior, rebuilt, and ran the expanded suite.
4. Investigated test failures rather than weakening app behavior to hide them:
   - setting playbackRate before a new source resets it; tests now also set
     defaultPlaybackRate when accelerating;
   - CSS-corner/half-pixel viewport hit tests now check edge centers one pixel
     inside, while geometry still checks the full rectangle within one pixel;
   - a synthetic seeked-event suppressor was incorrectly blocking the recovery
     event too; visibility is now triggered in the actual seek task;
   - Chromium cannot resize a fullscreen OS window through setViewportSize;
     normal viewport resize and fullscreen entry/exit are tested separately.
5. Repeated targeted checks and the complete suite on the rebuilt artifact.
   A further source-review pass found that stale playing/error/ended events could
   still disable a new watchdog or force a false error. Three focused tests
   reproduced those failures on the first v1.4 candidate; event handlers now
   validate current paused/error/ended media facts before acting. These checks
   remain in the final suite instead of treating the first green run as final.
6. Verified the signature, compiled manifest, supplied assets, icon derivation,
   exact bundle inventory, closed local ports, and source diff hygiene.
7. Independent DeepSeek review reproduced the intermittent final-checkpoint race;
   the production fix and three event-order regressions were rerun in the final
   32-check packaged suite.

Tests read APK ZIP contents and fulfill requests in memory. No HTTP listener is
started. Failure injection is confined to test contexts; production has no test
flags, bypass controls, or extra toolbar.

### Final evidence table

The current v1.5 packaged suite completed **32/32** checks at
`/tmp/opencode/gta6-v1.5-audit.4FzPFC/packaged`. It retains the natural-end
regression in three event-order variants, all control/visual checks, injected
failure/retry tests, and unaccelerated first-checkpoint playback. The previous
v1.4 evidence at `/tmp/opencode/gta6-v1.4-deepseek-final-3` is historical: that
independent DeepSeek audit prompted the natural-end fix, but no external audit
was requested or run again in the offline completion pass.
The authoritative scripts are:

```sh
node scripts/check-recording.mjs
bash scripts/check-native.sh
python3 scripts/check-artifact.py
node scripts/check-apk.mjs
npm run apk
JAVA_HOME=/opt/tools/jdk-17.0.21+9 /opt/tools/sdk/build-tools/35.0.0/apksigner verify --verbose --print-certs public/ps5-emulator.apk
git diff --check
```

Playwright is an existing external build-host dependency; override
`PLAYWRIGHT_MODULE` if its host location differs. `APK_PATH`, `AUDIT_OUT`,
`AUDIT_GROUP` and `AUDIT_FILTER` select saved artifacts/evidence/subsets.
`AAPT2_BIN` and `JAVA_HOME` make native artifact checks portable between hosts.

## 6. Security, privacy and product limitations

- The earlier v1.4 npm audit reported **zero known vulnerabilities**. It was not
  rerun for v1.5 because the latest owner instruction forbids online queries;
  dependency versions are unchanged. This is not a current online security scan
  or proof of absence of all vulnerabilities.
- Active bundled JavaScript was scanned for common API/bot credential patterns.
  No newly supplied provider key was needed, used, added to files or bundled.
- Runtime state is local browser storage with caught blocked/corrupt-storage
  errors. No analytics, telemetry, remote media, accounts, or backend were added.
  Existing Android `allowBackup=true` is unchanged: OS-managed backup of ordinary
  settings is outside the in-app network test, not a claim of encrypted/private storage.
- Artwork remains extractable from an offline APK. Obfuscation/encryption was not
  requested and would not provide credible DRM or copyright authorization.
- The supplied assets resemble proprietary Rockstar/Sony material. The README
  identifies the project as unofficial and not real emulation. Redistribution,
  trademark permission and legal clearance are **not** established by this audit.
- The video Blob buffers about 11 MB, plus decoder overhead. Low-memory Android
  devices require hardware testing; larger footage would justify streaming.
- The package is debuggable and signed with an Android debug key. It is suitable
  as a local testing candidate, not a production/store signing result.
- SDK min 24/target 35 and no native ABIs do not guarantee every vendor WebView's
  H.264, lifecycle, immersive navigation or predictive-Back behavior.
- Pixel-accurate source controls can be smaller than accessibility guidelines on
  compact screens. They were not silently enlarged into overlapping targets.
  Physical controller mapping is not implemented or promised by this touch/
  keyboard interface; merely observing a gamepad connection is not input support.
- Existing unused screen components and a derived old poster remain preserved;
  they are not mounted in the active bundle. No unrelated cleanup was performed.
- Gradle's existing experimental aapt2 override and deprecated Android API warning
  remain documented build warnings, not hidden as clean-room release validation.
- v1.5 explicitly blocks cleartext, disables file-URL access/popups, gates WebView
  debugging on the package's debuggable flag, and detaches/destroys a lost renderer
  before closing the Activity. Source/DEX inspection is not runtime proof that a
  physical WebView renderer crash recovers correctly.

### Android lint disposition

`lintDebug` completed successfully. The XML report contains **0 errors and 8
warnings**, all reviewed; no lint rule was suppressed to obtain that result.
Reports are under `android/app/build/reports/lint-results-debug.{xml,html}`.

| Warning | Count | Disposition |
| --- | ---: | --- |
| OldTargetApi | 1 | Existing target 35 retained; raising platform behavior/SDK without matching hardware tests is deferred, not called production-current |
| UnusedAttribute | 1 | `enableOnBackInvokedCallback` is ignored below API 33; retained for Android 13+ predictive Back, with legacy fallback below it |
| DiscouragedApi: fixed orientation | 1 | Intentional: landscape is an explicit owner requirement; letterboxing is validated |
| IconLauncherShape | 5 | Intentional source-preserving black-square logo at five densities; adaptive/silhouette redesign would change the supplied artwork and is not silently substituted |

Re-run from the project root with
`JAVA_HOME=/opt/tools/jdk-17.0.21+9 /opt/tools/gradle-8.10.2/bin/gradle --offline --no-daemon -Pandroid.builder.sdkDownload=false -p android lintDebug`.

## 7. Remaining acceptance gates

| Gate | Why this environment cannot close it | Required acceptance |
| --- | --- | --- |
| Actual installed loading symptom | No runnable compatible Android test connection/emulator | Cold-start APK offline, Play without giant native play overlay or indefinite Loading |
| Activity pause/resume/process death | Browser visibility injection does not execute Activity/WebView scheduling | Home/app switch during fetch/play/seek; return paused and usable, audio stopped; cold process recreation opens home safely |
| AssetManager/WebResourceResponse | JVM helper tests cannot instantiate Android services | Full local fetch and valid/malformed ranges through actual native loader |
| Device layout/system UI | No cutout/gesture/navigation-bar hardware | Both landscape directions, fullscreen/Back, no clipped controls on representative devices |
| Accessibility/controller | No TalkBack or physical pad | Announcements, focus order, compact target usability, supported input expectations |
| Low-memory/vendor decoders/renderer loss | Desktop Chromium is a different runtime | Older/small Android device and at least one current vendor WebView; verify playback/audio, retry and renderer-loss Activity closure |
| Production distribution/deployment | Needs separate approval and owner-managed signing | Release key, legal/product approval and device sign-off; git publication alone does not approve distribution or Pages regeneration |

These are not unchecked local coding tasks hidden behind an “all done” label.
They are explicit boundaries of the available execution environment. At audit
completion no commit, push, deployed-docs regeneration or publication had occurred.
The owner subsequently approved committing and pushing the audited changes: v1.5
was published on 10 December 2026, and the repeated v1.6 verification on
11 December 2026 authorizes publishing that build. That approval does not include
Pages regeneration, deployment, or production signing.

## 8. Historical audited artifact identity (v1.6)

| Field | Value |
| --- | --- |
| Local APK | `public/ps5-emulator.apk` |
| Gradle output | `android/app/build/outputs/apk/debug/app-debug.apk` (identical bytes) |
| Application ID | `com.v4time.ps5emulator` |
| Version | **1.6**, code **7**, UA `GTA6EmulatorApp/1.6` |
| Size | 11,730,029 bytes |
| Bundled web inventory | 18 files, exactly equal to `dist-app` |
| SHA-256 | `df924f63f47ca08826c143370f668d53a5b37c7d837d79277d5b316af5bda9da` |
| Signature | v2 valid, one RSA-2048 Android debug signer; same certificate as published v1.5/v1.4 and saved v1.3 |
| Signer certificate SHA-256 | `c32eab9666db3cd9c2ae98e6932f04ed082d989b73a13e8dfd20d864e1326f51` |
| Permissions | None in compiled manifest |
| Publication | v1.5 published as `ec00790`; v1.6 prepared for publication on 11 December 2026. Pages deployment and production signing remain deferred |

Historical published v1.5 identity: version 1.5 / code 6, 11,670,064 bytes,
SHA-256 `e270fb4e2210a14f84fe9f01da15f6724308a02529ef57a2fe4c60818aa093ad`.

Unchanged supplied-asset SHA-256 values:

```text
home   6a35c07196bd6207b6613c0aeace849631aeebbc6b1d784d65896049529b2809
logo   604f78c85fa13763f7fbd214e246fc58c1b77861d1bee760cafe1bd73273e33e
video  b4d3e88d8e1e358a8ac19fdca6aaa018a5a21139bf10044b5401586d615e7848
```

## 9. App-only v1.5 completion

The earlier follow-up drifted into CI/contributor/security-document housekeeping
without delivering a rebuilt APK. Those abandoned additions were removed; no
website was started, built, regenerated, or deployed in the completion pass.
`docs/` remains the older deployment and is intentionally untouched. The pinned
Gradle wrapper files are retained as Android build tooling and match the wrapper
embedded in the installed Gradle 8.10.2 distribution; the offline build does not
invoke the wrapper or download a distribution.

| Evidence | Result / location |
| --- | --- |
| Offline APK build | `build.log` in `/tmp/opencode/gta6-v1.5-audit.4FzPFC` |
| Packaged app | **32/32**; `packaged/results.json`, hash matches section 8 |
| Artifact checks | **55/55**; `artifact.json`, includes source hashes, compiled version/DEX, cleartext manifest and offline build settings |
| Native ranges/stream | **35/35**; `native.log` |
| Hit-area geometry | **49** in-bounds, nonoverlapping controls; `coordinates.log` |
| Signature | v2 valid, unchanged certificate; `signature.log` |
| Android lint | **0 errors, 8 warnings**; `lint-summary.json` and local Android XML report |
| Baseline comparison | Original UI/assets identical; compiled native additions absent from old APK and present in new APK; `baseline-comparison.log` |

The initial comparison incorrectly assumed all app code was in `classes.dex`;
it is in `classes2.dex`. That assertion failed and was corrected to inspect
**every DEX file**, rather than misreporting an unchanged app. The permanent
artifact checker now covers that case.

Previous-turn failures are not hidden: the first native build failed on the
missing `BuildConfig`, the new manifest assertion used an incorrect resource ID,
and a five-minute command timeout interrupted an earlier full browser run.
Those issues were corrected; the v1.5 offline build, manifest check and complete
32-check suite above passed. No online dependency audit/comparison, new assets,
external model review, or device-test download was performed under the latest
network restriction. Only approved git publication uses the network.

For portability, a compact current verification record is committed at
[`verification-v1.5.json`](verification-v1.5.json); full screenshots/logs remain
local. The installed app is still a supplied-photo/recording prank interface,
not GTA VI emulation. Unimplemented menus still say **Update in progress**;
the deferred ending and physical-device acceptance are not claimed complete.

## 10. Repeated v1.6 bug-fix and recheck loop

### Reproduced failures against the saved v1.5 APK

`/tmp/opencode/gta6-v1.6-audit.KKW0pt/v1.5-baseline.apk` is byte-identical to
the published v1.5 file, SHA-256
`e270fb4e2210a14f84fe9f01da15f6724308a02529ef57a2fe4c60818aa093ad`.
Before fixing production code, targeted regressions exposed:

| Bug | v1.5 result | v1.6 correction and later verification |
| --- | --- | --- |
| Lost video-frame callbacks skip checkpoints / finish at the end in error | Fail | Poll media time independently, reject stale operations; all six setup checkpoints pass with frame callbacks suppressed |
| Silent decoder stall without waiting events | Fail (test demonstrated `playing` indefinitely) | Progress watchdog bounds it and exposes usable Return home/retry |
| Back during playback races a pending frame callback | Fail | Validate callback's scene and exact play operation after Back/abort |
| Seeked event before decoded data exposes the scene | Fail; `readyState=1` and target time still showed paused controls | Require decoded data (`readyState >= 2`) and matching target |
| Omitted `seeked`/`loadeddata`/`canplay` strands completed seek | Fail | Poll current media facts and complete only at target/decoded readiness |
| Keyboard focus lost after Continue, Back or arrow selection | Fail | Restore focus to the primary action/recovery button and retain selected navigation arrow |

The focused regression batch passed **7/7** after the first fix. An expanded
full run then uncovered a test-fixture interaction with the natural-end `pause`
event; the fixture was corrected to suppress only the fallback poll during
that one ordering test, and all three natural-end orderings passed afterward.
A second pass found the missing-seek-completion case and keyboard arrow focus;
each was fixed and rechecked. On final v1.6 APK:

- Full packaged suite: **40/40** at
  `/tmp/opencode/gta6-v1.6-audit.KKW0pt/final-full/results.json`.
- New audit regressions repeated: **8/8** at
  `/tmp/opencode/gta6-v1.6-audit.KKW0pt/final-audit-repeat/results.json`.
- Complete suite repeated on 11 December 2026: **40/40** at
  `/tmp/opencode/gta6-verify-20261211-020042/full/results.json`, same SHA-256.
- Artifact: **56/56**, report at `/tmp/opencode/gta6-v1.6-audit.KKW0pt/artifact.json`.
- Source coordinate validation: **49** named/in-bounds/non-overlapping controls.
- Native byte-range and bounded-stream checks: **35/35**.
- Android lint: **0 errors, 8 reviewed warnings**; counts derived from the XML report.
- Signature is valid v2 with the same debug certificate as v1.5, permitting update.
- Original supplied home image, logo and video hashes are unchanged; `docs/` was
  not rebuilt and no site server was started.

An initially incorrect APK comparison inspected only `classes.dex`; the native
Activity resides in `classes2.dex`. The check was changed to inspect every DEX
file. The first expanded suite then failed its pause-ordering assertion because
the new fallback poll made the synthetic pause unobservable; this was a fixture
issue, not a user-flow failure, and all three genuine event-order tests passed
on rerun. Full details (including failed first runs) remain in the local audit
directory above. Physical Android tests remain blocked by the unavailable
compatible device/emulator; native renderer recovery and actual WebView event
delivery must not be represented as hardware-verified.

## 11. v1.7 user-reported bug fixes

### Root causes

The previous 40/40 v1.6 test suite passed checks for the old behavior: it did not
reject playback from timestamp zero, treated text/subtitle/brightness controls
as pending behavior, and checked setup only at its final paused checkpoint. It
did not inspect intermediate frames after Continue. The user's reports therefore
identified real gaps that those historical results could not rule out.

The supplied MP4 is bundled application artwork. The app does not capture or
export a recording and contains no public `content://` URI, MediaStore entry or
share action. The reproduced app-switch error was a lifecycle/frame-recovery
defect; this is distinct from another app attempting to open a nonexistent
exported recording. No cross-app recording-export feature is claimed.

### Corrections implemented

- Play seeks to **2.0s**, after the recorded home transition. The montage stops
  at **38.8s**, before the setup fade. Continue and Back decode the selected
  frames directly instead of playing recorded changes to other options.
- A captured decoded still covers seeks and the first playback handoff. The
  supplied home image is fitted inside the same 16:9 stage as the video, so the
  stage does not move/resize on Play and neither source is stretched or cropped.
- Navigation, four text sizes and four subtitle sizes select supported recorded
  frames and persist. Brightness is a real 0–30 slider that filters the artwork;
  Restore Default changes brightness only. The unchanged video is baked artwork:
  its own labels cannot reflow and missing gameplay dialogue/captions cannot be
  created. The app does not claim that GTA settings are applied to a game engine.
- Continue/Back rectangles vary by selected text-size frame and were checked at
  actual label/icon coordinates. Escape/Backspace still work when the range
  slider is focused.
- Error UI provides working **Retry playback** at the saved scene and **Start
  from beginning** at the supplied photo, retaining preferences. Invalid or
  unsupported storage and write failure display a session-only warning; corrupt
  saved bytes are not silently replaced.
- Pause/resume handling covers selected paused setup screens as well as active
  fetch/seek/playback. Foreground reconciliation decodes the saved choice before
  controls return; it does not autoplay or require background decoding. Native
  Android owns system-bar/cutout insets once; wide/tall aspect gutters use the
  same supplied artwork.

### Verification method

`scripts/fixtures/recording-frames.json` binds independently decoded 1280×720
RGBA hashes and reviewed labels to the original video SHA-256. The packaged
Chromium test extracts the actual APK asset and compares each app-captured still
with all **15** anchored source frames. This avoids deriving the pixel oracle
from the app's own timeline constants. The normal-speed Play run sampled **1,540**
visible frames from **2.056s to 38.771s** and reached the first setup screen at
42s. A separate test holds the opening handoff while play is pending and checks
that the stage geometry stays unchanged. Four targeted regressions were run on
the saved v1.6 APK (SHA-256 `df924f63f47ca08826c143370f668d53a5b37c7d837d79277d5b316af5bda9da`):
all four failed, reproducing timestamp-zero playback, replaying choices on
Continue, missing text-size persistence and absent Retry controls.

The final packaged suite, evidence location and exact artifact identity are
recorded in [`verification-v1.7.json`](verification-v1.7.json). The final run is
the authoritative result; earlier failed runs remain in the local evidence tree
and were not hidden. Results are **63/63 packaged checks; 57/57 artifact checks;
35/35 native range/stream assertions; 49 valid hit areas; 0 lint errors / 8
reviewed warnings; v2 signature valid**. The final APK is **1.7 / code 8**,
11,693,081 bytes, SHA-256
`bb79c0443efe776bac7aafa53bd26ac54e740fb4610ec91e89d6bc8b79238057`. `docs/` was not
regenerated, no web server was started, and no commit or push was made.

Physical verification remains blocked by unavailable Android hardware/emulator:
Activity/WebView scheduling and process recreation, vendor decoder/audio,
cutouts/transient bars/gesture edges, TalkBack, controllers and renderer-loss
recovery are not proven by Chromium or static APK checks. No share/export URI
exists. If the external-app report concerns a file created by a different app,
the app name, exact error and intended import/share flow are still needed.

### NVIDIA Kimi independent runtime attempt

At the owner's request, `nvidia/moonshotai/kimi-k3.1-pro` actively checked local
Android execution options rather than relying on the prior hardware statement.
Its 11 December 2026, 17:10 UTC report independently matched the final APK hash,
found an ARM64 proot guest and only an incompatible x86-64 ADB (execution exits
127), confirmed the loopback ADB server refused connection, and successfully ran
the native Java AVD manager with **zero AVDs**. Emulator binaries, system images,
KVM and compatible alternative Android runtimes were absent. An Android-derived
kernel is not an accessible Android application runtime.

Evidence: `/tmp/opencode/gta6-kimi-final-capability.md`. No installation or real
Android test was performed; this confirms why the device gate remains blocked,
not that the APK passes it. No software was installed/downloaded or host/device
data modified. A dedicated accessible Android target and compatible ADB, or an
installed runnable emulator with its image, are required for that test gate.

The requested final DeepSeek software recheck did **not complete**: its provider
returned `Free usage limit reached`. This is not counted as an independent pass
and does not invalidate or replace the earlier parent-run APK evidence. The
remaining software recheck was reassigned to the already approved NVIDIA Kimi
K3.1 Pro; no credentials, subscriptions or unapproved models were introduced.

## 12. Historical v1.8 supplied startup, transparent branding and Follow link

### Scope and implementation

- Candidates 1–3 used the earlier owner-confirmed **7.549s PS5 startup**,
  **1,104,136 bytes**, SHA-256
  `da71f4e9955f45500b43f97fe9d5672aec00a52f75a6457d0d953d718f2e45d6`,
  bundled as `ps5-startup.mp4`. That input is
  historical, not the replacement upload in section 14. Startup mounted before home,
  once per app load. It has no toolbar, Skip button or extra normal-play overlay.
  Back/Escape returns home. Errors, autoplay denial and interruptions expose
  explicit Retry/Play/Resume and Continue to home recovery actions.
- Startup owns separate media/Blob/operation state and native hooks. Completion
  checks actual media/source facts; cancellation, unmount and late callbacks
  cannot revive it. Foregrounding does not automatically restart audio. Loading,
  play promises and silent stalls retain a foreground-work watchdog.
  Native resume reconciliation is armed only by an actual prior `onPause`, so
  the first `onResume` cannot enqueue a pause against the freshly starting intro.
  This removes a source-level scheduling hazard; actual Activity delivery is
  still an Android device gate, not a claimed reproduced hardware failure.
- The downloaded GTA and Instagram images were **opaque JPEGs with baked
  checkerboards**, not original transparent PNGs. Untouched source JPEG fixtures
  and pinned hashes are retained. Edge-connected exterior neutral pixels alone
  are removed; visible original RGB pixels, white glyphs and dark GTA outlines
  are preserved in genuine alpha PNGs. All ten icons contain—not crop—the GTA
  wordmark, on transparent RGBA canvases. No new/replacement art was generated.
- A reserved top-right header contains the exact **FOLLOW ME** text and supplied
  Instagram logo, without covering source controls. The user's exact profile URL
  is preserved, including its query. Browser navigation opens a protected new
  tab; native navigation uses only a main-frame, gesture-initiated, nonredirect
  GET to that exact URL via browsable ACTION_VIEW. Other external pages/schemes
  remain blocked inside the offline WebView. Missing/denied handlers show a Toast.
- The storage warning shares the reserved header rather than covering branding.
  Insets belong to the app root (native root View owns actual Android insets).
  Existing artwork/hit areas remain uniformly contained and uncropped; CSS-variable
  image URLs are resolved absolutely so bundled-source gutters do not request
  nonexistent files relative to the stylesheet.
- Gemini identified link keyboard interception, lost pending seeks across an app
  switch, silent visible-pause home resets and focus theft. The parent fixed these
  with normal link activation/Space handling, retained pending target, explicit
  Retry recovery, and a focused-link guard. Regression tests against the exact
  saved v1.7 APK reproduced the pending-seek and visible-pause failures first.

### Superseded first candidate and preserved evidence

Superseded candidate 1 was **1.8 / code 9**, 13,288,085 bytes, SHA-256
`754bf54b28f6d2e21e070aa6a47c5a22715bc9fd08e3fc2f3e220284da1d236e`.

- Built with installed Vite and offline Gradle, SDK downloads disabled.
- **93/93 artifact checks** and **49/49 independent packaged-branding assertions**
  passed in the first Sol agent's final artifact scope. Every RGBA channel was
  reconstructed independently from pinned originals, not only compared with a
  production helper or RGB-flattened image.
- **55/55 JVM assertions:** 35 range/stream, 20 exact follow-policy trust-boundary
  assertions. These do not execute Android intents, AssetManager or WebView.
- **Android lint: 0 errors / 3 reviewed warnings.** OldTargetApi retains the
  locally supported target/cached toolchain; UnusedAttribute is the API-33+
  predictive Back flag guarded natively; DiscouragedApi is the owner's explicit
  landscape requirement. The old five opaque-icon shape warnings are gone.
- **v2 signature valid**, same debug certificate as prior releases:
  `c32eab9666db3cd9c2ae98e6932f04ed082d989b73a13e8dfd20d864e1326f51`.
- Startup component isolation passed **12/12 + 1/1 decoder-readiness checks**.
  Sol2 then passed **22/22 packaged startup/Follow checks**, including real
  normal-speed completion, late/missing end delivery, cancellation, bounded
  failures, lifecycle, exact link activation and compact/max-text/warning geometry.
  The first packaged run was 20/22 because its initialization touched localStorage
  on `about:blank`; an app-free diagnostic reproduced that test-fixture error.
  An origin guard fixed the fixture, the affected 2/2 passed, and then the full
  22/22 passed. No application/APK change was required or error assertion weakened.

Evidence: `/tmp/opencode/sol1-v18-artifact-1.json`,
`/tmp/opencode/sol1-v18-independent-branding/results.json`,
`/tmp/opencode/gta6-v18-verification/{candidate1-signature.txt,lint-summary.json}`.
Startup signoff and failed-run/diagnostic history are in
`/tmp/opencode/gta6-sol2-v1.8-fjutia09/{final-startup/results.json,sol2-signoff.json}`.
The two reproduced old-artifact failures are preserved in
`/tmp/opencode/gta6-v18-baseline-{pending-seek,visible-pause}/results.json`.

The first complete console run was **64/66**, not a final pass:
`/tmp/opencode/gta6-v18-packaged-candidate1/results.json`. The keyboard-primary-action
fixture still assumed the old tab order without Follow; the newly unfiltered
normal-speed sample also recorded time 42 while the DOM still said playing during
the transition to navigation. Sol2 confirmed a real exposed-frame race, not merely
stale sampling: a hidden still and the narrower home JPEG left navigation-colored
strips visible during seeking. The fix reveals a full-width opaque decoded still
synchronously before media source/time changes, and captures the last playing
frame before leaving playback. The regression retains every visibility sample;
it does not filter out violating timestamps. Six targeted source-bundle checks
passed, including a normal-speed exposed range of 2.000000–38.753174 seconds and
zero samples outside [2, 38.85]. The corrected keyboard fixture also passed on
unchanged candidate 1. These source/fixture results do not verify candidate 2.
Gemini's extra source recheck encountered provider rate limits and then
the **20-requests/day free-tier quota**, with a reported reset over six hours
away. Its initial bug report was used; no recheck pass is claimed and further
same-day retries were stopped. The owner subsequently closed Gemini explicitly;
there will be no more retries. Actual Android launch/audio/decoder, lifecycle/process
recreation, intent delivery/no-handler UI, OEM launcher masks, cutouts and
assistive technology remain device gates. The environment limitations established
above still apply. No website server, dependency/asset download, deployed `docs/`
regeneration or real Instagram request was used.

### Candidate 2 rebuild and remaining acceptance

The offline rebuild includes both the synchronous opening-frame cover and the
native initial-resume guard. Its **1.8 / code 9** APK is **13,351,743 bytes**, SHA-256
`e314fada7bdebe77f125434000bf17f00437340a266518960a27831e89335527`.
`public/ps5-emulator.apk`, the Gradle output and the immutable test snapshot at
`/tmp/opencode/gta6-v18-rebuild-2/candidate2.apk` are byte-identical.

The v2 signature is valid with the unchanged debug certificate. Android lint
completed with **0 errors / 3 reviewed warnings** (the same OldTargetApi,
UnusedAttribute and DiscouragedApi dispositions above). All checks below were
executed against this new candidate; no old artifact's passing totals are inherited.
Hash-linked evidence is under `/tmp/opencode/gta6-v18-rebuild-2/`.

| Candidate 2 check | Result | Evidence under that directory |
| --- | ---: | --- |
| Full packaged console | **67/67 PASS** | `full-console/results.json` |
| Independent startup/Follow | **22/22 PASS** | `sol2-startup/results.json` |
| Repeated targeted opening/handoff | **6/6 PASS** | `sol2-opening/results.json` |
| Full artifact, source and compiled guard | **95/95 PASS** | `sol1-artifact.json` |
| Independent original-to-packaged RGBA / 10 icons | **49/49 PASS** | `sol1-independent-branding/results.json` |
| Native JVM range/stream + Follow policy | **35 + 20 PASS** | `kimi-native-jvm.txt` |
| Native source/lifecycle/security | **14/14 PASS** | `kimi-signoff.json` |
| All-DEX required/forbidden tokens | **33/33 PASS** | `kimi-dex-audit.json` |
| Compiled manifest | **8/8 PASS** | `kimi-signoff.json`, `kimi-aapt-manifest.txt` |
| Lint / v2 signature | **0 errors, 3 reviewed warnings / valid** | `lint-summary.json`, `signature.txt` |

The full console normal-speed run retained **1,206 exposed samples**, range
**2.000000–38.759414 seconds**, with **zero** exposures outside [2, 38.85].
Sol2 independently repeated it: **1,117 exposed samples**, range
**2.000000–38.742198 seconds**, also zero out-of-window exposures. Neither sampler
filters media timestamps by the expected range. The opaque full-player cover was
verified before the 42-second mutation, and all **15 independent frame anchors**
matched. The startup suite recorded zero page errors/unexpected external requests;
the Instagram destination was fulfilled locally, never contacted.

Exactly three final auditors completed this candidate:

- **GPT-6.1 Sol1:** technical branding/artifact scope PASS, 95 + 49 checks; no
  locally fixable defect. `sol1-final-signoff.json` explicitly withholds release approval.
- **GPT-6.1 Sol2:** technical startup/Follow/opening scope PASS, 22 + 6 checks; no
  locally fixable behavioral defect. `sol2-final-signoff.json` retains both blockers.
- **NVIDIA Kimi K3.1 Pro:** native/compiled scope PASS, 55 JVM + 14 static source +
  33 DEX-token + 8 manifest checks, plus independent signature/ZIP checks; no
  locally fixable native defect. `kimi-signoff.json` retains both blockers. DEX
  token inspection is not decompilation, Android scheduling or runtime evidence.

The parent reconciled every report's hash/count with the current APK and proved
source inputs unchanged since build (`final-reconciliation.json`). New compact,
maximum-text/storage-warning, home and light/dark icon screenshots were inspected.
The focus outline on the clean-home screenshot is intentional keyboard focus,
not painted replacement artwork. `git diff --check` and credential-pattern checks
pass; deployed `docs/` is unchanged. No commit/push is made while source acceptance
remains unresolved. The portable result is `reviews/verification-v1.8.json`.

**Corrected logo identity is a separate open acceptance gate.** The owner says
approximately **101 KB is Instagram and 11 KB is GTA 6**. The currently retained
local originals are visually verified as GTA (81,618-byte, 735×812 JPEG) and
Instagram (10,827-byte, 225×225 JPEG), so they do not establish the corrected pair.
Sol1's accessible-storage scan and the parent's local Lodak/bot/cache inspection
found no proven matching pair. A size-matched WhatsApp preview is unrelated and
was not substituted. Existing originals/derived alpha PNGs are provisional; pixel
preservation checks cannot prove intended-source approval. No blind size-based
swap or network download was performed. The owner must identify accessible local
paths or provide the exact originals locally before that gate can be closed.

The APK remains a candidate. Physical Android acceptance remains blocked as above;
neither independent agents nor successful host tests change that limitation.

## 13. Owner-requested second audit and Git review

This section preserves the earlier candidate-3 audit and its Git snapshot. Branch,
path counts, remote observations and source-input facts here are historical, not
claims about the current transition worktree or a new APK.

The owner requested a second agent audit and specifically a Git audit. The same
three approved auditors ran fresh checks **on an exact replacement APK**, with the
Sol scopes rotated: Sol1 owned full console/playback/settings acceptance; Sol2 owned
Startup/App integration plus the tracked/untracked prospective publication diff;
Kimi repeated artifact/native/compiled checks. All three returned technical PASS
within their reviewed scopes. The immutable APK and all active source/test hashes
are pinned in `/tmp/opencode/gta6-v18-rebuild-3/identity.json`. First-round results
above remain valid but were not inherited as second-round executed passes.

### Read-only Git metadata and object integrity

- Branch **main**, HEAD `13f3483fd8e70d5466d54c6baeb87c5576f001bf` (published v1.6).
  It equals the **locally cached** `origin/main`: zero ahead/behind. No fetch,
  remote query or fresh GitHub synchronization check was performed.
- Origin is `https://github.com/V4TIME/ps5-emulator.git`, without embedded URL
  credentials. Git author identity is configured. No commits/pushes were made.
- The working tree contains **42 modified/untracked file paths**, including the
  curated local runbook; **nothing is staged**. The v1.7/v1.8 source/APK/audit work
  is local, not already committed history. A branch/reference comparison does not
  imply these pending changes are published.
- The index has **106 tracked entries**, no unmerged entries, no stale index lock
  and no merge/rebase/cherry-pick/revert in progress. The original home JPEG, older
  logo JPEG and opening recording are unchanged relative to HEAD.
- Build output, bundled intermediate assets, `dist-app`, local SDK configuration
  and environment files are ignored. The intended downloadable APK, startup clip
  and branding fixtures are not ignored. Deployed `docs/` remains unchanged.
- Full `git fsck --full --no-reflogs` exits **0**, but reports **750 invalid
  filenames**: all are hidden `.l2s.tmp_obj_*` sidecars in the object store. Six
  dangling blobs and one dangling commit are retained, not pruned.
- To distinguish warnings from corruption, the parent independently decompressed
  and checked the header, declared length and SHA-1 of **all 375 normal loose
  objects** (211 blobs, 151 trees, 13 commits), and verified **all 362 reachable
  objects** are present. Every one of the **750 sidecars** is byte-identical to a
  valid normal object, exactly two per object. This is consistent with proot
  link-to-symlink bookkeeping; no committed-object corruption was found. No
  sidecar was deleted/moved and no Git history/index was rewritten.
- A common-credential-pattern scan of **162 reachable committed UTF-8 text blobs**
  found no matches and no tracked environment/private-key file names. This is a
  bounded pattern scan, not proof against custom/encoded credentials or binary
  secrets. The prospective modified/untracked files receive a separate Sol2 review.
- An explicit **41-path `git add --dry-run`** passed, including the new startup
  component, native Follow policy, all required media/logos/fixtures, tests and
  exact verified APK. The local `.claude/napkin.md` is excluded from the proposed
  app publication set. This is a dry run only: nothing was staged or committed.
- A local binary diff plus a separate archive of the **13 untracked files** was
  preserved under the second-audit evidence directory before the replacement
  build. This records pending work without stashing, resetting or mutating the
  index/refs; hashes and paths are in `git-local-preservation.json`.

Evidence: `git-metadata.json`, `git-fsck-summary.json`, `git-fsck-full.txt`,
`git-object-integrity.json`, `git-sidecar-object-map.json` and
`git-reachable-objects.txt`, `git-history-secret-scan.json`,
`git-operational-state.json` and `git-prospective-publication.json` under
`/tmp/opencode/gta6-v18-double-audit/`.

This is an integrity/publication-readiness audit, not an automatic release. Use
explicit app/assets/tests/audit paths when preparing commits; do not use a broad
`git add .` that folds local runbook/tooling into an app change. Run the cached
diff/credential checks before a commit, and keep publication separate from Pages
deployment. The two existing source/device acceptance gates remain open.

### Second audit: reproduced cancelled-resume defect

Sol1 found **SOL1-R2-CANCELLED-RESUME-TARGET (medium)** on candidate 2. From paused
navigation at 42 seconds, hold decoding during Continue to text at 56 seconds,
suspend, and invoke Back before resume reconciliation. Back correctly restores
navigation at 42 seconds and the first resume leaves it stable. A later
suspend/resume unexpectedly opens text at 56 seconds.

The root cause is a stale `resumeSceneRef`: suspension saves the pending target,
but Back's explicit recovery seek does not clear it. A later paused-scene
suspension leaves that cancelled target intact. The suggested minimal correction
is to invalidate a saved resume target whenever an explicit seek supersedes it;
normal resume already copies and clears the target before seeking. The positive
pending-transition recovery path must remain tested.

Evidence: `sol1-cancel-resume-probe.json` and `sol1-findings.json` under the
second-audit evidence directory. Hook ordering is injected in Chromium; this
proves the state-machine defect, not its frequency on Android hardware. The
earlier passing 67-case suite did not cover this ordering and does not override
the finding. **Candidate 2 is superseded, not final-approved.**

Both original Sol sessions then reached the provider's 100-turn conversation
limit. Fresh sessions of **the same GPT-6.1 Sol model** replace the same two roles;
findings and evidence are retained. This is not an audit pass or a new fourth
model. The replacement Sol1 owns the two-file minimal fix and durable regression;
the replacement Sol2 owns the prospective Git/source review. Kimi's fresh
candidate-2 native/artifact checks passed, but remain historical scope evidence
until a replacement APK is built and independently checked again. No shared
source fix is claimed complete yet.

### Candidate 3 correction and fresh pre-push gates

The replacement Sol1 applied only the shared `seek` invalidation of
`resumeSceneRef.current` and one new durable packaged regression. The regression
**fails on immutable candidate 2** by observing navigation at 42 seconds turn into
text at 56 after a later resume. A patched isolated source bundle passed **3/3**
targeted checks, including the positive pending-resume control. The full suite now
has **68 checks**, not 67. Those source passes do not replace packaged acceptance.

The rebuilt **candidate 3 / v1.8 / code 9** is **13,351,742 bytes**, SHA-256
`5ba35bf2bf6bc7b53d03e8b534274ff116ad5cc5a8247fdf42eb015d97ae38c9`.
Public, Gradle and immutable `/tmp/opencode/gta6-v18-rebuild-3/candidate3.apk`
outputs match. The v2 signature uses the unchanged debug certificate. Lint is
again **0 errors / 3 reviewed warnings**. Active source inputs are pinned in that
directory's `identity.json`.

Fresh candidate-3 scopes completed so far:

- Sol2 **22/22 startup/Follow**, no confirmed App integration bug; exact minimal
  correction reviewed without finding a positive-resume countercase.
- Kimi **95/95 artifact**, **55/55 JVM**, **18/18 native source**, **4/4 static
  cancellation/native-interplay**, **34/34 all-DEX tokens**, **8/8 compiled
  manifest**, plus signature. Token/static checks are not Android execution.
- Parent rerun of the independent original-to-packaged reconstruction: **49/49
  RGBA/icon checks**, including genuine alpha and preserved full wordmark.

Sol1's full **68/68 console run then passed** on the same immutable APK: targeted
cancellation/pending-resume **3/3**, independently decoded source-RGBA anchors
**15/15**, additional pause/Resume/Back ordering edges **5/5**, cancellation across
setup scenes and home **7/7**, and normal-speed exposure of **2.000000–38.742771 s**
being **1227 samples with zero outside the allowed window**. The regression still
fails on candidate 2 with navigation 42 s becoming text 56 s after a later switch,
and candidate 3 keeps navigation at 42 s through both switches. No earlier
candidate's result is inherited. Sol2's repository review found low-severity policy/form/archive
metadata mistakes: a false service-worker cache claim, an unquoted YAML `No`, and
an overly broad archive permission claim. The repository docs were corrected:
legacy website guarantees are separated, the option is a string, and v1.0/v1.2
Internet permission is explicitly disclosed. Frozen/staged snapshot re-review is
still required before push.

### Owner-approved professional repository/publication scope

The owner later explicitly approved internet research of other repositories and
requested a complete download/history/source repository, **push after work**, and
**a final audit before pushing**. This changes the earlier research restriction,
not the local-media/offline-build rules or the separate Pages deployment boundary.
The exact requested `opencode/deepseek-v4.1-flash-free` model authored/reviewed
repository-only documentation; it is not a fourth final APK auditor. Gemini
remains closed. AntennaPod and Fossify Gallery supplied documentation/navigation
patterns, not copied code, branding, license decisions, badges or claims.

GitHub authentication and public repository metadata were checked. A fresh
`git ls-remote` confirms remote main is still `13f3483…`; at that check no GitHub
Releases existed. An exact-blob archive inventory found **seven committed APKs**:
three distinct embedded-1.0 builds, then 1.2, 1.4, 1.5 and 1.6. Every original
hash/size/compiled version/signature/ZIP was checked. Commit suffixes distinguish
the 1.0 builds; no 1.1 or 1.3 release was invented. v1.7 remains local-only with no
standalone source commit. The proposed new preview is `v1.8-preview.1`, while
Android's embedded version remains 1.8/code 9. Archive downloads are unsupported,
and v1.0 is online-only; v1.2 retains Internet permission despite bundled assets.

Repository documents, original-to-commit APK/source links, `SHA256SUMS`, machine
readable `reviews/release-history.json`, privacy/security/contribution guidance,
issue forms and third-party notices are prepared. No repository-wide license or
third-party media-rights grant is invented. Font/OFL and React-family MIT notices
are supplied separately. FreeLLMAPI's planning endpoint refused the connection;
`TODO.repository.free.md` preserves the verbatim request, fallback and maintainer
plan rather than fabricating an independent plan. Actual publication remains a
later, audit-gated action and must not be reported as completed yet.

## 14. Transition source and replacement startup — APK pending

**Historical preview checkpoint:** the pending-build statements in this section
describe its original snapshot. The completed transition build and its new exact
verification are recorded in section 15 below; candidate 3 is no longer the file
at `public/ps5-emulator.apk`.

### Integrated behavior and audio

Current source uses **13 transition files**: ten supplied cropped clips and three
locally derived text-size reverses. The supplied opening clips chain into setup;
adjacent navigation/text arrows use their matching direction instead of replaying
unrelated parts of the full recording. Small text now shares one canonical held
frame across settled choices and re-entry. Cancellation/rollback corrections
restore the committed choice and invalidate superseded work; the focused preview
also covers retry and repeated suspension during recovery.

Transition sampling and actual-play/cancellation checks strengthen the earlier
endpoint-only coverage. Host-browser frame/visibility observations are not proof
of Android compositor, decoder or Activity scheduling. Supplied AAC tracks are
preserved. The three derived text-size reverses are intentionally silent under
audio decision **D02**; no replacement or invented sounds are added.

### Replacement PS5 startup input

The owner's new upload has replaced `public/ps5-startup.mp4` in source:

| Input field | Recorded value |
| --- | --- |
| Size | **1,108,956 bytes** |
| SHA-256 | `f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9` |
| Video | 7.549 seconds; 1280×720; 453 frames; AVC (`avc1`) |
| Audio | Supplied AAC, preserved |

Recorded input verification matched the exact file payload. Five sampled decoded
frames showed the PlayStation logo on black with a blue ending, and host decoding
confirmed audio. This is source-media evidence, not an Android launch/audio pass
or proof of the bytes in a replacement APK. The earlier **1,104,136-byte** startup
(`da71f4…`) and candidates 1–3 remain historical evidence only.

The intro contract is unchanged: **once at app startup before Home, not on every
Play**, with no normal-play toolbar or Skip overlay. The Follow destination remains
exactly <https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z>.

### Recorded preview evidence — not a new APK pass

The fresh focused preview passed **31/31** on source-tree SHA-256
`15ba47784f5e5edba456aa6bdf991d348d8faf1428d2af14731c5720c96915c4`.
This identifies that preview snapshot, **not an APK**. It does not transfer to
later source/media changes or establish packaged inclusion of the new startup.

| Scope | Recorded result | Limit |
| --- | --- | --- |
| Fresh focused transition preview | **31/31 passed**, tree identity above | Browser/source mode only |
| Negative controls on earlier preview A | **3 expected failures (RED)** | Not an old-APK execution |
| Earlier general-preview groups | Revision **31/31**, regression **10/10**, audit **8/8**, flow **2/2**, realtime **1/1** passed | Earlier preview, not the fresh focused tree or a new APK |
| Earlier general-preview edge | **18/19**, intermittent keyboard failure | Open; not a full pass |
| Isolated keyboard rerun | **1/1 passed** | Does not establish a fix for the intermittent failure |

These are recorded supervisor preview results, not tests rerun by the documentation
editor. Failed evidence remains relevant; the keyboard case is not marked fixed.

### Pending replacement identity and publication boundary

`public/ps5-emulator.apk` still holds still-based candidate 3, **13,351,742 bytes**,
SHA-256 `5ba35bf2bf6bc7b53d03e8b534274ff116ad5cc5a8247fdf42eb015d97ae38c9`.
Its exact checks in sections 12–13 do not cover the 13 transition files or the
replacement startup upload.

The replacement APK's **size, SHA-256 and frozen source commit are pending**.
Compiled version/code (source target 1.8 / 9), packaged transition/startup inventory
and hashes, signature, permissions and full packaged results all await exact-APK
verification.

The owner has authorized debug-preview source push; no additional approval round
is required for that scoped publication. Freeze the inputs, rebuild offline and
record checks against the exact replacement APK before making artifact claims.
Update the release documents, verification record and checksum together rather
than reusing candidate 3's identity. All seven historical committed APK/source
entries remain locally verified and unsupported archives.

No compatible physical Android target is available. Activity/WebView scheduling,
process recreation, decoder/audio, external intents, cutouts, TalkBack and OEM
launcher behavior remain unverified. Corrected-logo identity remains provisional;
media redistribution rights are not cleared. These limits must be disclosed, not
turned into hardware/legal approval or an extra source-push permission gate.
Production signing, store release and Pages deployment remain separate; `docs/`
is not regenerated or deployed by this work.

## 15. v1.8-preview.1 transition APK — 13 December 2026

The owner explicitly requested pushing the repository and publishing the new APK
as a GitHub release with previous logs, and authorized internet access for that
publication. This is a debug **pre-release**, not production signing, store
approval, legal clearance, a completed prank payoff or physical Android acceptance.

### Frozen artifact and fresh static/native evidence

| Field | New transition APK |
| --- | --- |
| File | `public/ps5-emulator.apk`; release name `ps5-emulator-v1.8-preview.1.apk` |
| Android application ID | `com.v4time.ps5emulator` |
| Compiled version / code | 1.8 / 9 |
| APK bytes | **56,870,664** |
| APK SHA-256 | `5aac62342c96477cf52608b0d0cd606405761e9d2a915445d2926875c1697cec` |
| Bundled web files | 34, including all 13 supplied/derived transitions |
| Startup | Exact new 1,108,956-byte supplied file, SHA-256 `f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9` |
| Signature | Valid pinned Android Debug certificate `c32eab9666db3cd9c2ae98e6932f04ed082d989b73a13e8dfd20d864e1326f51` |

Public, Gradle-output and frozen audit-copy APK bytes were compared and match.
`python3 scripts/check-artifact.py` completed **169/169** current artifact checks,
including supplied-media and directional-role hashes, compiled permissions,
landscape and version metadata, asset comparisons, credential-pattern checks and
actual signature verification. This is new evidence, not candidate 3's 95 checks.

`bash scripts/check-native.sh` passed **35 range/stream + 29 Follow-policy JVM
assertions**. Recording/control validation, both alpha-logo checks and all ten
icon checks passed. Fresh offline `lintDebug` completed with **0 errors / 3
warnings**: OldTargetApi, UnusedAttribute and DiscouragedApi (one each). These
retain the current target/API-compatibility constraints; no warning is counted
as Android hardware execution.

Current packaged-browser outcomes, any failures/reruns and their evidence are
recorded in [`verification-v1.8-preview.1.json`](verification-v1.8-preview.1.json).
Earlier source-preview 31/31 and candidate-3 68/68 results do not transfer to this
APK. Host Chromium and JVM checks do not run an Android Activity or vendor decoder.

Fresh execution on this hash passed **31/31 focused transition checks** and
**71/71 full-console checks**. The initial startup suite was **22/23**: the native-UA
same-tab Follow case navigated to a locally intercepted external page, then the
generic harness postcondition tried to read an app-only audit object that no
longer existed. An isolated run reproduced the same **0/1 RED**. The harness now
checks each app document before navigation, retains exact destination/no-prefetch
assertions, and restores the app for common postconditions. No app/build input or
APK byte changed; original failed evidence is retained alongside the full rerun.
The complete corrected startup suite then passed **23/23** on the same APK.
This is not merely an isolated rerun, and the 22/23 original plus 0/1 RED remain
in the public verification-log bundle.

### Repository history and publication scope

All seven previously committed APK blobs were re-read from their source commits
and still match the sizes/hashes in `release-history.json`. Their commit-pinned
download links, previous changelog/audit sections and historical verification
records are preserved. No old release is replaced, relabeled or assigned a new
invented version. Candidate 1/2/3 records remain local-build history.

Fresh GitHub access confirmed the repository is public and writable and that no
GitHub Releases existed at the initial publication check. A normal feature-branch
push and new `v1.8-preview.1` tag/release are authorized; no force push, history
rewrite, branch deletion or Pages deployment is included. Local agent/skill/session
state is excluded from the app commit. The release is to attach the exact APK,
checksum, fresh verification and logs including earlier audit/changelog records.

The existing remote main was `13f3483…` at the fresh check. Publication uses
`work/cropped-transitions-20261213` and its release tag rather than changing
main: the repository has an active Pages deployment workflow, and website
deployment is not part of the owner's APK-release request.

The final independent source reviewer returned a conditional debug-preview GO,
with no confirmed Critical/High/Medium issue in the readable active wrapper.
Three stale current-status locations were verified and corrected. Its Git and
external evidence access were denied, so it did not independently certify the
staged set or executed test totals; parent-run index/secret/hash checks remain
identified as such. The full review scope and limits accompany the release logs.

Known limits remain explicit: no compatible Android device/emulator; corrected
logo originals unconfirmed; third-party media redistribution rights not documented;
debug signing only; deferred prank payoff. Owner-authorized publication does not
establish third-party rights or device acceptance.
