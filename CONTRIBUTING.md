# Contributing

This is an unofficial interactive console preview. It does not run or emulate
GTA VI, and it must not present the deferred payoff as finished. Read
[`README.md`](README.md), [`RELEASES.md`](RELEASES.md) and [`NOTICE.md`](NOTICE.md)
before changing behaviour or assets.

## Report a bug or request a feature

- Use the [bug report](.github/ISSUE_TEMPLATE/bug_report.yml) or
  [feature request](.github/ISSUE_TEMPLATE/feature_request.yml) form.
- Search existing issues and reproduce on the newest build listed in
  [`RELEASES.md`](RELEASES.md) before filing.
- Include the version, versionCode, APK SHA-256, Android version, device and exact
  steps. Say whether the build came from a Release, a commit-pinned APK or a
  local build.
- Do not paste API keys, account credentials, private file paths or personal data.
- Report security problems through [`SECURITY.md`](SECURITY.md), not a public
  issue.
- Do not attach third-party game, Sony, Instagram or other copyrighted media.

## Development environment

React renders the interface in Android WebView. Vite builds the Rust state
machine into `console.wasm` and bundles it with the local artwork and videos.
Required local tools are:

- Node.js with `--disable-wasm-trap-handler` support, the dependencies declared
  in `package-lock.json`, and `unzip`
- Rust stable, Cargo, the `wasm32-unknown-unknown` standard library and the
  `wasm-bindgen` CLI on `PATH` (exactly 0.2.130, matching the Rust crate)
- JDK 17, Gradle 8.10.2 and Android SDK Platform 35, with Build Tools 34.0.0
  for the Android Gradle plugin and 35.0.0 for the artifact checks
- Python 3 for the APK checks; Pillow for the separate image checks
- Playwright on the build host for packaged-browser checks; it is not an app
  dependency

On a new host, export `JAVA_HOME` for JDK 17, `GRADLE_BIN` as the full path to
Gradle 8.10.2's executable and `ANDROID_HOME` for the SDK. With approved network
access, run these setup commands from the repository root before going offline:

```bash
npm ci
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version '=0.2.130' --locked
cargo fetch --locked --manifest-path crates/console-core/Cargo.toml
sdkmanager 'platforms;android-35' 'build-tools;34.0.0' 'build-tools;35.0.0'
"$GRADLE_BIN" -p android --no-daemon -Pandroid.builder.sdkDownload=false assembleDebug
```

The one-time Gradle build primes the cache for Android Gradle plugin 8.7.0
and its dependencies. Keep the same Gradle user home (`GRADLE_USER_HOME`,
normally `~/.gradle`), `node_modules`, Cargo cache and SDK for offline builds.
Use `npm run apk` below to bundle the actual web assets and build offline.

For browser checks, point `PLAYWRIGHT_MODULE` at the host project's `package.json`.
Set `AAPT2_BIN` and `APKSIGNER_BIN` if the Android tools aren't on the
checker’s default paths.

## Build and test

`npm run apk` writes `android/app/build/outputs/apk/debug/app-debug.apk`.
The APK in `public/` is a frozen baseline. The [build script](scripts/build-apk.sh)
leaves it untouched. Run these checks from the repository root:

```bash
npm run apk
npm run check:core
npm run check:native
npm run check:artifact
npm run check:apk
git diff --check
```

For a saved APK, pass `-- /path/to/build.apk` to `npm run check:artifact`
and `npm run check:apk`. Use the matching `dist-app/` and processed Wasm build.
The artifact gate requires the preview signing certificate. An APK signed
with your own debug key will fail that identity check.

`check:apk` includes startup, playback, setup and live controls. The old
`check:startup` command is now `check:legacy-startup` and only tests the
recorded interface. `check:legacy-apk`, `check:legacy-artifact` and the
directional transition checks also belong to the earlier preview.

`npm run apk` builds the debug APK with Gradle offline and SDK downloads
disabled. Do not start `npm run dev` or `npm run preview` for packaged tests; the
checks read APK assets in memory. Do not run `npm run deploy:pages` unless the
owner has separately approved regenerating and deploying `docs/`.

Chromium checks do not execute Android WebView, Activity lifecycle, the hardware
decoder or intents. A passing host suite is not Android hardware acceptance, and
must not be described as one.

Keep preview and APK evidence separate. A preview-tree digest is not an APK
SHA-256; label the mode, exact inputs and fresh output directory for each run.
Negative controls against an old preview do not prove failure on an old APK.
Preserve failed runs: an isolated passing rerun does not resolve an intermittent
failure. `reviews/verification-v1.8-preview.1.json` covers the recorded preview only.

## Rust console core

The [Rust library](crates/console-core/) manages routes, playback attempts and
preference changes. Vite runs Cargo offline with the lockfile, generates web
bindings in `crates/console-core/target/bindgen/`, bundles the JavaScript and
emits `console_core_bg.wasm` as `dist-app/console.wasm`. To refresh the bindings
and test them without building an APK, run:

```bash
npm --offline run build:app
npm --offline run check:core
```

`npm run check:core` runs `node --disable-wasm-trap-handler scripts/check-live-core.mjs`
against those generated files. Check the native library and Wasm target with Clippy:

```bash
cargo test --offline --locked --manifest-path crates/console-core/Cargo.toml
cargo clippy --offline --locked --manifest-path crates/console-core/Cargo.toml --all-targets -- -D warnings
cargo clippy --offline --locked --manifest-path crates/console-core/Cargo.toml --target wasm32-unknown-unknown --all-targets -- -D warnings
```

These tests supply playback events and storage results directly. They do not
run the Android player or write preferences on a device.

## Pull requests

Keep each pull request focused on one problem. Changes should preserve the
supplied homepage, recording, startup clip and branding; no replacement artwork,
stock footage, skip button or extra player toolbar should be introduced without
explicit owner approval.

Before opening a pull request:

- [ ] Reproduce the bug or describe the user problem with a concrete case.
- [ ] Keep the change small and consistent with the existing app architecture.
- [ ] Add or update a regression that fails without the fix where practical.
- [ ] Run the relevant checks on the packaged APK and record the SHA-256.
- [ ] Update `CHANGELOG.md` for user-visible changes and `RELEASES.md` if artifact
      availability or known issues change.
- [ ] Leave `docs/`, deployment configuration and production signing unchanged
      unless that work was explicitly requested.
- [ ] Confirm there are no secrets, personal data or unlicensed assets in the diff.

The owner may decline changes that expand the product beyond the supplied
artwork, conflict with the deferred payoff, or cannot be verified in the available
environment.

## Assets, licensing and third-party material

The repository has **no repository-wide open-source license**. Supplied GTA VI,
PlayStation/PS5, Instagram and other third-party names, artwork, recordings and
logos have no documented redistribution grant. Do not add a `LICENSE` file,
relicense the project, or assume that public repository hosting grants reuse
rights. See [`NOTICE.md`](NOTICE.md).

Do not submit new third-party media, fonts, trademarks, code or screenshots unless
you can document the right to contribute them and their compatibility with this
project. Open an issue before contributing substantial code or any asset so the
ownership and licensing question can be settled first.

Preserve supplied AAC audio rather than adding invented sounds. The three locally
derived text-size reverse clips are intentionally silent (D02). The PS5 intro
runs once at app startup before Home, not on every Play.

## Support

Use GitHub issues for reproducible bugs and scoped feature requests. There is no
guaranteed response time. Security reports follow [`SECURITY.md`](SECURITY.md).
