# Privacy

Last updated: 15 December 2026

This policy primarily covers the current Android APK. It does not certify the
frozen legacy website under `docs/` or the version 1.0 online wrappers, which may
contact remote hosts or media and are not covered by the current APK's offline
guarantees. The app is an unofficial recording-backed prank, not GTA VI emulation
and not a cloud service.

## Summary

The Android app does not require an account, does not show ads, does not contain
analytics or crash reporting, and requests **no Android permissions**. It does not
upload gameplay, recordings, contacts, location, camera, microphone or files. All
playback media and interface assets are bundled in the APK.

The app can open the owner's approved Instagram profile in an external app or
browser when the user taps **FOLLOW ME**. That external service receives the
request and applies its own privacy policy.

## Data stored on the device

The app uses local WebView storage to remember:

- Settings such as navigation, text and subtitle sizes, brightness, audio,
  controls, accessibility options and clock format.
- Local player nicknames, the selected player, avatar choices, optional
  profile photos and bios, and each player's favorite games.

**Choose photo** opens Android's document picker for one local JPEG or PNG.
The app reads your selection to prepare a preview. Saving keeps a cropped
192 × 192 JPEG thumbnail, not the original file, its location or ongoing
access to your photos. A bio is plain text (up to 160 characters). Anyone
using these local players can see their profiles. To clear a photo or bio,
choose **Remove photo** or erase the bio in **User profile**, then tap
**Save profile**. This does not change the original file.

These profiles are not online accounts. The app does not save search terms or
send these records to the project owner or an analytics service. Compatible
records from earlier versions may be restored and retained. You can remove
local records by clearing the app's storage or uninstalling it.

If the app cannot read a record, it warns you and keeps changes to that data
for the session only. If a player save fails, subsequent player changes are
also temporary. If a settings save fails, you can retry, use the changes for
this session or go back.

Android's manifest enables system backup (`android:allowBackup="true"`). If the
device's backup service is enabled, Android may include app data in the user's
operating-system backup according to the device and Google account settings. The
app itself does not perform that backup or receive the data. Users who do not want
this should disable device backup or exclude the app in Android settings.

## Network activity

- The APK requests no Internet permission and does not start a localhost server.
  Bundled files are read directly from the APK.
- The app blocks navigation outside its bundled origin.
- Tapping **FOLLOW ME** sends an intent to open the exact approved Instagram
  profile in an installed app or the system browser. The profile URL includes a
  query parameter approved by the owner. Instagram/Meta and the browser then
  process the request under their own policies.
- The app does not contact Instagram itself and does not load remote images,
  fonts, scripts or trackers.

## Legacy website and 1.0 wrappers (not audited)

The committed `docs/` GitHub Pages build is a **frozen legacy website**, not the
current APK. It contains nine legacy YouTube references, and its old flow may load
third-party media or contact remote hosts. It is not covered by the current APK's
no-Internet or offline guarantees, and no Pages audit, deployment or privacy
review is claimed here. Do not infer that the legacy site has no cookies,
analytics, third-party requests or security issues.

The version 1.0 online wrappers have the same limitation: they are historical
WebView wrappers with no bundled web assets and may contact remote hosts. They are
not representative of the current APK.

GitHub, as host, may process request logs and technical data under GitHub's
privacy statement. Those logs and the legacy site are outside this project's
verified scope.

## Third parties

- **GitHub** hosts the repository, Releases and Pages site.
- **Instagram/Meta** receives a visit only if the user activates the Follow link.
- **Google/Android** provides the operating system, WebView and optional device
  backup.

These services are not controlled by this project. Their privacy policies apply
to their processing.

## Children and sensitive data

The current app has no account or personal-data submission form. Do not enter
personal, sensitive or confidential information into issue reports.
Bug reports should contain only the build identity and technical reproduction
details needed to investigate.

## Changes and contact

Material changes will be reflected in this file. For privacy questions, open a
GitHub issue without personal data. For security vulnerabilities, follow
[`SECURITY.md`](SECURITY.md) instead of posting details publicly.
