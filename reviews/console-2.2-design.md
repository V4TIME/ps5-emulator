# Console 2.2 — Fresh and Personalized Home

**Local Android APK · 15 December 2026.** The owner chose C: both Home experiences, Fresh by default, and requested implementation including the following changes. Base: `v2.1-preview.1` (`e3de9f1`), Android 2.1 (13).

### Builder-check rulings

- A session-only setup completion leaves the last durable checkpoint intact; only a durable completion clears it.
- Continue from a saved setup step follows the normal page history. Back returns to the preceding setup page and discards only the current draft.
- The two clips in one Opening replay are one recent video entry. The checkpoint retains the active clip and position, while the recent item retains the original selection.

## Owner additions — supersede the earlier draft

Use the top right safe corner for the existing logo-first Follow. Add photo selection, editing a bio, replacing or removing a photo in User profile, keeping the existing nickname, favorites and avatar controls. Photos are chosen locally with Android's document picker and only a cropped, compressed 192px thumbnail is stored. No account or external upload.

Remove subtitle-size controls from the setup flow and Settings → UI; the recorded v2.1 subtitle-size value remains readable during migration, but becomes unused. The recording's own subtitles are baked in. Replace the custom setup Brightness page and Ready to go with interactive overlays on the supplied `public/gta6-opening.mp4`: brightness at 65.8–74.6s, the Finish setup prompt at 75–78.2s, and Controller from 79.2s through the video end at 82.416s. Keep the regular Settings → Display app-brightness option. Continue from the recorded controller screen into interactive phone control practice; no extra footage, uploads or character gameplay.

Use near-black #080912, source violet #24182e, focus #ffffff, active #ff77ae and cool #a8e4ff with local Inter. Preserve visible game imagery, put D-pad/stick and action clusters near the thumbs, outline a pressed target, keep the center clear. Test at 640×320 including insets. Map D-pad/stick to context movement, ×/A to confirm, ○/B to Back, □/X to scheme switch, △/Y to pause/resume, and Settings to local controller settings. Continue leads to phone-control practice. The touch surface is specific to this stage, not another dashboard-card row.

## Intent and approaches

Someone trying the app for the first time should see the supplied artwork and be able to tap Play immediately. A returning player should be able to pick up the opening or setup where they left it, even after closing the app. Both use the same controls and saved records.

- **Fresh only:** preserves the reference composition, but hides returning players' shortcuts inside Control Center.
- **Personalized only:** puts saved places in reach immediately, but exposes the last player's activity on the shared Home screen.
- **Both (chosen):** Settings → UI → Home screen switches between Fresh and Personalized. One shared Home adapts to the choice rather than maintaining two separate apps. Fresh is the default for new installs, upgrades and UI reset. The setting applies to this device. Changing it changes visibility, not the saved records.

## What players see

The 7.549-second startup plays once on cold start, then Games opens with **Play Game** in focus. Play always takes the existing cancelable launch path from the beginning. **••• → Setup** still starts at Navigation. Neither silently becomes Continue.

```text
Games   Media                              Search   Settings   Profile   Clock
                 [selected cover]  Title

Logo and description                             (FOLLOW ME is at top right)
Play Game   •••                 [Continue · Text size]   [Recent activity]
Local players   •••                                           Control Center
```

Brackets mark the optional Personalized Home shortcuts.

Fresh keeps the reference layout and omits the two activity shortcuts. Personalized uses available space beside the existing actions for the latest valid Continue card and a recent-title preview opening the recent list. With no activity, show no empty decoration. At compact height or XL text, combine the shortcuts into one **Activity** button with the most recent destination where space permits. It opens the same cards in Control Center. Preserve the expanded Games order and tap targets. Use the supplied artwork and existing Inter type, restrained focus highlights and a short upward slide over a dark translucent background. Reduce motion removes movement. Use safe insets, 44px minimum new targets, and a scrolling inner list instead of shrinking controls or shifting video.

**Control Center** opens from a labelled icon, keyboard shortcut or controller Menu/Start. On Home the bottom panel has Continue, Recent activity, Favorites, Switch player and Quick settings. Switching players updates the cards immediately. Recent games open Details; recent videos start in Media replay. Back from those destinations returns to the invoking panel or card, then Back restores the previous Home selection. Preserve the ordinary expanded-row Back and exit sequence.

On other settled screens, including stable setup steps and loaded opening/replay, the panel offers quick controls and Close. Use the same volume, mute, app brightness, Reduce motion, High contrast and Bold focus as Settings. Preserve an active setup draft; omit a quick setting if it would conflict with the current draft. Show Resume for suspended video. Never navigate away from a draft or change players through this panel. Disable opening the panel during startup, launch, loading, setup transitions, recovery, a save operation or another dialog. Keep the fixed top-right logo-first gradient FOLLOW ME visible and avoid covering it. Only the active modal receives input.

## Activity and progress

- Each local player owns up to eight unique recently opened titles or videos, most recent first. Record game Details or a successful Play, and actual video starts in Media, not focus, search, startup, cancelled launches or setup animations. Remember no search terms. Guest activity lasts for this run only. A new player starts empty. Switching and renaming preserve the correct owner's data.
- Keep separate saved places for the main opening/setup journey and a Media replay. Show the newest valid one on Personalized Home and both in the panel. Label the actual clip and time or next setup step. Continue is an explicit action. Opening leads into setup; a replay never does.
- Both modes record activity for the selected player. Starting over replaces the matching saved place only after meaningful progress, never on a launch tap. Save a decoded position after at least two seconds of playback, then about every five seconds, and on pause, Back or app suspension. Preserve the clip identity within the two-clip sequence. One replay selection is one recent item even as the clips advance. Finishing the opening sets Navigation; each confirmed setup step records the next step through controller setup. Completing it clears the main checkpoint. Session-only changes, including completion, leave the durable checkpoint intact. Finishing replay clears only the replay checkpoint. Back steps to the preceding setup page even on resume, without committing a draft. Resume setup with the latest applied app preferences.
- Invalid positions, changed clips or a failed seek must offer a clean restart or Back. Never skip ahead based on a timer. On cold start never auto-resume. On return from another app and after opening the panel over a video, resume only by explicit action. Closing a panel alone leaves the video paused.
- User profile offers **Clear activity** with confirmation for that player only, removing recents and both saved places. Preserve nicknames, avatars, favorites and settings. Settings resets never delete activity. Update the local data disclosure.

## Behavior and architecture

Keep Rust and the existing wasm-bindgen bridge authoritative for mode, eligibility, active owner, bounded recents, checkpoints, panel state, route return and accepted actions. The panel overlays its origin; it does not replace it. Use the existing storage adapter with versioned settings and player records. Migrate all 2.1 preferences, names, active selection, avatars and all 20 favorite bits. Preserve player identity across renames, validate before importing, and retain older or unreadable records intact. Use the established retry/session-only handling for failed settings writes, visible temporary mode for failed player writes, and never persist a session-only setup advance.

Keep a single active playback element per clip. Opening the panel and changing audio must not re-fetch the clip, reset its clock or lose the decoded frame. Apply volume and mute directly. Reject stale callbacks after cancellation, switching, or replacement, including delayed seeks and background/foreground reconciliation. Keep launch time and transition cancellation independent of decorative animation.

Use one input path per physical event: touch, arrows/D-pad, Enter/confirm, Escape/Back/cancel, controller Menu/Start and keyboard `F2` for the panel. Controller shoulder buttons move Settings tabs. Do not consume Android's system Home or volume buttons. Preserve text editing, range controls, native video controls and accessibility navigation. Trap focus in overlays; consume Back once at the top layer and restore the enabled opener or an appropriate fallback. Keep the existing one-step retry/session-only dialog above quick settings when needed.

## Boundaries and acceptance

Local APK 2.2 (14), existing Android WebView, Rust/Wasm, React and offline toolchain. Keep the prior 14 clips plus the supplied long recording, audio policy, centered landscape output, exact Follow link, Credits first, and catalog-only titles. The prank payoff remains deferred. No new dependencies, online services, listening servers or external publication. The separate Pages site is outside this APK design.

Compare the new build with the preserved 2.1 APK. Verify both modes, empty vs populated Home, two-player rename/switch/clear isolation, guest behavior, restored progress across cold launch, storage failures, cancelled and stale media events, quick controls without decoder reload, focus return, controller routing and compact XL cutout layouts. Recheck startup, setup, Follow, Rust, JVM, packaged controls, signature, permissions and migration using the exact APK digest. Record physical Android/controller checks separately. Exact internal IDs, module boundaries, panel breakpoints and easing are implementation choices.
