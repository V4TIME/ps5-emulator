use console_core::{
    Action::{self, *},
    Choice::{self, AlwaysOn, Compass, Dynamic},
    Console, Effect, Focus, MediaId, Record, Rejected, Restore, SaveId, SaveStatus, Screen, View,
};

fn handled(console: &mut Console, action: Action) {
    assert_eq!(console.dispatch(action), Ok(None), "{action:?}");
}

fn rejected(console: &mut Console, actions: &[Action]) {
    let before = console.view();
    for &action in actions {
        assert_eq!(console.dispatch(action), Err(Rejected), "{action:?}");
        assert_eq!(console.view(), before, "{action:?} changed the view");
    }
}

fn games(console: &Console, applied: Choice, save: SaveStatus) {
    let view = console.view();
    assert_eq!(view, View { screen: Screen::Games, applied, save });
    assert_eq!(view.focus_hint(), Some(Focus::Play));
}

fn recovery(console: &Console, screen: Screen, applied: Choice, save: SaveStatus) {
    assert_eq!(console.view(), View { screen, applied, save });
    assert_eq!(console.view().focus_hint(), Some(Focus::Retry));
}

fn navigation(console: &Console, applied: Choice, draft: Choice, save: SaveStatus) {
    let screen = Screen::Navigation { draft };
    assert_eq!(console.view(), View { screen, applied, save });
}

fn launch(restore: Restore) -> (Console, MediaId) {
    let (console, token) = Console::start(restore).expect("fresh intro ID");
    assert_eq!(console.view().screen, Screen::Boot);
    (console, token)
}

fn boot(restore: Restore) -> Console {
    let (mut console, token) = launch(restore);
    handled(&mut console, IntroEnded(token));
    console
}

fn play(console: &mut Console) -> MediaId {
    let result = console.dispatch(Play);
    let Ok(Some(Effect::StartOpening(token))) = result else {
        panic!("Play did not start an opening: {result:?}");
    };
    assert_eq!(console.view().screen, Screen::Opening);
    assert_eq!(console.view().focus_hint(), None);
    token
}

fn enter(console: &mut Console) {
    let token = play(console);
    handled(console, OpeningEnded(token));
}

fn setup(restore: Restore) -> Console {
    let mut console = boot(restore);
    enter(&mut console);
    console
}

fn save(console: &mut Console, action: Action, choice: i32) -> (SaveId, Record) {
    let before = console.view();
    let result = console.dispatch(action);
    let Ok(Some(Effect::Save { token, record })) = result else {
        panic!("{action:?} did not authorize a write: {result:?}");
    };
    assert_eq!(record, Record { version: 1, choice });
    assert_eq!(console.view(), View { save: SaveStatus::Saving, ..before });
    assert_eq!(console.view().focus_hint(), None);
    (token, record)
}

#[test]
fn intro_completes_once_and_cannot_bypass_games() {
    let (mut console, token) = launch(Restore::Missing);
    assert_eq!(console.view().focus_hint(), None);
    rejected(
        &mut console,
        &[Play, Next, Continue, Retry, RetryMedia, UseForSession, OpeningEnded(token)],
    );
    handled(&mut console, IntroEnded(token));
    games(&console, Dynamic, SaveStatus::Ready);
    rejected(
        &mut console,
        &[IntroEnded(token), MediaFailed(token), Previous, Continue, Retry, RetryMedia, UseForSession],
    );
}

#[test]
fn back_at_games_requests_exit_without_changing_the_view() {
    let mut console = boot(Restore::Missing);
    assert_eq!(console.dispatch(Back), Ok(Some(Effect::ExitRequested)));
    games(&console, Dynamic, SaveStatus::Ready);
}

#[test]
fn back_is_blocked_while_saving_and_requests_exit_after_success() {
    let mut console = setup(Restore::Missing);
    handled(&mut console, Next);
    let (token, _) = save(&mut console, Continue, 1);
    rejected(&mut console, &[Back]);
    handled(&mut console, SaveSucceeded(token));
    games(&console, Compass, SaveStatus::Saved);
    assert_eq!(console.dispatch(Back), Ok(Some(Effect::ExitRequested)));
    games(&console, Compass, SaveStatus::Saved);
}

#[test]
fn back_skips_intro_and_a_late_intro_end_cannot_interrupt_play() {
    let (mut console, boot) = launch(Restore::Missing);
    assert_eq!(console.dispatch(Back), Ok(Some(Effect::CancelIntro(boot))));
    games(&console, Dynamic, SaveStatus::Ready);
    rejected(&mut console, &[IntroEnded(boot), MediaFailed(boot)]);
    let token = play(&mut console);
    rejected(&mut console, &[IntroEnded(boot), OpeningEnded(boot), MediaFailed(boot)]);
    handled(&mut console, OpeningEnded(token));
    navigation(&console, Dynamic, Dynamic, SaveStatus::Ready);
}

#[test]
fn intro_failure_retries_only_the_intro_and_retires_the_failed_id() {
    let (mut console, first) = launch(Restore::Record(Record { version: 1, choice: 2 }));
    handled(&mut console, MediaFailed(first));
    recovery(&console, Screen::IntroRecovery, AlwaysOn, SaveStatus::Ready);
    rejected(
        &mut console,
        &[IntroEnded(first), MediaFailed(first), Play, Continue, Retry, UseForSession],
    );

    let result = console.dispatch(RetryMedia);
    let Ok(Some(Effect::StartIntro(retry))) = result else {
        panic!("expected an intro retry, got {result:?}");
    };
    assert_ne!(retry, first);
    assert_eq!(console.view().screen, Screen::Boot);
    assert_eq!(console.view().focus_hint(), None);
    rejected(
        &mut console,
        &[RetryMedia, MediaFailed(first), IntroEnded(first), OpeningEnded(retry)],
    );
    handled(&mut console, IntroEnded(retry));
    games(&console, AlwaysOn, SaveStatus::Ready);
    rejected(&mut console, &[MediaFailed(retry), IntroEnded(retry)]);
}

#[test]
fn back_from_intro_recovery_returns_to_play_without_cancelling_twice() {
    let (mut console, intro) = launch(Restore::Unreadable);
    handled(&mut console, MediaFailed(intro));
    recovery(&console, Screen::IntroRecovery, Dynamic, SaveStatus::SessionOnly);
    handled(&mut console, Back);
    games(&console, Dynamic, SaveStatus::SessionOnly);
    rejected(&mut console, &[RetryMedia, IntroEnded(intro), MediaFailed(intro)]);
}

#[test]
fn only_the_active_opening_can_create_a_draft() {
    let mut console = boot(Restore::Missing);
    let old = play(&mut console);
    let opening_view = console.view();
    rejected(&mut console, &[Play, Continue, Next, Retry, UseForSession]);
    assert_eq!(console.dispatch(Back), Ok(Some(Effect::CancelOpening(old))));
    games(&console, Dynamic, SaveStatus::Ready);
    rejected(&mut console, &[OpeningEnded(old), MediaFailed(old)]);
    let active = play(&mut console);
    assert_ne!(old, active);
    // Rendering the same player must not reveal an ID to substitute in a late callback.
    assert_eq!(console.view(), opening_view);
    rejected(&mut console, &[OpeningEnded(old), MediaFailed(old), IntroEnded(active), Play]);
    handled(&mut console, OpeningEnded(active));
    handled(&mut console, Next);
    rejected(
        &mut console,
        &[
            OpeningEnded(active), OpeningEnded(old), IntroEnded(old), MediaFailed(active),
            MediaFailed(old), RetryMedia, Play,
        ],
    );
    navigation(&console, Dynamic, Compass, SaveStatus::Ready);
}

#[test]
fn opening_retry_preserves_the_restored_choice_and_allows_one_save() {
    let mut console = boot(Restore::Record(Record { version: 1, choice: 1 }));
    games(&console, Compass, SaveStatus::Ready);
    let first = play(&mut console);
    handled(&mut console, MediaFailed(first));
    recovery(&console, Screen::OpeningRecovery, Compass, SaveStatus::Ready);

    let result = console.dispatch(RetryMedia);
    let Ok(Some(Effect::StartOpening(retry))) = result else {
        panic!("expected an opening retry, got {result:?}");
    };
    assert_ne!(retry, first);
    assert_eq!(console.view().screen, Screen::Opening);
    rejected(&mut console, &[MediaFailed(first)]);
    handled(&mut console, OpeningEnded(retry));
    navigation(&console, Compass, Compass, SaveStatus::Ready);

    handled(&mut console, Next);
    navigation(&console, Compass, AlwaysOn, SaveStatus::Ready);
    let (write, _) = save(&mut console, Continue, 2);
    rejected(&mut console, &[Continue, Retry]);
    handled(&mut console, SaveSucceeded(write));
    games(&console, AlwaysOn, SaveStatus::Saved);
    rejected(&mut console, &[SaveSucceeded(write), Continue]);
}

#[test]
fn repeated_opening_failures_require_fresh_ids_and_preserve_session_only_choice() {
    let mut console = setup(Restore::Unreadable);
    handled(&mut console, Next);
    handled(&mut console, UseForSession);
    let mut active = play(&mut console);
    let mut retired = Vec::new();
    for _ in 0..2 {
        handled(&mut console, MediaFailed(active));
        retired.push(active);
        recovery(&console, Screen::OpeningRecovery, Compass, SaveStatus::SessionOnly);
        rejected(
            &mut console,
            &[OpeningEnded(active), MediaFailed(active), Play, Retry, Continue, UseForSession],
        );

        let result = console.dispatch(RetryMedia);
        let Ok(Some(Effect::StartOpening(next))) = result else {
            panic!("expected an opening retry, got {result:?}");
        };
        assert!(!retired.contains(&next));
        assert_eq!(console.view().screen, Screen::Opening);
        assert_eq!(console.view().focus_hint(), None);
        rejected(&mut console, &[RetryMedia, Play, IntroEnded(next)]);
        for &old in &retired {
            rejected(&mut console, &[MediaFailed(old), OpeningEnded(old)]);
        }
        active = next;
    }
    handled(&mut console, OpeningEnded(active));
    navigation(&console, Compass, Compass, SaveStatus::SessionOnly);
    rejected(&mut console, &[MediaFailed(active), Continue, Retry]);
}

#[test]
fn back_from_opening_recovery_returns_to_play_and_rejects_late_errors() {
    let mut console = boot(Restore::Record(Record { version: 1, choice: 1 }));
    let failed = play(&mut console);
    handled(&mut console, MediaFailed(failed));
    recovery(&console, Screen::OpeningRecovery, Compass, SaveStatus::Ready);
    handled(&mut console, Back);
    games(&console, Compass, SaveStatus::Ready);
    rejected(&mut console, &[RetryMedia, MediaFailed(failed), OpeningEnded(failed)]);

    let active = play(&mut console);
    rejected(&mut console, &[MediaFailed(failed), OpeningEnded(failed)]);
    handled(&mut console, OpeningEnded(active));
    navigation(&console, Compass, Compass, SaveStatus::Ready);
}

#[test]
fn arrows_preview_all_three_choices_without_wrapping_or_applying() {
    let mut console = setup(Restore::Missing);
    navigation(&console, Dynamic, Dynamic, SaveStatus::Ready);
    assert_eq!(console.view().focus_hint(), Some(Focus::Navigation));
    rejected(&mut console, &[Previous, Retry, UseForSession]);
    handled(&mut console, Next);
    navigation(&console, Dynamic, Compass, SaveStatus::Ready);
    handled(&mut console, Next);
    navigation(&console, Dynamic, AlwaysOn, SaveStatus::Ready);
    rejected(&mut console, &[Next]);
    handled(&mut console, Previous);
    navigation(&console, Dynamic, Compass, SaveStatus::Ready);
    handled(&mut console, Previous);
    navigation(&console, Dynamic, Dynamic, SaveStatus::Ready);
}

#[test]
fn back_discards_the_draft_before_reentry() {
    let mut console = setup(Restore::Missing);
    handled(&mut console, Next);
    navigation(&console, Dynamic, Compass, SaveStatus::Ready);
    handled(&mut console, Back);
    games(&console, Dynamic, SaveStatus::Ready);
    enter(&mut console);
    navigation(&console, Dynamic, Dynamic, SaveStatus::Ready);
}

#[test]
fn commit_then_cancel_restores_only_the_acknowledged_record_on_relaunch() {
    let mut console = setup(Restore::Missing);
    handled(&mut console, Next);
    handled(&mut console, Next);
    let (token, record) = save(&mut console, Continue, 2);
    navigation(&console, Dynamic, AlwaysOn, SaveStatus::Saving);
    handled(&mut console, SaveSucceeded(token));
    games(&console, AlwaysOn, SaveStatus::Saved);
    rejected(&mut console, &[SaveSucceeded(token), SaveFailed(token), Continue]);

    enter(&mut console);
    navigation(&console, AlwaysOn, AlwaysOn, SaveStatus::Ready);
    handled(&mut console, Previous);
    handled(&mut console, Back);
    games(&console, AlwaysOn, SaveStatus::Ready);
    let relaunched = setup(Restore::Record(record));
    navigation(&relaunched, AlwaysOn, AlwaysOn, SaveStatus::Ready);
}

#[test]
fn cancelling_a_new_opening_does_not_report_the_previous_save_as_new() {
    let mut console = setup(Restore::Missing);
    handled(&mut console, Next);
    let (write, _) = save(&mut console, Continue, 1);
    handled(&mut console, SaveSucceeded(write));
    games(&console, Compass, SaveStatus::Saved);

    let media = play(&mut console);
    assert_eq!(console.view().save, SaveStatus::Ready);
    assert_eq!(console.dispatch(Back), Ok(Some(Effect::CancelOpening(media))));
    games(&console, Compass, SaveStatus::Ready);
    rejected(&mut console, &[OpeningEnded(media), SaveSucceeded(write)]);
}

#[test]
fn authorized_write_cannot_be_cancelled_reissued_or_resolved_by_another_token() {
    let mut console = setup(Restore::Missing);
    let (old, _) = save(&mut console, Continue, 0);
    handled(&mut console, SaveSucceeded(old));
    let media = play(&mut console);
    handled(&mut console, OpeningEnded(media));
    handled(&mut console, Next);
    rejected(&mut console, &[SaveSucceeded(old), SaveFailed(old)]);
    let (write, _) = save(&mut console, Continue, 1);
    assert_ne!(write, old);
    rejected(
        &mut console,
        &[
            Back, Continue, Retry, RetryMedia, UseForSession, Previous, Next, Play,
            IntroEnded(media), OpeningEnded(media), MediaFailed(media), SaveSucceeded(old),
            SaveFailed(old),
        ],
    );
    handled(&mut console, SaveSucceeded(write));
    games(&console, Compass, SaveStatus::Saved);
}

#[test]
fn failure_keeps_the_preview_and_retry_requires_a_fresh_acknowledgement() {
    let mut console = setup(Restore::Record(Record { version: 1, choice: 2 }));
    handled(&mut console, Previous);
    let (failed, _) = save(&mut console, Continue, 1);
    let saving_view = console.view();
    handled(&mut console, SaveFailed(failed));
    navigation(&console, AlwaysOn, Compass, SaveStatus::Failed);
    assert_eq!(console.view().focus_hint(), Some(Focus::Retry));
    rejected(
        &mut console,
        &[Continue, Previous, Next, RetryMedia, SaveSucceeded(failed), SaveFailed(failed)],
    );

    let (retry, record) = save(&mut console, Retry, 1);
    assert_ne!(failed, retry);
    assert_eq!(console.view(), saving_view);
    rejected(&mut console, &[SaveSucceeded(failed), SaveFailed(failed), Retry, Continue, Back]);
    navigation(&console, AlwaysOn, Compass, SaveStatus::Saving);
    handled(&mut console, SaveSucceeded(retry));
    games(&console, Compass, SaveStatus::Saved);
    rejected(&mut console, &[SaveSucceeded(retry), SaveFailed(retry)]);
    let relaunched = setup(Restore::Record(record));
    navigation(&relaunched, Compass, Compass, SaveStatus::Ready);
}

#[test]
fn back_after_failure_discards_the_unsaved_choice_and_late_success() {
    let prior = Record { version: 1, choice: 1 };
    let mut console = setup(Restore::Record(prior));
    handled(&mut console, Previous);
    let (token, _) = save(&mut console, Continue, 0);
    handled(&mut console, SaveFailed(token));
    handled(&mut console, Back);
    games(&console, Compass, SaveStatus::Ready);
    rejected(&mut console, &[SaveSucceeded(token), Retry, UseForSession]);
    enter(&mut console);
    navigation(&console, Compass, Compass, SaveStatus::Ready);
    let relaunched = setup(Restore::Record(prior));
    navigation(&relaunched, Compass, Compass, SaveStatus::Ready);
}

#[test]
fn session_only_apply_leaves_the_prior_successful_save_for_relaunch() {
    // A non-default prior save catches a restore that just defaults to zero.
    for (prior, applied) in [(0, Dynamic), (1, Compass)] {
        let mut console = setup(Restore::Missing);
        for _ in 0..prior {
            handled(&mut console, Next);
        }
        let (first, persisted) = save(&mut console, Continue, prior);
        handled(&mut console, SaveSucceeded(first));
        games(&console, applied, SaveStatus::Saved);
        enter(&mut console);
        for _ in prior..2 {
            handled(&mut console, Next);
        }
        let (write, _) = save(&mut console, Continue, 2);
        rejected(&mut console, &[SaveSucceeded(first), SaveFailed(first)]);
        handled(&mut console, SaveFailed(write));
        navigation(&console, applied, AlwaysOn, SaveStatus::Failed);
        handled(&mut console, UseForSession);
        games(&console, AlwaysOn, SaveStatus::SessionOnly);
        rejected(&mut console, &[SaveSucceeded(write), Retry]);
        enter(&mut console);
        navigation(&console, AlwaysOn, AlwaysOn, SaveStatus::SessionOnly);
        rejected(&mut console, &[Continue, Retry]);

        handled(&mut console, Previous);
        navigation(&console, AlwaysOn, Compass, SaveStatus::SessionOnly);
        handled(&mut console, UseForSession);
        games(&console, Compass, SaveStatus::SessionOnly);
        enter(&mut console);
        navigation(&console, Compass, Compass, SaveStatus::SessionOnly);
        rejected(&mut console, &[Continue, Retry]);

        let relaunched = setup(Restore::Record(persisted));
        navigation(&relaunched, applied, applied, SaveStatus::Ready);
    }
}

#[test]
fn unreadable_save_allows_session_only_setup_without_editing_the_default() {
    let mut console = setup(Restore::Unreadable);
    navigation(&console, Dynamic, Dynamic, SaveStatus::SessionOnly);
    handled(&mut console, UseForSession);
    games(&console, Dynamic, SaveStatus::SessionOnly);

    enter(&mut console);
    navigation(&console, Dynamic, Dynamic, SaveStatus::SessionOnly);
    rejected(&mut console, &[Continue, Retry]);
}

#[test]
fn invalid_or_unreadable_records_never_authorize_a_write() {
    // Only the test host holds bytes. The reducer receives the decoded scalars
    // or an explicit read failure, even when the old record has extra fields.
    let cases: &[(&[u8], Restore)] = &[
        (b"\x00\xff{", Restore::Unreadable),
        (b"0:1", Restore::Record(Record { version: 0, choice: 1 })),
        (b"2:1:future\n", Restore::Record(Record { version: 2, choice: 1 })),
        (b"1:-1", Restore::Record(Record { version: 1, choice: -1 })),
        (b"1:3", Restore::Record(Record { version: 1, choice: 3 })),
        (b"1:257", Restore::Record(Record { version: 1, choice: 257 })),
    ];
    for &(original, restore) in cases {
        let mut bytes = original.to_vec();
        let (mut console, token) = launch(restore);
        assert_eq!(console.view().save, SaveStatus::SessionOnly, "{restore:?}");
        handled(&mut console, IntroEnded(token));
        games(&console, Dynamic, SaveStatus::SessionOnly);
        enter(&mut console);
        navigation(&console, Dynamic, Dynamic, SaveStatus::SessionOnly);
        handled(&mut console, Next);
        for action in [Continue, Retry, UseForSession] {
            let before = console.view();
            let result = console.dispatch(action);
            if let Ok(Some(Effect::Save { record, .. })) = result {
                bytes = format!("{}:{}", record.version, record.choice).into_bytes();
            }
            assert_eq!(bytes, original, "{action:?} overwrote {restore:?}");
            if action == UseForSession {
                assert_eq!(result, Ok(None));
            } else {
                assert_eq!(result, Err(Rejected));
                assert_eq!(console.view(), before);
            }
        }
        games(&console, Compass, SaveStatus::SessionOnly);
        enter(&mut console);
        navigation(&console, Compass, Compass, SaveStatus::SessionOnly);
        handled(&mut console, Back);
        games(&console, Compass, SaveStatus::SessionOnly);
        enter(&mut console);
        rejected(&mut console, &[Continue, Retry]);
    }
}

#[test]
fn replacing_the_console_invalidates_all_previous_attempts() {
    let (mut old, old_intro) = launch(Restore::Missing);
    let boot_view = old.view();
    handled(&mut old, IntroEnded(old_intro));
    let old_media = play(&mut old);
    handled(&mut old, OpeningEnded(old_media));
    let (old_write, _) = save(&mut old, Continue, 0);
    handled(&mut old, SaveFailed(old_write));

    let (mut current, current_intro) = launch(Restore::Record(Record { version: 1, choice: 0 }));
    assert_ne!(old_intro, current_intro);
    assert_eq!(current.view(), boot_view);
    rejected(&mut current, &[IntroEnded(old_intro), MediaFailed(old_intro)]);
    handled(&mut current, IntroEnded(current_intro));
    let media = play(&mut current);
    rejected(&mut current, &[OpeningEnded(old_media), MediaFailed(old_media)]);
    handled(&mut current, OpeningEnded(media));
    let (write, _) = save(&mut current, Continue, 0);
    rejected(&mut current, &[SaveSucceeded(old_write), SaveFailed(old_write)]);
    handled(&mut current, SaveSucceeded(write));
    games(&current, Dynamic, SaveStatus::Saved);
}
