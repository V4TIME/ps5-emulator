# Security policy

## Supported versions

No production-supported version exists yet. Security reports are accepted for the
newest candidate and any debug build linked from [`RELEASES.md`](RELEASES.md).
Older builds are archived for history and receive no fixes. A passing audit of an
older APK does not establish that a newer candidate is safe, and vice versa.

## Report a vulnerability

Please use GitHub's private vulnerability reporting on the repository's
**Security** tab (**Report a vulnerability**) when it is available. If private
reporting is not enabled, open a minimal public issue asking the owner for a
private channel; do not include exploit details, credentials or personal data in
that issue.

Include:

- affected version, versionCode and APK SHA-256;
- Android version, device and WebView version if relevant;
- a clear impact statement and reproduction steps;
- whether the issue requires a malicious page, a modified APK, a physical device
  or user interaction with the external Follow link;
- any suggested fix, if you have one.

Do not test against systems or accounts you do not own. Do not download media or
dependencies from untrusted mirrors to reproduce a report.

## Scope

In scope:

- the bundled APK's WebView origin, asset serving, navigation policy, Back and
  lifecycle handling;
- the approved external-profile link policy;
- local settings handling and malformed saved data;
- APK packaging, permissions, exported components and signing metadata;
- source or build scripts that could leak secrets or include unintended files.

Out of scope:

- the external Instagram app or website, Android/WebView itself, and the device
  vendor's software;
- social-engineering or prank expectations (the app is intentionally a prank);
- copyright, trademark or media-licensing disputes — see [`NOTICE.md`](NOTICE.md);
- missing production signing, store distribution or hardware acceptance, which
  are known release gates rather than vulnerabilities.

## Security model and known limits

- The Android package requests **no permissions**, including Internet. It serves
  bundled files from an internal HTTPS origin and does not start a localhost
  server.
- External navigation is blocked except for a user-activated, main-frame,
  non-redirect GET to the exact approved Instagram profile. The external
  browser/app has its own security and privacy model.
- The app is **debug-signed**. Do not treat the signature as a production trust
  signal or install an APK from an unverified mirror. Compare its SHA-256 with the
  value in the corresponding verification record or Release notes.
- Host checks use Chromium with APK assets routed in memory. They do not execute
  Android WebView, Activity callbacks, intents or the hardware decoder.
- The repository owner controls publication. A commit, tag or Release must be
  verified independently; this policy does not claim that one exists.

## Disclosure

Please allow reasonable time for a fix and coordinated disclosure. Do not publish
working exploit details before the owner has confirmed a remediation plan. There
is no guaranteed response or fix timeline.
