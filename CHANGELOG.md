# Changelog

Notable changes to the recording-backed PS5-style prank app. Versions are the
Android `versionName`; every build listed here is debug-signed. Inclusion in this
file does not mean a build was published, approved for release, or tested on
Android hardware. See [`RELEASES.md`](RELEASES.md) for artifact availability and
known blockers. Older 1.0/1.2 committed builds are indexed there; this changelog
starts at the first fully offline audited release.

## 1.8-preview.1 — transition APK pre-release — 2026-12-13

### Packaged transition changes

- Integrated ten supplied cropped clips and three locally derived text-size
  reverses for opening and adjacent forward/reverse choices.
- Unified the Small-text held frame across settled choices and re-entry, and
  corrected cancellation/rollback handling. Transition sampling and focused
  recovery coverage were strengthened.
- Replaced the startup source with the owner's exact **1,108,956-byte** PS5 upload,
  SHA-256 `f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9`.
  It remains 7.549 seconds and plays once at app startup before Home, not on
  every Play. Supplied AAC is preserved; the three derived text-size reverses
  remain silent under audio decision D02, without invented sounds.
- A fresh focused browser preview passed **31/31**; three negative controls failed
  as intended on earlier preview A. The earlier general-preview edge group was
  **18/19** with an intermittent keyboard failure. Its isolated **1/1** rerun did
  not establish a fix. Full evidence and the preview-tree identity are in
  [audit section 14](reviews/AUDIT.md#14-transition-source-and-replacement-startup--apk-pending).

The offline-built transition APK is **56,870,664 bytes**, SHA-256
`5aac62342c96477cf52608b0d0cd606405761e9d2a915445d2926875c1697cec`,
compiled Android 1.8 / code 9. It passed 169 fresh artifact checks and 64 current
native JVM assertions, **23/23 startup, 31/31 transitions and 71/71 full console**;
the original startup harness failure and full passing rerun are both retained.
Full packaged-browser results and logs have their own
[verification record](reviews/verification-v1.8-preview.1.json). The owner has
authorized GitHub APK pre-release publication. No historical total below is
transferred to the new artifact, and no physical Android pass is claimed.

### Earlier 1.8 changes — candidates 1–3

#### Added

- The supplied 7.549-second PS5 startup plays once per app load before the home
  screen, with Retry/Resume and Continue-to-home recovery. Back/Escape can leave
  the startup.
- A reserved **FOLLOW ME** row with the supplied Instagram artwork links only to
  the owner's approved profile. The native app opens that exact profile through
  the system browser/app; other pages and schemes remain blocked.
- Alpha-preserving GTA and Instagram branding and ten launcher/browser icons
  derived from the supplied artwork, without replacing the artwork itself.

#### Changed

- The opening handoff displays an opaque decoded still before changing media
  source or time, preventing source-frame strips from appearing during seeking.
- Native resume reconciliation is armed only after a real pause, avoiding a
  first-resume pause request against the starting intro.
- External-link handling is restricted to a user-activated, top-level,
  non-redirect GET for the approved profile.

#### Fixed

- Pending opening/setup seeks survive an app switch instead of being lost.
- A visible playback pause offers Retry recovery instead of silently resetting
  to home.
- Keyboard activation and focus are preserved for the new Follow link.
- Bundled CSS image URLs resolve against the document base, so gutter artwork
  does not request missing files.

### Release status and remaining limitations

- **Debug-preview repository push and APK pre-release are owner-authorized.**
  Verification scopes and known limitations remain explicit; this is not stable,
  production-signed, third-party-rights-cleared or Android-device-approved software.
- **Candidate 2 is superseded.** A second independent audit reproduced a
  medium-severity cancelled-transition defect: after Back cancels a suspended
  Continue, a later app resume can revive the cancelled destination.
- **Historical candidate 3 passed its recorded software scopes.** It is 13,351,742
  bytes, SHA-256
  `5ba35bf2bf6bc7b53d03e8b534274ff116ad5cc5a8247fdf42eb015d97ae38c9` (1.8 /
  code 9). Sol1 passed 68/68 packaged console plus targeted, decoded-anchor,
  resume-edge and cross-scene checks; Sol2 passed 22/22 startup/Follow; Kimi
  passed 95/95 artifact, 55/55 JVM, 18/18 native and the signature/manifest
  checks. All three verdicts are technical PASS within reviewed scope, pre-release
  only for that older still-based flow and earlier startup input. The transition
  build does not reuse that identity or those totals.
- The owner's corrected approximately 101 KB Instagram / 11 KB GTA originals are
  not confirmed locally. Current logo sources are provisional.
- No compatible Android device/emulator is available. WebView/Activity
  lifecycle, decoder/audio, intents, cutouts, TalkBack and launcher masks remain
  unverified. Media redistribution rights are not cleared.
- The app remains debug-signed and the deferred prank payoff remains out of
  scope. This candidate must not be described as a stable release.

## 1.7 — audited local build, not published — 2026-12-11

### Added

- Retry playback at the interrupted scene and Start from beginning at the home
  photo, both retaining supported preferences.
- A persistent session-only warning when settings cannot be read or written;
  malformed saved data is not silently overwritten.
- Independent decoded-frame fixtures for 15 source frames.

### Changed

- Play starts at **2.0 seconds** and stops at **38.8 seconds**, after the recorded
  home transition and before the setup fade.
- Continue and Back seek directly to saved choices instead of replaying the
  recording's demonstration of other options.
- Navigation, UI text size, subtitle size and brightness persist across reload,
  Back/Continue, Retry and restart. Brightness is a 0–30 filter; Restore default
  changes brightness only.
- Continue/Back hit areas follow the selected text-size frame at their actual
  label and icon coordinates.
- Background/foreground recovery decodes the saved choice before exposing
  controls and does not autoplay.

### Fixed

- Playback no longer begins at timestamp zero or replays option changes.
- Text-size selection is persisted rather than reset.
- Retry controls are present after a playback failure.
- Focus and keyboard operation survive scene and option changes.

## 1.6 — archived build — 2026-12-11

### Fixed

- Lost video-frame callbacks no longer skip checkpoints or finish at the end in
  error; an independent media-time poll complements frame callbacks.
- Silent decoder stalls are bounded by a 20-second foreground-work watchdog with
  usable recovery.
- Seeks wait for decoded data and the exact target time; missing completion
  events are polled instead of stranding the scene.
- Late frame callbacks cannot override Back or mark the wrong checkpoint.
- Keyboard focus returns to the primary action after Continue, Back, option
  selection or error recovery.
- Android fullscreen cleanup is null-safe and detaches the WebView during
  Activity destruction.

### Changed

- Native hardening covers explicit cleartext rejection, file-URL and popup
  restrictions, debug-only WebView inspection, and renderer-loss cleanup.
- The packaged suite expanded to 40 checks; artifact, native and coordinate
  checks ran against the exact APK hash.

## 1.5 — archived build — 2026-12-10

### Fixed

- Natural media end no longer races a `pause` before `ended` and leaves the flow
  stuck before the final checkpoint; three event-order variants pass.
- Stale playing/error/ended events cannot disable a new watchdog or force the
  wrong error state.
- The launcher icon uses the supplied GTA wordmark rather than a substitute mark.

### Changed

- Version identity moved to 1.5 / versionCode 6 across package, lockfile, Gradle
  and user agent.
- The build uses installed Vite, Gradle `--offline` and disabled SDK downloads.
- Android hardening rejects cleartext, file URLs and popups; the package requests
  no network permission.

## 1.4 — archived build — 2026-12-10

### Added

- A self-contained offline APK: bundled React build and recording served from
  `appassets.androidplatform.net` without a localhost server.
- Precise checkpoint seeking, byte-range media responses, bounded loading/seek
  recovery, and a tested Back/lifecycle matrix.
- 49 named, in-bounds, non-overlapping source-artwork hit areas.

### Fixed

- Backgrounding during initial fetch, stranded loading/playback states, failed
  Blob reuse, rapid-tap races, stale media events and native Back handling.
- Home uses the supplied 1280×751 photo; the recording remains uncropped 16:9.
- External navigation and the obsolete Internet permission were removed from the
  native wrapper.

### Known limitations at the time

- Later v1.5 work fixed a natural-end checkpoint race that remained in v1.4.
- Chromium-hosted checks do not execute Android WebView or Activity code.
