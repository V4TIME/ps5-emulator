<p align="center">
  <img src="public/icon-192.png" width="96" height="96" alt="GTA VI fan-project icon with transparent background">
</p>

# GTA 6 — PS5-style prank interface

A self-contained Android fan project built around the owner's supplied console
recording and home artwork. Tap the original controls, move between recorded
setup choices, and keep your preferences between sessions.

**Not a game emulator.** This app does not run GTA VI, connect to a cloud gaming
service or download game files. It is unofficial and is not affiliated with
Rockstar Games, Take-Two, Sony or Instagram. The prank ending is deferred.

[APK downloads](RELEASES.md) · [Changelog](CHANGELOG.md) ·
[Report a bug](https://github.com/V4TIME/ps5-emulator/issues/new/choose) ·
[Build from source](#build-from-source)

## Download

**v1.8-preview.1 — Android 7.0+ · landscape · debug-signed pre-release**

The new APK contains all ten supplied cropped clips, three locally derived
text-size reverses and the replacement PS5 startup. This is an owner-authorized
preview, not a stable, production-signed or Android-device-approved release.

- **[Download the APK](https://github.com/V4TIME/ps5-emulator/releases/download/v1.8-preview.1/ps5-emulator-v1.8-preview.1.apk)**
- [Release notes and verification logs](https://github.com/V4TIME/ps5-emulator/releases/tag/v1.8-preview.1)
- [Repository APK](public/ps5-emulator.apk)
- [Old versions, exact source commits and known issues](RELEASES.md)
- [Checksums](SHA256SUMS) · [Machine-readable archive](reviews/release-history.json)

| Current transition preview APK | Value |
| --- | --- |
| Android version / code | **1.8 / 9** |
| Package | `com.v4time.ps5emulator` |
| APK size | **56,870,664 bytes** |
| SHA-256 | `5aac62342c96477cf52608b0d0cd606405761e9d2a915445d2926875c1697cec` |
| Signature | Valid APK v2; same Android Debug signer as earlier builds |

Fresh checks on this exact APK: **23/23 startup**, **31/31 transitions**,
**71/71 full console**, **169 artifact checks**, **64 native JVM assertions**,
and Android lint **0 errors / 3 reviewed warnings**. Original failed harness
evidence and its correction are retained in the attached logs. These are host
software checks, not physical Android acceptance.

### Install, update and verify

1. Download the APK from this repository or its named GitHub pre-release, not an
   unrelated mirror. A phone does not need Node, a terminal, or a local website.
2. Open the APK in Android's package installer. If necessary, temporarily allow
   installation from that browser/file manager; turn it off again afterward.
3. Open the app in landscape. The supplied PS5 startup plays before home.

Higher version codes with the same signing certificate can normally update an
existing install. A different signer can cause “App not installed”; do not
uninstall without understanding that local preferences may be lost. Android may
block a downgrade to an older archived version. Do not disable Play Protect to
bypass a warning. Actual installation/device behavior has not been verified here.

Optional checksum comparison on a computer (use the downloaded file's name):

```bash
sha256sum ps5-emulator.apk
# Windows PowerShell: Get-FileHash .\ps5-emulator.apk -Algorithm SHA256
```

Compare with the matching build's release note or `SHA256SUMS`. The current v1.8
entry identifies the transition preview above, not old candidate 3. Historical raw links may save the generic
filename `ps5-emulator.apk`; rename it to the indexed version/commit name before
using `sha256sum --check SHA256SUMS` in a folder containing those files.

## Current preview features

These features are bundled in the transition APK above. Current packaged results
and their limits are recorded in [the release verification](reviews/verification-v1.8-preview.1.json);
earlier previews and candidates remain in [the audit history](reviews/AUDIT.md).

- **Supplied PS5 startup:** 7.549 seconds, once per app load, with no normal-play
  toolbar or Skip overlay. It runs before Home, **not on every Play**. Back can
  leave it; interruptions offer recovery. The latest owner-supplied file replaces
  the earlier candidate-3 startup input.
- **Original home and cropped opening:** Play chains the supplied opening clips
  into setup, without replaying unrelated parts of the full demonstration.
- **Directional setup choices:** adjacent navigation and text-size arrows use
  their matching forward/reverse clips. Small text uses one canonical held frame
  for settling and re-entry. Continue and Back retain the selected choices.
- **Saved preferences:** navigation, text size, subtitle size and brightness
  persist. Brightness is a real 0–30 slider; Restore default changes brightness only.
- **Recovery:** Retry playback returns to the failed screen; Start from beginning
  returns to the supplied photo, keeping supported preferences. Cancellation and
  rollback restore the committed choice; later app switches must not revive it.
- **Follow link:** top-right **FOLLOW ME** and the Instagram PNG open the owner's
  [exact approved profile](https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z)
  externally, without covering console controls.
- **Transparent branding:** genuine RGBA PNGs preserve the supplied wordmark and
  proportions; launcher/browser icons contain it without a baked black rectangle.

![Historical candidate-3 home with reserved Follow header](reviews/screenshots/home-v1.8.png)

*Historical candidate-3 packaged-asset Chromium screenshot, not the replacement
transition build, an Android device capture or real GTA VI gameplay. The Play
outline is keyboard focus. See
[screenshot provenance](reviews/screenshots/README.md).*

The opening and setup artwork remain uncropped and undistorted. On wider displays,
a blurred extension of the same supplied artwork fills the gutters. Unsupported
controls say **Update in progress**. Baked-in video labels cannot reflow like a
real game engine; text-size choices use the actual supplied recorded variants.

## Privacy and known limits

- **Pre-release testing limits:** an earlier preview's edge group passed 18/19
  with an intermittent keyboard failure. Its isolated 1/1 rerun did not establish
  a fix. The new APK's static artifact/signature verification passed; current
  packaged-browser outcomes are recorded separately in its verification JSON.
- The **current APK requests no Android permissions**, including Internet. Its
  assets are bundled; it starts no localhost server and needs no deployed site.
- Only a user-activated navigation to the exact approved Instagram profile may
  launch an external app/browser. That app needs its own connection and applies
  its own privacy policy. Settings stay in local WebView storage; Android system
  backup is enabled by the manifest. See [Privacy](PRIVACY.md).
- **Android hardware remains unverified:** Activity/WebView scheduling, process
  recreation, decoder/audio, external intents, display cutouts, TalkBack and OEM
  launcher masks need device acceptance. Host Chromium tests are not device tests.
- The owner's corrected **101 KB Instagram / 11 KB GTA** originals have not been
  identified. Current visually verified alpha sources are provisional; unrelated
  cached images were not substituted. OEM launchers may add their own icon mask.
- The app does not capture/export recordings or provide cross-app media URIs.
  There is no real GTA engine, active cloud service or completed prank ending.
- Legacy v1.0 online wrappers and the frozen Pages site differ from this APK.
  They are not covered by its offline/privacy guarantees. Old APKs are unsupported.

Read [Security](SECURITY.md), [rights/licensing status](NOTICE.md) and
[third-party notices](THIRD_PARTY_NOTICES.md). No repository-wide open-source
license or ownership of the bundled game/console/brand artwork is claimed.

## Build from source

React 18 / Vite 6 supply the UI; a small Java Android wrapper reads bundled
`assets/www` at `https://appassets.androidplatform.net`. That internal origin is
not a listening web server. No runtime dependency on GitHub Pages is involved.

Prepare dependencies from `package-lock.json`, **JDK 17**, **Gradle 8.10.2**,
Android **SDK/build-tools 35** and their offline caches first. The installed-tool
build does not download missing packages or SDK components:

```bash
npm run apk
```

Output: `public/ps5-emulator.apk` and
`android/app/build/outputs/apk/debug/app-debug.apk`. Set `JAVA_HOME` and
`GRADLE_BIN` if needed; defaults in `scripts/build-apk.sh` describe the audited
build host. Configure your local Android SDK path without committing it. Builds
run installed Vite, Gradle `--offline`, and disabled SDK downloads. They produce a
debug APK, not a production-signed store release; byte-identical rebuilds are not
claimed.

### Rust console core (host development)

[`console-core`](crates/console-core/) is a dependency-free Rust library for
the live console prototype. It decides which screen opens, handles playback
attempts and tracks draft and saved navigation choices. The caller plays media
and writes preferences. The Android preview above still uses the recorded UI;
its build does not require Rust.

Run from the repository root with a local Rust toolchain (tested on 1.100.0).
The second command also requires Clippy.

```bash
cargo test --offline --locked --manifest-path crates/console-core/Cargo.toml
cargo clippy --offline --locked --manifest-path crates/console-core/Cargo.toml --all-targets -- -D warnings
```

The tests supply playback events and storage results directly. They exercise
the state machine without running a player or writing device preferences.

### Checks

```bash
node scripts/check-recording.mjs
python3 scripts/prepare-branding.py --check
python3 scripts/make-icons.py --check
npm run check:native
npm run check:artifact
npm run check:apk
node scripts/check-transitions.mjs
STARTUP_SHA256=f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9 npm run check:startup
git diff --check
```

Python image/artifact checks need Pillow. Packaged-browser checks need an existing
Playwright installation; set `PLAYWRIGHT_MODULE` to its `package.json` if different
from the documented build-host default. No app dependency or server is added.
Use `APK_PATH` for a saved candidate and a fresh `AUDIT_OUT` for evidence. The
artifact checker inspects the current public APK and compares it with Gradle and
`dist-app`; it is not a generic old-version checker.

The historical candidate-3 checks are recorded in
[`reviews/verification-v1.8.json`](reviews/verification-v1.8.json). They are not
results for the replacement transition APK. Current preview evidence and detailed
history are in [`reviews/AUDIT.md`](reviews/AUDIT.md), with the acceptance checklist
in [`reviews/TODO.audit.md`](reviews/TODO.audit.md). Superseded candidates and failed
regressions remain documented instead of being overwritten by a passing rerun.

## Repository map

| Path | Purpose |
| --- | --- |
| `src/screens/StartupScreen.jsx` | Supplied startup and bounded recovery |
| `src/screens/OpeningScreen.jsx` | Recording-backed home/setup and lifecycle |
| `src/system/recording.js` | Reviewed frame times and transparent hit areas |
| `src/system/SystemContext.jsx` | Validated local preferences |
| `crates/console-core/` | Standalone Rust state machine and host tests |
| `android/` | Offline wrapper, range handling and exact-profile policy |
| `public/` | Supplied media, real-alpha branding and downloadable APK |
| `scripts/`, `scripts/fixtures/` | Offline build, artifact/JVM/browser tests and originals |
| `reviews/` | Verification identities, audit history and release inventory |

For changes or bug reports, read [Contributing](CONTRIBUTING.md). Historical
APK/source links live in [Releases](RELEASES.md); user-visible changes live in
[Changelog](CHANGELOG.md).

The committed `docs/` directory is a **legacy website snapshot**, not the current
APK source of truth. It is intentionally not regenerated or deployed by this app
release. Development/preview servers stay stopped unless separately requested.
