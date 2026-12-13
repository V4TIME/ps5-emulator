# Cropped-transition integration and release checklist

> **Historical plan, 12 December snapshot.** Open boxes and runtime-status rows
> below are retained as original planning logs, not the current release verdict.
> All 13 roles are now integrated and packaged in the 56,870,664-byte transition
> APK (`5aac6234…`). Current progress is in `TODO.engineering.md`; fresh exact-APK
> results are in `verification-v1.8-preview.1.json`. D02 preserves original AAC
> and keeps locally derived text reverses intentionally silent.

Generated: 12 December 2026. This is a dated planning and independent-audit
document, not a completion report or a pass. All work boxes are open unless the
row explicitly says "audit-verified input".

Scope: the ten owner-supplied scroll/play clips, the three locally generated
UI-text-size reverses, the opening → second-page → navigation handoff, the four
navigation edges, the three forward and three reverse text-size edges, recovery,
packaging, independent audits, and repository publication. Work only from the
existing local files; do not download replacements, add runtime dependencies,
start a server, deploy the old website, or edit supplied media.

Status:

- Nine supplied uploads and the large second-page role now have inspected local
  sources. The second page is the matching local Telegram gallery-export member,
  not a downloaded copy of the remote container.
- The three text reverses exist and their decoded frame order is proven; they are
  video-only.
- The current Android candidate 3 (`5ba35bf2…`, v1.8/code 9) still runs the old
  82-second recording for the opening. It does not contain or play these clips.
- No new APK, exact-hash audit, or publication has happened.
- Publication remains held until the new APK passes the gates below.

Legend: `[x]` audit-verified input; `[ ]` required work; `BLOCKED` means no
available hardware, not a pass; `DECISION` requires owner wording or semantics.

## 0. Product decisions and media truth

### 0.1 Media ledger (audit-verified inputs)

The public asset hashes and roles are in [transitions.json](transitions.json).
The table below records the facts that drive playback and acceptance. `AAC`
means the supplied file has a non-silent audio track. The generated reverses
have no audio track.

| Role | Source | Duration | Frames / size | Audio | Runtime status |
| --- | --- | ---: | --- | --- | --- |
| Play/loading artwork | exact supplied original | 8.917167 s | 535 / 1280×720 | AAC | source asset present; not in candidate 3; not played |
| Second loading/boot page through Rockstar logo | matching local gallery export; remote container identity unverified | 27.869 s | 1672 / 1280×720 | AAC | source asset present; not in candidate 3; not played |
| Navigation Dynamic → Compass (`>`) | exact supplied original | 1.995 s | 120 / 1280×720 | AAC | source asset present; not in candidate 3; not played |
| Navigation Compass → Always On (`>`) | exact supplied original | 1.045292 s | 63 / 1280×720 | AAC | source asset present; not in candidate 3; not played |
| Navigation Always On → Compass (`<`) | exact supplied original | 1.068118 s | 32 / 1920×1080 | AAC | source asset present; not in candidate 3; not played |
| Navigation Compass → Dynamic (`<`) | exact supplied original | 2.033333 s | 61 / 1920×1080 | AAC | source asset present; not in candidate 3; not played |
| Navigation Continue → UI Text Size Small | exact supplied original | 1.045292 s | 62 / 1280×720 | AAC | source asset present; currently used only as a still |
| UI Text Small → Medium (`>`) | exact supplied original | 1.749 s | 105 / 1280×720 | AAC | source asset present; not in candidate 3; not played |
| UI Text Medium → Large (`>`) | exact supplied original | 1.516 s | 91 / 1280×720 | AAC | source asset present; not in candidate 3; not played |
| UI Text Large → X Large (`>`) | exact supplied original | 1.259 s | 76 / 1280×720 | AAC | source asset present; not in candidate 3; not played |
| UI Text Medium → Small (`<`) | locally derived reverse of the 105-frame original | 1.749 s | 105 / 1280×720 | none | source asset present; not in candidate 3; not played |
| UI Text Large → Medium (`<`) | locally derived reverse of the 91-frame original | 1.516 s | 91 / 1280×720 | none | source asset present; not in candidate 3; not played |
| UI Text X Large → Large (`<`) | locally derived reverse of the 76-frame original | 1.259 s | 76 / 1280×720 | none | source asset present; not in candidate 3; not played |

Verified media facts:

- [x] The two opening clips are 8.917167 s and 27.869 s; together they span the
  intended replacement for the old opening interval and end on the Rockstar
  logo.
- [x] The second-page local export is 28,074,615 bytes and 18,432 bytes smaller
  than the inaccessible remote reference (28,093,047 bytes). Its elementary
  audio/video samples match seven known sibling uploads in the same export
  sequence. The MP4 container bytes are not claimed to match the remote file.
- [x] The four navigation edges are the only supplied directional navigation
  clips. There is no wrapping footage at either end.
- [x] The three forward text edges and the three locally derived reverse edges
  are exact length/frame-count pairs. Reverse proof compared all 105/91/76
  decoded frames against their source frames; maximum mean RGB error is below
  1.0, with no dropped frames.
- [x] Every supplied original is non-silent AAC. The generated reverses are
  silent. No reversed speech or fabricated audio is present.
- [x] The final supplied text clip ends on X Large and contains no reset
  confirmation screen. No automatic “set to default” UI is shown by the clip.

### 0.2 Decisions that must be written down

- [ ] **D01 — Remote-container wording.** Describe the result as “all ten
  requested clip roles are locally playable,” never “all ten remote original
  files were byte-identically retrieved.” Include the local-export caveat in
  the release notes and artifact record. If exact remote bytes are required,
  hold publication until an authorized copy is available; this is a provenance
  gate, not a missing-content gate.
- [ ] **DECISION D02 — Audio parity.** The original clips have AAC; the
  generated reverses do not. Do not silently assume that is acceptable.
  Recommended baseline: preserve supplied audio on original clips, keep
  reverses silent, never reverse speech, and disclose the difference. A
  deliberate alternative is to mute all setup transitions; choose one and test
  it. Do not add fake UI sounds or claim audio parity. If testing a combined
  MediaRecorder path, note that explicit H.264+AAC codecs were unsupported; a
  default `video/mp4` with audio may or may not select a combined H.264/AAC
  stream, so verify actual tracks before relying on it.
- [ ] **DECISION D03 — Continue after navigation.** The supplied clip starts on
  UI Text Size Small and is not a generic transition to an arbitrary saved
  size. Recommended behavior: play it for the default/fresh Small page, but
  when a non-default text size is already persisted, hold that saved endpoint
  directly and do not flash Small. Record the exact rule and test both paths.
- [ ] **DECISION D04 — Final text-size caption.** The last caption’s reset
  wording is ambiguous and conflicts with the later requirement to persist the
  real choice. Do not reset the saved selection, invent a toast, or claim the
  caption was implemented without an explicit rule. Continue to the later
  supplied settings with the saved size; if the owner requires a message, first
  fix its exact wording and whether it changes or merely reports the value.
- [ ] **D05 — App-switch recovery.** Define whether an interrupted opening
  returns to the home photo or holds its last committed frame. In either case,
  foregrounding must not autoplay video or audio and must require an explicit
  Play/Continue action.

## 1. Fundamentals and current evidence

For maintainers: know what is really installed, what the old recording still
supplies, and what the current tests actually prove.

- [x] F01 Inspect the actual assets, source, fixtures and old recording; do not
  confuse the old 82-second recording with the two new opening clips.
- [x] F02 Preserve the dirty working tree and unrelated owner changes; do not
  reset, stage, or overwrite them as part of this checklist.
- [x] F03 Use only local files and installed tools; no dependency install,
  downloads, external assets, or listening server.
- [ ] F04 Before replacing the public APK, preserve the exact candidate 3 bytes
  and SHA-256 as the failing baseline. The baseline is
  `5ba35bf2bf6bc7b53d03e8b534274ff116ad5cc5a8247fdf42eb015d97ae38c9`.
- [x] F05 Confirm the release limits: debug-signed preview only; no Pages
  deployment, production signing, prank payoff, or physical-device claim.
- [x] F06 Record the exact media/provenance identity in
  [transitions.json](transitions.json); the fixture and APK inventory must
  consume it under P02 rather than duplicating ad-hoc constants.
- [x] F07 Current `scripts/check-recording.mjs` passes its seven scene-control
  checks, but it still pins the old opening (`start: 2`, `end: 38.8`) and does
  not validate the new opening sequence. That is regression coverage for old
  behavior, not acceptance of this work.
- [x] F08 Current `scripts/check-transitions.mjs` covers ten choice edges and a
  text-page still, but its page fixture does not include the large second-page
  clip or a real Play → loading → second-page → navigation journey.
- [ ] F09 Confirm no private catalog IDs, file IDs, captions, local filesystem
  paths, credentials, or audit-tool work products enter the public repository.

Dependency: F04 and F06 precede fixture updates and packaged tests.

## 2. Opening flow: Play → loading → second page → navigation

For the player: clicking Play shows the supplied sequence, not the old
recording, and ends on the navigation page without auto-consuming the first
navigation choice.

- [ ] O01 On Play, fetch and play `transitions/loading.mp4` from 0 through its
  natural end. Do not start the old recording at 2 s. Do not fetch 28 MB before
  the user activates Play.
- [ ] O02 At the natural end of the first clip, switch to
  `transitions/loading-page.mp4` at 0 and play through its natural end. No gap,
  overlap, double audio, skip control, or toolbar. Keep the last decoded frame
  covered while the next source is prepared.
- [ ] O03 After the second clip ends on the Rockstar logo, enter the navigation
  scene, hold the saved navigation endpoint (or the first frame of the Dynamic
  clip on a fresh setup), and pause. The first navigation frame must not be
  auto-played or auto-consumed; it becomes the page the player sees.
- [ ] O04 Remove the old `OPENING`/`OPENING.end` assumption from the opening
  path. Use per-phase durations/state, not a single 38.8-second boundary.
  `OPENING` may remain only for the later pages that still come from the old
  master recording, and must be named accordingly.
- [ ] O05 Keep home and Play immediately available. The current non-native video
  element still preloads the old recording before activation; remove that
  prefetch. The 8.9 s, 27.9 s and old master assets must not all be fetched at
  startup; load in sequence and bound the Blob cache. Do not hold duplicate
  copies of the large videos.
- [ ] O06 Failure of either opening clip produces a bounded error and Retry
  that reattempts the same phase. Do not fall back to the old recording or jump
  to navigation while pretending the supplied clip played.
- [ ] O07 Back/Escape while an opening clip is playing stops it, returns home
  (and then exits on a second Back at home), and leaves no audio or late media
  event behind.
- [ ] O08 App switch while either opening clip is playing pauses immediately,
  consumes no timeout while hidden, and never auto-resumes. Foregrounding follows
  D05 and shows a usable paused state, not a stranded “Loading…” overlay.
- [ ] O09 A missing, empty, corrupt, or undecodable opening asset reaches the
  documented error/retry state and names recovery honestly.
- [ ] O10 Add both opening clips, their hashes, durations and frame counts to
  the packaged fixture; the regression must sample actual decoded playback
  frames in order, not only assert file existence.

Done when: from home, Play shows 8.917 s of loading, then 27.869 s through the
Rockstar logo, then a paused navigation page; no old opening segment, no
autoplay after backgrounding, and Retry works at both boundaries.

## 3. Navigation and text-size behavior

For the player: every supplied arrow edge plays once in the correct direction;
endpoints hold; saved choices survive; no wrap is invented.

### 3.1 Navigation

- [ ] N01 Initial Dynamic page is the held first frame of the
  Dynamic → Compass clip. Pressing `>` plays that clip from its beginning to its
  endpoint and settles on Compass.
- [ ] N02 Compass `>` plays Compass → Always On. Always On `>` is a boundary and
  cannot wrap to Dynamic.
- [ ] N03 Always On `<` plays Always On → Compass. Compass `<` plays Compass →
  Dynamic. Dynamic `<` is a boundary and cannot wrap to Always On.
- [ ] N04 Boundary arrows remain in their source-frame positions, are not
  focusable/clickable no-ops that silently do nothing, and expose accurate
  disabled semantics. A boundary press must not change the saved value.
- [ ] N05 A saved navigation choice loads its exact endpoint after reload,
  Back/Continue, Retry and restart; no default-frame flash. Check both 1280×720
  forward endpoints and 1920×1080 reverse endpoints.
- [ ] N06 Continue from navigation follows D03: default/fresh text size plays
  the supplied Navigation Continue → UI Text Size Small clip for 1.045292 s and
  holds its endpoint; a persisted non-default size holds the saved text
  endpoint without showing a contradictory Small page. Record and test the
  chosen rule.
- [ ] N07 Back from the text page returns to the saved navigation endpoint, not
  a default or a newly wrapped choice. No transition clip exists for that page
  change, so the hard cut is intentional and must not be described as an
  animated transition.

### 3.2 UI text size

- [ ] T01 Small → Medium (`>`) plays the 105-frame supplied clip, advances the
  saved preference, and holds the Medium endpoint.
- [ ] T02 Medium → Large (`>`) plays the 91-frame supplied clip and holds the
  Large endpoint.
- [ ] T03 Large → X Large (`>`) plays the 76-frame supplied clip and holds the X
  Large endpoint. X Large `>` is a boundary and cannot wrap to Small.
- [ ] T04 Medium → Small (`<`) plays the 105-frame locally derived reverse in
  exact reverse sample order and holds the Small endpoint.
- [ ] T05 Large → Medium (`<`) plays the 91-frame derived reverse and holds the
  Medium endpoint.
- [ ] T06 X Large → Large (`<`) plays the 76-frame derived reverse and holds the
  Large endpoint. Small `<` is a boundary and cannot wrap to X Large.
- [ ] T07 Every text footer variant (Small, Medium, Large, X Large) has exact
  Continue/Back hit areas derived from the corresponding endpoint frame; the
  areas stay in bounds, do not overlap, and remain aligned at 1280×720 and
  1920×1080 display sizes.
- [ ] T08 Persisted text choice and its footer variant survive reload,
  Back/Continue, Retry and restart. The accessibility label says “Small
  (Default),” matching the supplied page, rather than only “Small.”
- [ ] T09 The final caption’s reset wording is not implemented as a silent
  preference reset; see D04. Continue to the next setup page with the saved
  value unless the owner supplies an explicit, tested rule.

Done when: all six directional text edges and all four navigation edges play
the correct decoded frames, hold their endpoints, persist the choice, and
respect both boundaries; clicking Continue after navigation follows the
recorded clip rule in D03.

## 4. Lifecycle, async, cancellation and audio

For an interrupted player: no autoplay, no stranded Loading state, no stale
frame, no skipped choice, and no misleading audio.

- [ ] L01 Use one explicit operation identity/AbortController per clip load,
  seek, and play handoff. Ignore late `loadeddata`, `canplay`, `seeked`,
  `playing`, `ended`, `error` and Blob callbacks from an older operation.
- [ ] L02 Bound and revoke the Blob cache. Cover the 28 MB second page, 14 MB
  loading clip and 11 MB master without duplicate copies or unbounded growth.
  A slow 28 MB fetch must not trip an unrelated 20-second playback timeout, and
  a stalled playback must still fail within its documented bound.
- [ ] L03 Route `handleEnded`, `onPause`, the progress tick, suspend/resume and
  Retry through the current phase and exact clip duration. Remove the old
  `video.duration >= OPENING.end` and `scene === 0 ? OPENING.end` assumptions;
  otherwise the 8.917 s or 27.869 s clip will hit the fail/home path instead of
  handing off.
- [ ] L04 App switch during loading, second page, navigation edge, text edge or
  seek pauses immediately. Hidden time is not counted against operation
  timeouts; foregrounding never calls `play()`, never revives audio and never
  restores a cancelled destination.
- [ ] L05 Rapid Play/arrow/Continue/Back/Retry and repeated background/foreground
  cycles leave exactly one active operation, the latest saved intent, and no
  skipped or overlapping edge. A superseded transition may not later replace
  the current frame or status.
- [ ] L06 Record the audio decision (D02). Preserve AAC on supplied originals;
  keep generated reverses video-only unless a separately audited, non-deceptive
  method is chosen. Do not reverse speech, add invented UI sounds, or claim
  audio parity. Test actual track presence and RMS, not only mute attributes.
- [ ] L07 Keep the old master recording’s later-page audio behavior working;
  no two media elements play at once; backgrounding leaves no audio playing.
- [ ] L08 Error, corrupt, empty, missing, autoplay-denied and recovery paths
  preserve the last committed frame/intent and Retry returns to the same
  phase/endpoint without exposing the wrong controls.
- [ ] L09 Unmount aborts work, pauses media, removes listeners/timers and
  revokes object URLs.
- [ ] L10 BLOCKED: actual Android Activity/process recreation, WebView decoder,
  audio focus and OEM behavior require physical-device evidence.

## 5. Frame, hit-area and accessibility geometry

For touch, keyboard and assistive-technology users: the visible source frame and
the interactive rectangles agree at both supplied resolutions.

- [ ] G01 Independently decode and compare the endpoint frames for all four
  navigation edges, all six text edges and both opening pages. Record actual
  media time, dimensions and frame hash; do not trust labels or app constants.
- [ ] G02 Validate the 1280×720 forward/text/opening sources and the 1920×1080
  navigation reverses in the same stage: contain, no crop, no stretch, no
  shifted overlay. Keep the 1280×751 home image unchanged.
- [ ] G03 Test all four persisted text footer variants at 1280×720, 1920×1080
  and a tablet/letterboxed viewport. Continue/Back boundaries must match the
  visible footer, including the narrower Large/X Large variants.
- [ ] G04 Test every navigation arrow, text arrow, Continue and Back at every
  persisted state, including both boundaries. Verify mouse, touch, Tab focus,
  Enter/Space and disabled behavior; no focusable silent no-op.
- [ ] G05 Update live announcements/accessible names for the opening phases,
  navigation choice and “Small (Default)” text label. Keep the agreed
  intent-before-seek storage policy explicit, but do not announce a completed
  visual endpoint or expose the wrong controls before the clip settles.
- [ ] G06 Check compact landscape and maximum text size for target size,
  clipping and accidental overlap. Document that browser checks are not TalkBack
  or physical touch evidence.
- [ ] G07 Capture clean screenshots of every endpoint and footer variant at
  1280×720 and 1920×1080, plus the home and startup screens. Reject stale first
  frames or a one-frame flash of the default page.
- [ ] G08 BLOCKED: physical cutouts, system bars, gesture areas and TalkBack.

## 6. Regression, build and packaged acceptance

For the owner: a new APK is not accepted because assets exist; it is accepted
because the old baseline fails the new journey and the new APK passes it.

- [ ] P01 Preserve candidate 3 bytes/hash and run the new regression against it
  first. The expected failure must be the missing/old opening and transitions,
  not an accidental test typo.
- [ ] P02 Update the packaged fixture to include both opening clips, the
  navigation Continue page, all ten choice edges, all three derived reverses,
  hashes, durations, dimensions, frame counts and audio flags.
- [ ] P03 On the new APK, test home → Play → loading → second page → paused
  navigation. Assert actual decoded frame order and endpoint holds; assert no
  second auto-advance of the navigation first frame.
- [ ] P04 Test all four navigation edges and all six text edges from saved
  configurations, including both boundary no-ops and no wrapping.
- [ ] P05 Test Continue after navigation (D03), Back to saved navigation, all
  persisted text footer variants, reload, Retry, Start from beginning and
  restart.
- [ ] P06 Test cancellation/race matrix: rapid input, background during each
  phase, late Blob callbacks, corrupt/missing second page, timeout, and the
  wrong-`OPENING.end` regression. No autoplay after foreground.
- [ ] P07 Test audio policy and actual RMS/track presence; no overlap, no
  background audio, no reversed speech, no false “audio preserved” claim.
- [ ] P08 Test 720p and 1080p geometry, text footer variants, 1280×751 home,
  startup handoff and Instagram Follow behavior. Startup remains 7.549 s and
  visually unchanged; the exact Instagram URL and allowlist policy remain
  unchanged.
- [ ] P09 Verify no new Android permissions, no network requirement, no server,
  no external asset, and no production-signing claim. Confirm packaged asset
  bytes equal the public copies and the v2 signature/certificate is unchanged.
- [ ] P10 Measure APK size, install/download size and runtime memory with the
  28 MB asset. Document the larger preview; do not hide it or strip supplied
  media without approval.
- [ ] P11 Rebuild offline with installed tools; freeze source/input hashes;
  record exact APK SHA-256, size, version/code and verification JSON. The public
  APK, Gradle output and archived evidence must be byte-identical.
- [ ] P12 Repeat the applicable artifact, JVM, native, DEX, manifest, branding,
  lint and signature checks on the exact new hash. Do not inherit candidate 3
  passes.
- [ ] P13 BLOCKED: physical Android install, cold launch, decoder/audio, app
  switch/process recreation, intents, cutouts and assistive technology.

## 7. Independent exact-hash audits

The latest owner requirement is two Sol/Xingchi agents plus fresh Kimi and
DeepSeek reviews on the exact new APK. Earlier candidate 3 or two-Sol-only
passes are historical and must not be inherited.

- [ ] A01 Freeze the exact new APK hash, source/input hashes and staged snapshot;
  give every reviewer the same bytes and a written scope before they start.
- [ ] A02 Sol1: current-scope console/playback/cancellation review, including the
  opening handoff, four navigation edges, six text edges, Continue and the
  wrong-`OPENING.end` regression. Report the exact hash.
- [ ] A03 Sol2: current-scope startup/Follow/repository/Git review, including
  staged-file boundaries and release metadata. Report the exact hash.
- [ ] A04 Kimi: current-scope artifact/JVM/security/inset/DEX/manifest/signature
  checks. Report the exact hash.
- [ ] A05 DeepSeek: current-scope customer media mapping, requirements,
  Continue/audio/lifecycle/geometry review. This document is a static audit and
  does not substitute for the exact-APK review; no pass is claimed here.
- [ ] A06 Reconcile all four reports. An unavailable, screened, quota-failed or
  out-of-scope review is not a pass. Only four current exact-hash verdicts can
  open the release gate; unresolved D01–D05 must be stated explicitly.

## 8. Repository, checksums and actual release

For downloaders: documentation, old versions and the release asset describe the
same tested bytes and do not overclaim provenance or device support.

- [ ] R01 Update [transitions.json](transitions.json) and the new verification
  record with the exact APK hash, local-export caveat, audio decision and all
  ten role statuses.
- [ ] R02 Reconcile [README.md](../README.md), [RELEASES.md](../RELEASES.md),
  [CHANGELOG.md](../CHANGELOG.md), [SHA256SUMS](../SHA256SUMS),
  [release-history.json](release-history.json), [AUDIT.md](AUDIT.md) and
  [TODO.audit.md](TODO.audit.md). Replace stale “two Sol only” and “missing clip”
  wording only after the actual result is known.
- [ ] R03 Keep old APK versions and checksums unchanged; verify all historical
  download links and hashes still resolve. Do not rewrite old commits/assets.
- [ ] R04 Validate every relative Markdown link, run a whitespace/diff check,
  scan the staged snapshot for secrets/private IDs/captions/local paths, and
  review exactly what will be committed. Preserve unrelated owner work.
- [ ] R05 Commit coherent source, assets, tests, docs and the exact APK only
  after A06. No force-push and no staged private audit work product.
- [ ] R06 Push the approved commit, then verify commit/tag/remote identity.
- [ ] R07 Publish `v1.8-preview.1` as a marked pre-release only if A06 and D01
  are satisfied; attach the exact APK and publish size/SHA-256. If exact
  remote-container provenance is required, hold instead of substituting.
- [ ] R08 Download the published asset again and verify byte size/hash against
  the build; verify old-version links, release notes, preview label and the
  absence of physical-device/stable/production claims.
- [ ] R09 Do not deploy Pages, start the old website, production-sign, or add the
  deferred prank payoff.
- [ ] R10 If publication is held, record the exact blocker and do not claim a
  release, tag or download exists.
- [ ] R11 Report the exact commit, tag, release asset, test counts, hash and
  remaining limits. “All ten roles local-playable” is the maximum content claim
  unless the remote container identity is independently established.

## 9. Dependency order

1. F04/F06 lock the baseline and media ledger.
2. O01–O04 establish the new opening state machine; O05–O10 make it recoverable.
3. N/T integrate the directional edges and the Continue rule (O03/D03 first).
4. L/G can run alongside N/T but must finish before packaged acceptance.
5. P01–P02 are the failing-before/new-after regression; P03–P12 run on the new
   APK.
6. A01–A06 run only on the frozen exact hash; R01–R11 follow A06.

## 10. Reconciliation with earlier plans

| Area | Earlier plan/evidence | This audit | Disposition |
| --- | --- | --- | --- |
| Nine supplied originals + large second-page local source | T01–T03, transitions.json | All ten roles now inspected locally; remote container identity is still unverified | Covered for content; D01 wording/provenance gate remains |
| Three text reverses | T03, transitions.json, reverse proofs | 105/91/76 frames verified; silent video-only outputs | Covered; audio decision D02 remains |
| Opening integration | T04 was open | Current source still plays the old recording at 2 s; no loading-page reference | Missed; O01–O10 |
| Continue after navigation | Not explicit in prior checklist | Current code seeks to a still instead of playing the supplied 1.045 s clip | Missed; N06/D03 |
| Wrong opening end | Not explicit | `handleEnded`, tick and suspend still use `OPENING.end` 38.8 s | High; O04/L03/P06 |
| Four navigation edges | T04–T05 partly | `choiceClip` covers the four supplied edges, but no current packaged proof | Partial; N01–N07/P04 |
| Three forward + three reverse text edges | T03–T05 partly | Asset mapping exists; runtime and endpoint geometry not proven | Partial; T01–T09/P04 |
| Boundaries/no wrap | T04–T05 | Arrow pairs return null at endpoints, but `aria-disabled` is still a focusable no-op | Partial; N04/T01–T06/G04 |
| Persisted choices/footer variants | U03/U04 | Existing checks assert hardcoded boundaries; new clips/1080p not tested | Partial; N05/T07–T08/G03 |
| Audio | Not explicit | Originals are AAC; reverses are silent; current code has no policy | Missed; D02/L06/P07 |
| Startup/Instagram | B/D scopes | Unchanged in current evidence but not rerun on a new APK | Rerun; P08/A03 |
| Final audit roster | Old two-Sol-only instruction | Latest requirement adds fresh Kimi and DeepSeek exact-hash reviews | Superseded; A01–A06 |
| Release/checksums/old downloads | R06, R12–R15 | Still open; no new APK or publication | Open; R01–R11 |
| Physical Android | B11/U09 | No device available | BLOCKED, not a pass |
| Reset wording | Last caption | Conflicts with persistence; no reset screen in clip | DECISION D04; no invented reset |
| Pages deploy/prank payoff | Prior scope | Unchanged | Out of scope |

“Better in our own” additions: separate local-export provenance from remote-byte
identity; make the 38.8-second wrong-end regression explicit; test Continue as a
supplied clip rather than a still; treat silent derived reverses as an audio
policy decision; add 1080p reverse and footer-variant geometry; require four
current exact-hash audits; and verify the published download rather than only
the local APK.

## 11. Bottom line

The media content is now locally available and the directional mapping is
coherent. The remaining work is integration and proof: the current app still
uses the old opening; the Continue clip is bypassed; the old 38.8-second end
logic is incompatible with the new 8.917/27.869-second clips; audio parity and
the final reset caption are unresolved; and no new APK or exact-hash audit
exists. This document therefore does not claim completion, release readiness,
publication, or physical-device acceptance.
