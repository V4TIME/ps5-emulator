# What changed

[Android download and release details](RELEASES.md)

## v2.1-preview.1 · 14 Dec 2026

- Tap **Games** to expand the Home row. Move between covers, open details and return to the same title with **Back**. Other titles are for browsing; GTA VI opens the setup preview.
- Search the library and save favorites per local player. Each player has a nickname and avatar. Renaming another player keeps the active player’s avatar intact.
- **Play Game** shows a short, cancelable launch animation. The connection message is simulated. **••• → Setup** skips the opening videos.
- Navigation and UI Text Size now play the supplied transitions. **Reduce motion** changes choices immediately and keeps keyboard focus on an enabled arrow. Resuming a Media replay returns focus to **Close**.
- Improved Home spacing with large text and display cutouts. **FOLLOW ME** stays at the right edge and opens [@anandhan.apk](https://www.instagram.com/anandhan.apk?cnvx=Nm1vM3Zwc3JwMm0z) when tapped.

## v1.9-preview.1 · 13 Dec 2026

- Replaced the recorded Home and setup menus with live controls driven by Rust. Browse Media, search the library, switch local players and try the control previews in Settings.
- Centered the videos on black, removed the blurred sides and kept the last frame visible while the next clip loads. **FOLLOW ME** fits in the right margin on wide screens and is also available in **Game options**.
- Fixed a double tap on **Continue** skipping a setup step. Text size, subtitles, minimap and app brightness have live previews. If saving fails, retry or apply your changes for this session.
- Fixed short replays, stale video events and the brightness preview applying the same setting twice. Pausing the camera preview now freezes its direction until you resume.
- Switching profiles selects the new player for renaming. Arrow keys skip hidden links, and **Back** from a paused opening returns to the screen that launched it.

## v1.8-preview.1 · 13 Dec 2026

- The PS5 startup plays once before Home. Pressing **Play Game** goes straight to the opening.
- The navigation and text-size arrows now play short animations in both directions. The three reverse text-size clips are silent.
- Returning to **Small** text shows the same preview each time. Back cancels a transition even if you switch apps and return later.
- **Follow Me** opens Instagram or your browser. The console preview itself works offline and requests no Android permissions.

## Earlier test builds · No public APK

- **v1.8 candidates:** Introduced startup, the Follow link and playback recovery after switching apps. These used still images for setup changes.
- **v1.7:** Added **Retry playback** and **Start from beginning**. Navigation, text size, subtitles and brightness carry over between sessions. A warning appears if settings can only be kept for the current session.

## Earlier public builds

- **v1.6:** Recovered from stalled playback and kept keyboard focus on the next action after Continue or Back.
- **v1.5:** Fixed a case where the recording ended before the last setup screen appeared. Updated the app icon.
- **v1.4:** Removed the Internet permission and improved loading, scene changes and Android Back.
- **v1.2:** Moved the home screen and recording into the APK so they could open offline.
- **v1.0:** The first app opened the website. Later builds added fullscreen video and improved how links and Back worked.
