# Contributing

This is an unofficial, recording-backed prank app. It does not run or emulate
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

The app uses React 18 and Vite 6 for the interface, a small Android WebView
wrapper, and a pinned offline APK build. Required local tools are:

- Node.js with the dependencies declared in `package-lock.json`
- JDK 17, Gradle 8.10.2 and an installed Android SDK with build-tools 35
- Python 3 with Pillow for the artifact/image checks
- Playwright on the build host for packaged-browser checks; it is not an app
  dependency

The audited workflow runs offline after dependencies and SDK components are
installed. Set `JAVA_HOME`, `GRADLE_BIN`, `PLAYWRIGHT_MODULE`, `APK_PATH` and
`AUDIT_OUT` as described in the README when local paths differ.

## Build and test

Run the checks that cover your change. Before proposing a release candidate, run
the complete set against the exact packaged APK, including
`scripts/check-transitions.mjs` for the directional clips:

```bash
node scripts/check-recording.mjs
npm run apk
npm run check:native
npm run check:artifact
npm run check:apk
node scripts/check-transitions.mjs
STARTUP_SHA256=f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9 npm run check:startup
git diff --check
```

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
keyboard failure. The current transition APK identity and fresh results are in
`reviews/verification-v1.8-preview.1.json`; candidate 3's hash and passing totals
apply only to that historical still-based artifact.

The startup hash above identifies the current **1,108,956-byte source input**,
not the APK. Recheck its packaged bytes after rebuilding. The former
1,104,136-byte startup (`da71f4…`) belongs to the earlier candidate history.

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

The owner has authorized the current repository push and debug APK pre-release;
another approval round is not required for that scoped publication. Exact-APK
claims remain tied to recorded checks of that artifact. This does not approve
production signing, store distribution, Pages deployment or unverified hardware
and media-rights claims.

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
