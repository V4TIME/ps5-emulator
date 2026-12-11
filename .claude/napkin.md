# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-11] Regress fixes against the packaged baseline**
   Do instead: save the prior APK, prove each new test fails on that exact artifact, rebuild, repeat the targeted regressions, then run the full suite against the final APK hash.
2. **[2026-12-11] Video callbacks and media events can go missing or arrive late**
   Do instead: independently poll media-time progress and decoded seek state; check active scene/operation identity before accepting late frame callbacks; fail safely on silent stalls.
3. **[2026-12-09] Separate browser evidence from device verification**
   Do instead: fix and regress loading cancellation, lifecycle and Back input against the packaged app; keep physical Android checks explicitly blocked until hardware is available.
4. **[2026-12-10] Natural media end emits pause before ended**
   Do instead: keep natural-end pauses out of lifecycle suspension and recover the next exact checkpoint even when frame callbacks miss the last frames; regress with suppressed callbacks against the old APK.
5. **[2026-12-10] Audit evidence must identify the tested artifact**
   Do instead: save each final run in a fresh directory with its APK hash, record failures as well as reruns, reject empty test selections, and derive lint totals from the actual report.
6. **[2026-12-09] Verify the recording-backed console**
   Do instead: test Play Game, Continue, Back, recorded navigation choices and pending-control notices in landscape; compare screenshots to decoded source frames.
7. **[2026-12-09] Validate the packaged app, not just development source**
   Do instead: rebuild the APK, verify its signature and bundled video hash, then exercise the production build at mobile and desktop sizes.
8. **[2026-12-09] Media source changes reset playbackRate in tests**
   Do instead: set defaultPlaybackRate as well as playbackRate before loading an accelerated test clip; demonstrate regressions against the saved old APK before claiming fixes.

## Shell & Command Reliability
1. **[2026-12-08] Playwright is external to this app**
   Do instead: import it with `createRequire('/home/kali/website-audit/package.json')`; do not add it to app dependencies.
2. **[2026-12-09] Video seeking needs HTTP Range support**
   Do instead: intercept packaged MP4 requests with byte-range support in browser tests; do not start preview servers or use direct `file://` loading.
3. **[2026-12-09] Browser tests need no listening server**
   Do instead: route the APK's bundled files in-memory with Playwright at the appassets HTTPS origin, including MP4 byte ranges; keep localhost servers stopped.
4. **[2026-12-10] Supplied sources are already cached locally**
   Do instead: use `/tmp/opencode/lodak-photos/` (original photo 6, logo 7) and `/tmp/opencode/gta6-opening-id5.mp4`, or the audited source hashes; never retrieve them remotely without new approval.
5. **[2026-12-10] Untracked files are absent from ordinary git diff checks**
   Do instead: explicitly stage the intended files and run `git diff --cached --check` before committing; do not treat a clean unstaged diff as validation of new audit/test files.

## Domain Behavior Guardrails
1. **[2026-12-09] Use only the supplied artwork**
   Do instead: show the supplied UI photo on home, then use transparent hit areas above the supplied video; never substitute artwork or footage. Unimplemented controls must say “Update in progress”.
2. **[2026-12-09] Android home must not depend on video preloading**
   Do instead: expose the supplied home photo and Play immediately; fetch the bundled clip into a local Blob on Play, and provide bounded loading plus a return-home recovery action.
3. **[2026-12-09] Async cancellation must invalidate late media work**
   Do instead: abort superseded work, reset failed Blob sources, match seek targets, and validate actual paused/error/ended media facts before trusting queued events or disabling the watchdog.
4. **[2026-12-09] Back and lifecycle transitions are part of the main flow**
   Do instead: handle Back on focused buttons and while busy; return exit at home, request React suspension before native pause, avoid explicit pauseTimers, and leave actual WebView scheduling to device verification.
5. **[2026-12-09] Keep the supplied opening local**
   Do instead: serve only `public/gta6-opening.mp4` as setup artwork; never depend on Telegram, YouTube or extra posters for the checkpoint sequence.
6. **[2026-12-09] The provided logo includes the GTA wordmark**
   Do instead: derive every launcher/browser icon from the supplied gta6-logo.jpg using scripts/make-icons.py; do not use the older VI-only substitute.
7. **[2026-12-09] Verify prank reachability separately from playback**
   Do instead: keep the payoff deferred until approved, then trace and test reachability separately; matching video frames alone never proves that the prank works.

## User Directives
1. **[2026-12-10] Publishing is allowed; searching and downloading are not**
   Do instead: use only local files, installed tools and offline caches for builds/tests; permit git push for publication, but no web searches, remote assets, dependency downloads or fetch/pull. Use Gradle `--offline` and local Vite rather than download-capable commands.
2. **[2026-12-10] Deliver the app, not website housekeeping**
   Do instead: finish and provide the installable APK; keep `docs/`, Pages and local websites untouched, and do not count documentation or CI changes as app features.
3. **[2026-12-09] Landscape recording is the current product direction**
   Do instead: use the recording directly as home/setup, keep primary controls working and mark other controls pending; keep unused older screens rather than deleting user work.
4. **[2026-12-10] Keep git publication separate from deployment**
   Do instead: commit/push only when explicitly requested; that approval does not authorize regenerating `docs/`, Pages deployment or production signing. Stage app/assets/tests/audit files explicitly, leaving local skill tooling untouched.
5. **[2026-12-09] Keep APK and Android wrapper intact**
   Do instead: preserve the bundled asset server and rebuild the self-contained APK when changing its UI. Do not restore the obsolete live-site wrapper.
6. **[2026-12-09] Do not leave local websites running**
   Do instead: keep development/preview HTTP servers stopped; ask before starting one for testing. The APK must use bundled assets without a listening web server.
7. **[2026-12-09] Prank ending is deferred until the recorded UI works**
   Do instead: validate the supplied-video interface and Play first; do not restore Rickroll footage or claim the prank is working before the user approves that later phase.
8. **[2026-12-09] Finish local audit work before reporting**
   Do instead: complete fixes, rerun final packaged checks, and mark blocked hardware gates honestly before replying; do not substitute an unfinished checklist for execution.
