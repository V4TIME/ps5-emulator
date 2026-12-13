# Releases

This file indexes builds and download routes. It does not create a GitHub
Release, tag, deployment or production-signed distribution. The repository owner
controls publication and must verify repository visibility before treating any
link below as public.

> **Current build: v1.8-preview.1 transition APK.** All 13 transition files and
> the replacement owner-supplied startup are packaged. The owner explicitly
> authorized the GitHub push and APK pre-release on 2026-12-13. Current verification
> is separate from candidate 3; physical Android acceptance and media rights are
> not established. This is not a stable or production-signed release.

All indexed APKs are **debug-signed**. Current source targets Android 7.0+
(`minSdk 24`), landscape, with no declared Android permissions; the current
APK's compiled metadata and pinned debug signature are verified. Historical
builds differ: the three 1.0 wrappers are online-only; **v1.0 and v1.2 declare
Internet permission**, while v1.4–v1.6 and the current APK do not. Earlier recording
builds predate later native hardening. Inspect the exact source commit before
installing an archived APK. The app is an unofficial recording-backed prank, not
GTA VI emulation. Release signing, store distribution and the deferred prank
payoff are not approved.

## Current and local builds

| Build | Code | Artifact status | Size (bytes) | SHA-256 | Download |
| --- | ---: | --- | ---: | --- | --- |
| 1.8-preview.1 | 9 | Owner-authorized transition debug preview; see current verification below | 56,870,664 | `5aac62342c96477cf52608b0d0cd606405761e9d2a915445d2926875c1697cec` | [Release APK](https://github.com/V4TIME/ps5-emulator/releases/download/v1.8-preview.1/ps5-emulator-v1.8-preview.1.apk) |
| 1.8 candidate 3 | 9 | Previous still-based APK; historical scopes only | 13,351,742 | `5ba35bf2bf6bc7b53d03e8b534274ff116ad5cc5a8247fdf42eb015d97ae38c9` | Local historical snapshot; not the current repository APK |
| 1.8 candidate 2 | 9 | **Superseded; do not distribute** | 13,351,743 | `e314fada7bdebe77f125434000bf17f00437340a266518960a27831e89335527` | Not published |
| 1.7 | 8 | Audited local build; no source commit contains this APK | 11,693,081 | `bb79c0443efe776bac7aafa53bd26ac54e740fb4610ec91e89d6bc8b79238057` | Local artifact only; no standalone committed download |

The pre-release tag is `v1.8-preview.1`; Android's compiled version remains
1.8 / code 9. See the [GitHub release](https://github.com/V4TIME/ps5-emulator/releases/tag/v1.8-preview.1)
for publication status, APK, checksums and verification logs. The current record is
[`reviews/verification-v1.8-preview.1.json`](reviews/verification-v1.8-preview.1.json);
none of its results is inherited from candidate 3. All candidate 1/2/3 audit
records and seven older committed APK/source links are preserved.

## Historical committed APKs

These are the seven exact APK blobs present in repository history. The embedded
versions are preserved, including three distinct builds that all identify as
version **1.0 / code 1**. The source commit is the only disambiguator; the latest
1.0 commit is `88316dd`. All seven passed APK v2 signature and ZIP metadata checks
with certificate SHA-256
`c32eab9666db3cd9c2ae98e6932f04ed082d989b73a13e8dfd20d864e1326f51`; that is
metadata evidence, not behavior, Android-hardware or support approval.

| Embedded version | Code | Source commit | Date | Size (bytes) | SHA-256 | APK |
| --- | ---: | --- | --- | ---: | --- | --- |
| 1.6 | 7 | [`13f3483`](https://github.com/V4TIME/ps5-emulator/tree/13f3483fd8e70d5466d54c6baeb87c5576f001bf) | 2026-12-11 | 11,730,029 | `df924f63f47ca08826c143370f668d53a5b37c7d837d79277d5b316af5bda9da` | [Download](https://github.com/V4TIME/ps5-emulator/raw/13f3483fd8e70d5466d54c6baeb87c5576f001bf/public/ps5-emulator.apk) |
| 1.5 | 6 | [`ec00790`](https://github.com/V4TIME/ps5-emulator/tree/ec0079021b23a9afe8daac399df2bd45913de6bf) | 2026-12-10 | 11,670,064 | `e270fb4e2210a14f84fe9f01da15f6724308a02529ef57a2fe4c60818aa093ad` | [Download](https://github.com/V4TIME/ps5-emulator/raw/ec0079021b23a9afe8daac399df2bd45913de6bf/public/ps5-emulator.apk) |
| 1.4 | 5 | [`be9d7ca`](https://github.com/V4TIME/ps5-emulator/tree/be9d7ca72f040566dc63aa48122148870e7bbbd2) | 2026-12-10 | 11,728,102 | `77366e86897362cfd9f779fad7e3fc9811c67e328390d8db59f6db906736d45c` | [Download](https://github.com/V4TIME/ps5-emulator/raw/be9d7ca72f040566dc63aa48122148870e7bbbd2/public/ps5-emulator.apk) |
| 1.2 | 3 | [`351f0a5`](https://github.com/V4TIME/ps5-emulator/tree/351f0a5f50849fb64331f6e087f6f951355e3582) | 2026-12-09 | 11,529,736 | `705b5bdcae436e3130057f4c0cb5701bdf53aa0b09598058536f9b0a9fa86e17` | [Download](https://github.com/V4TIME/ps5-emulator/raw/351f0a5f50849fb64331f6e087f6f951355e3582/public/ps5-emulator.apk) |
| 1.0 | 1 | [`88316dd`](https://github.com/V4TIME/ps5-emulator/tree/88316ddb158334b40a058e7804d394952fb55fa8) (latest 1.0) | 2026-12-08 | 64,091 | `85bcba5e389b7aaa3ebfe1858b9ba40882f354d99466a5cdc8e36c9e406203a6` | [Download](https://github.com/V4TIME/ps5-emulator/raw/88316ddb158334b40a058e7804d394952fb55fa8/public/ps5-emulator.apk) |
| 1.0 | 1 | [`f290c2b`](https://github.com/V4TIME/ps5-emulator/tree/f290c2b110a90ce4d09d1e9deb07f51a1c37d89e) | 2026-12-08 | 63,480 | `2f6ae269a39426824128a293a56e5df2e10fcd351df4134fb51c3c02815f7693` | [Download](https://github.com/V4TIME/ps5-emulator/raw/f290c2b110a90ce4d09d1e9deb07f51a1c37d89e/public/ps5-emulator.apk) |
| 1.0 | 1 | [`1285e37`](https://github.com/V4TIME/ps5-emulator/tree/1285e37095b7aea1a2552ac8a417e38265ccb9e0) | 2026-12-08 | 61,871 | `70ff518065d8e1295cf1763de11db49819d362072a53031a1c550a175917b72d` | [Download](https://github.com/V4TIME/ps5-emulator/raw/1285e37095b7aea1a2552ac8a417e38265ccb9e0/public/ps5-emulator.apk) |

The commit-pinned links work only if the repository, commit and raw-file access
are public. The repository has **no root license**; these commit links remain
the indexed download route for old versions. There
is no need to create seven separate GitHub Releases just to preserve history,
because each exact blob is pinned to its source commit. If a Release is used, it
must attach the exact APK and publish its SHA-256.

## Transition preview: packaged build

Ten supplied cropped clips plus three locally derived text-size reverse clips
now drive the opening and directional choices. Source corrections include the
canonical Small-text held frame, cancellation/rollback recovery and stronger
transition sampling. Supplied AAC tracks are preserved; the three derived
text-size reverses are intentionally silent (audio decision D02). No replacement
or invented sounds are added.

The current startup input is `public/ps5-startup.mp4`: **1,108,956 bytes**,
SHA-256 `f5d7cd1525398495a878169d32edbad3ed1802a4a85a11a3df92477abb1149c9`,
7.549 seconds, 1280×720, 453 AVC frames with AAC audio. It runs once at app
startup before Home, not on every Play. The 169-check artifact verification
confirms this exact startup in the new APK. The Follow destination remains exactly
<https://www.instagram.com/anandha.apk?avpt=Nm1vM3Zwc3JwMm0z>.

Recorded focused preview results are **31/31** on the source snapshot identified
in [audit section 14](reviews/AUDIT.md#14-transition-source-and-replacement-startup--apk-pending).
Three negative controls failed as intended on earlier preview A. Earlier general
preview groups also passed, but the edge group was **18/19** with an intermittent
keyboard failure; an isolated **1/1** rerun is not a fix. These are browser-preview
results, not acceptance of a newly built APK or later source/media changes.

The frozen new APK passed 169 artifact checks, including compiled metadata,
permissions, media inventory and signature; current Java tests passed 35 range/
stream and 29 Follow-policy assertions. Fresh packaged-browser results are
**23/23 startup, 31/31 transitions and 71/71 full console** on the same hash.
The original 22/23 startup run and isolated RED remain logged: only the test's
post-navigation instrumentation was corrected, not app/APK bytes. Physical Android testing remains
unavailable, corrected-logo identity is provisional and redistribution rights
are not cleared. Owner-authorized hosting does not establish a third-party rights
grant or hardware approval.
Production signing, store publication and Pages deployment remain separate.

## Historical v1.8 candidates

Candidates 1–3 introduced the earlier startup/Follow, alpha-branding and
opening-handoff/recovery work. Their startup input was **1,104,136 bytes**
(`da71f4…`), not the replacement payload above. Candidate-1 evidence and identity
are retained in [the audit](reviews/AUDIT.md#12-historical-v18-supplied-startup-transparent-branding-and-follow-link).

Candidate 2 passed its then-existing software suites, but the second audit found a
medium-severity stale resume target: Back cancels a suspended Continue, then a
later app resume can revive the cancelled destination. The earlier passing totals
do not override that finding.

Candidate 3 (13,351,742 bytes, SHA-256
`5ba35bf2bf6bc7b53d03e8b534274ff116ad5cc5a8247fdf42eb015d97ae38c9`, v1.8 /
code 9) contains the minimal fix and passed its final software audits on that exact
APK. Public, Gradle and immutable snapshot bytes matched at that audit.

- **Sol1 (GPT-6.1 Sol):** 68/68 full packaged console PASS; targeted 3/3;
  independent decoded anchors 15/15; extra resume edges 5/5; cross-scene
  cancellation 7/7; normal-speed exposure 2.000000–38.742771 s with 0
  out-of-window samples; 0 fixable failures. The regression "Back cancels a
  suspended pending seek across later app switches" fails on immutable candidate
  2 (`e314fada…`) and passes on candidate 3; the positive pending-resume case
  passes on both.
- **Sol2:** 22/22 startup/Follow PASS, no new app bug. Repository snapshot checks
  passed apart from three low-severity documentation issues, now corrected.
- **Kimi K3.1 Pro:** 95/95 artifact, 55/55 JVM, 18/18 native source, 4/4 static
  cancellation/native interplay, 34/34 DEX tokens, 8/8 compiled manifest, fresh
  valid v2 signature with the same debug certificate.
- **Owner:** lint 0 errors / 3 reviewed warnings; independent branding rerun
  49/49 with RGBA preserved.

All three earlier auditors returned **technical PASS within reviewed scope,
pre-release only** for that still-based candidate. Those are historical results,
not approval of the new transitions or replacement startup. Candidate 3 is not
stable and has not been published as a release asset.

## Archived builds

Older builds are kept for history and download testing, not as supported
software. They contain known defects fixed later, and they were never validated
on physical Android in this workspace.

| Version | Known issues and archival warning |
| --- | --- |
| 1.7 | Lacks the startup and Follow features. The opening/pending-seek and visible-pause fixes that led to v1.8 are absent. No source commit, tag or Release asset exists; the verified APK is a local previous-candidate artifact. |
| 1.6 | Play can start at timestamp zero; Continue can replay recorded choices; text size is not persisted; Retry controls are absent. These were fixed in 1.7. |
| 1.5 | Missed frame/seek callbacks, silent stalls, stale callbacks and keyboard-focus loss were fixed in 1.6. |
| 1.4 | Natural-end checkpoint race was fixed in 1.5. The earliest fully offline audited build. |
| 1.2 | Pre-audit recording-backed interface with bundled assets but retained Internet permission; playback, lifecycle and native-wrapper fixes from 1.4 and later are absent. |
| 1.0 (all three builds) | Online WebView wrappers with **zero bundled web assets**. They depend on the old online flow and must not be promoted as offline APKs. The three blobs are preserved separately under the source commits above; the latest is `88316dd`. |

Do not report a bug from an archived build as a current regression without
reproducing it on the current candidate. Android may refuse to install a lower
`versionCode` over a newer build; uninstall only after backing up anything you
need. Clearing app data removes local preferences.

## Verification and source

- [Current v1.8-preview.1 verification](reviews/verification-v1.8-preview.1.json)
- [Historical v1.8 verification record](reviews/verification-v1.8.json) — candidate 2 is
  superseded; candidate 3 passed its final software audits (pre-release only).
- [v1.7 verification record](reviews/verification-v1.7.json)
- [v1.6 verification record](reviews/verification-v1.6.json)
- [v1.5 verification record](reviews/verification-v1.5.json)
- [Full audit history](reviews/AUDIT.md) — historical APK identities and current source-preview evidence.
- [Machine-readable archive inventory](reviews/release-history.json) and [SHA-256 checksums](SHA256SUMS)
- [Rights and licensing status](NOTICE.md)

Each historical row above links to its source tree; its APK link resolves the
exact blob at that commit. v1.2 and v1.4–v1.6 are offline builds; the three 1.0
builds are not. Archived source may not build with the current toolchain. Check
out the exact commit and read that commit's README before building; do not assume
the current build script is backward compatible.

## Publishing a release

The owner has already authorized debug-preview source publication; no additional
approval round is required for that push. This does not authorize Pages deployment
or establish production, hardware or legal acceptance. For the replacement APK:

1. Build the candidate from frozen source and record version, versionCode, size and
   SHA-256. Do not require a byte-identical rebuild: debug APK signature timestamps
   can differ even from unchanged source, and this project makes no reproducible-
   build/determinism claim.
2. Verify the exact APK and all active source inputs, then commit the coherent
   source. Record the source commit and tag only after the verified artifact is
   frozen. If source changes, rebuild and re-audit rather than reusing old totals.
3. Run the full packaged, startup, artifact, native, branding and signature
   checks on that exact APK. Attach the verification record, not an old result.
4. After exact-artifact verification, use the proposed `v1.8-preview.1` only as a
   pre-release for the confirmed version/code, not as a stable release. Keep its
   identity and known-issue wording consistent with this file; source-push
   authorization is not evidence that an asset has been published.
5. Attach the APK and a checksum file. State that it is debug-signed and that no
   production signing or store approval exists.
6. Update `README.md`, `CHANGELOG.md`, `RELEASES.md` and the verification record
   together. Do not regenerate or deploy `docs/` as part of a release unless that
   separate deployment is approved.
7. Download the published asset once and verify its hash before announcing it.
