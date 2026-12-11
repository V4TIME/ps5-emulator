# GTA 6 recorded-console APK — engineering audit

**Audit history began:** 10 December 2026

**Latest APK audit:** 11 December 2026

**Current candidate:** v1.6 / Android versionCode 7

**Historical audited candidate:** v1.5 / Android versionCode 6

**Workspace:** `/home/kali/gta6-prank`

**Scope owner:** the supplied-photo/video interface, not a real game emulator

**Release status:** debug-signed app candidate, approved for repository publication; physical Android acceptance is still required.

## Executive finding

The app-only completion pass built v1.6 from installed tools and cached
dependencies using Gradle offline with SDK downloads disabled. It finishes the
native hardening and fixes six reproduced playback/input defects against v1.5.
The app source/assets remain the supplied-photo/recording experience; no new
menus, real game functionality or prank payoff is claimed. Current verification
is **40/40 packaged-app checks, 56/56 artifact checks, 35/35 native range
assertions**, and **0 lint errors / 8 reviewed warnings**. No searches or remote
downloads were used; only approved git publication uses the network. See
section 10.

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

## 1. Baseline and constraints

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

## 2. Environment, tools, and skills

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

## 3. Architecture and exact behavior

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

## 8. Current audited artifact identity (v1.6)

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
