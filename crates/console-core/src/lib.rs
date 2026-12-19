//! Host-independent first setup step. Dispatch exactly once, synchronously,
//! per user activation from the current view. Discard queued input from retired
//! views, including [`Action::RetryMedia`]. Execute each returned [`Effect`] once.
//! Only [`Effect::ExitRequested`] authorizes exit.
//!
//! Capture IDs when starting work, including the intro from [`Console::start`].
//! A callback must return its original ID to the issuing runtime, never the
//! latest ID or an ID from a previous module instance. Before stopping playback,
//! verify the attempt still owns the player: a late error must never stop its
//! replacement. Stop the failed attempt before reporting [`Action::MediaFailed`].
//! Temporary suspension is not a terminal failure.
//!
//! Write only the record authorized by [`Effect::Save`]. Report success after
//! commit. Report failure only if the write did not commit and cannot commit
//! later. Without an acknowledgement, [`SaveStatus::Saving`] remains pending;
//! a timeout does not prove failure. [`SaveStatus::Saved`] is feedback until
//! the next [`Action::Play`], never a trigger to write again. [`SaveStatus::SessionOnly`]
//! disables writes for the rest of this console's lifetime, including later visits.
//!
//! # Retrying a failed save
//!
//! ```
//! use console_core::{Action::*, Choice, Console, Effect, Restore, SaveStatus};
//! # fn main() -> Result<(), console_core::Rejected> {
//! let (mut console, intro) = Console::start(Restore::Missing)?;
//! console.dispatch(IntroEnded(intro))?;
//! let Some(Effect::StartOpening(id)) = console.dispatch(Play)? else {
//!     panic!("expected opening");
//! };
//! console.dispatch(OpeningEnded(id))?;
//! console.dispatch(Next)?;
//!
//! let Some(Effect::Save { token, record }) = console.dispatch(Continue)? else {
//!     panic!("expected save request");
//! };
//! console.dispatch(SaveFailed(token))?; // The host confirmed no commit.
//! assert_eq!(console.view().applied, Choice::Dynamic);
//! let Some(Effect::Save { token: retry, record: again }) = console.dispatch(Retry)? else {
//!     panic!("expected retry request");
//! };
//! assert_ne!(retry, token);
//! assert_eq!(again, record);
//! console.dispatch(SaveSucceeded(retry))?; // The host committed the retry.
//! assert_eq!(console.view().save, SaveStatus::Saved);
//! assert_eq!(console.view().applied, Choice::Compass);
//! # Ok(())
//! # }
//! ```

use std::sync::atomic::{AtomicU64, Ordering};

#[cfg(target_arch = "wasm32")]
mod live;

// Share one checked counter across replacement consoles in this runtime.
// Relaxed ordering is enough: the counter publishes no other data.
fn next_id() -> Result<u64, Rejected> {
    static NEXT: AtomicU64 = AtomicU64::new(1);
    let id = allocate_id(&NEXT)?;
    // Reject before changing phase if the host cannot echo this ID exactly.
    #[cfg(target_arch = "wasm32")]
    i32::try_from(id).map_err(|_| Rejected)?;
    Ok(id)
}

fn allocate_id(counter: &AtomicU64) -> Result<u64, Rejected> {
    counter
        .try_update(Ordering::Relaxed, Ordering::Relaxed, |current| {
            current.checked_add(1)
        })
        .map_err(|_| Rejected)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MediaId(u64);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct SaveId(u64);

/// Decoded scalars, not trusted preferences. Report malformed or
/// unrepresentable input as `Restore::Unreadable`, never `Missing`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Record {
    pub version: i32,
    pub choice: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Restore {
    Missing,
    Record(Record),
    Unreadable,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Choice {
    Dynamic = 0,
    Compass = 1,
    AlwaysOn = 2,
}

impl Choice {
    fn decode(value: i32) -> Option<Self> {
        match value {
            0 => Some(Self::Dynamic),
            1 => Some(Self::Compass),
            2 => Some(Self::AlwaysOn),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Screen {
    Boot,
    IntroRecovery,
    Games,
    Opening,
    OpeningRecovery,
    Navigation { draft: Choice },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SaveStatus {
    Ready,
    Saving,
    Saved,
    Failed,
    SessionOnly,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Focus {
    Play,
    Navigation,
    Retry,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct View {
    pub screen: Screen,
    pub applied: Choice,
    pub save: SaveStatus,
}

impl View {
    pub fn focus_hint(&self) -> Option<Focus> {
        match (self.screen, self.save) {
            (Screen::Games, _) => Some(Focus::Play),
            (Screen::IntroRecovery | Screen::OpeningRecovery, _) => Some(Focus::Retry),
            (Screen::Navigation { .. }, SaveStatus::Failed) => Some(Focus::Retry),
            (Screen::Navigation { .. }, SaveStatus::Ready | SaveStatus::SessionOnly) => {
                Some(Focus::Navigation)
            }
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    IntroEnded(MediaId),
    /// Terminal error: the host has already stopped the failed attempt.
    MediaFailed(MediaId),
    /// Restart the failed intro or opening, distinct from a save retry.
    RetryMedia,
    Back,
    Play,
    OpeningEnded(MediaId),
    Next,
    Previous,
    Continue,
    SaveSucceeded(SaveId),
    SaveFailed(SaveId),
    Retry,
    UseForSession,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Effect {
    StartIntro(MediaId),
    CancelIntro(MediaId),
    StartOpening(MediaId),
    CancelOpening(MediaId),
    Save { token: SaveId, record: Record },
    /// Only this effect authorizes exit. A rejected Back must not exit.
    ExitRequested,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Rejected;

// An ID belongs to exactly one active phase. Do not expose it in View:
// a late callback must bring its own ID, not read the current player's.
#[derive(Clone, Copy)]
enum Phase {
    Boot(MediaId),
    IntroRecovery,
    Games,
    Opening(MediaId),
    OpeningRecovery,
    Editing(Choice),
    Saving { token: SaveId, draft: Choice },
    Failed(Choice),
    Saved,
}

pub struct Console {
    phase: Phase,
    applied: Choice,
    session_only: bool,
}

impl Console {
    /// Capture the returned ID when starting the intro.
    pub fn start(restore: Restore) -> Result<(Self, MediaId), Rejected> {
        let restored = match restore {
            Restore::Missing => Some(Choice::Dynamic),
            Restore::Record(Record { version: 1, choice }) => Choice::decode(choice),
            Restore::Unreadable | Restore::Record(_) => None,
        };
        let applied = restored.unwrap_or(Choice::Dynamic);
        let session_only = restored.is_none();
        let intro = MediaId(next_id()?);
        let console = Self { phase: Phase::Boot(intro), applied, session_only };
        Ok((console, intro))
    }

    pub fn view(&self) -> View {
        use Phase::*;
        use Screen::Navigation;

        let idle = if self.session_only {
            SaveStatus::SessionOnly
        } else {
            SaveStatus::Ready
        };
        let (screen, save) = match self.phase {
            Boot(_) => (Screen::Boot, idle),
            IntroRecovery => (Screen::IntroRecovery, idle),
            Games => (Screen::Games, idle),
            Opening(_) => (Screen::Opening, idle),
            OpeningRecovery => (Screen::OpeningRecovery, idle),
            Editing(draft) => (Navigation { draft }, idle),
            Saving { draft, .. } => (Navigation { draft }, SaveStatus::Saving),
            Failed(draft) => (Navigation { draft }, SaveStatus::Failed),
            Saved => (Screen::Games, SaveStatus::Saved),
        };
        View { screen, applied: self.applied, save }
    }

    // The live adapter also saves a navigation choice as part of each full record.
    fn request_save(&mut self, draft: Choice) -> Result<Effect, Rejected> {
        if self.session_only {
            return Err(Rejected);
        }
        let token = SaveId(next_id()?);
        let record = Record { version: 1, choice: draft as i32 };
        self.phase = Phase::Saving { token, draft };
        Ok(Effect::Save { token, record })
    }

    /// Rejection changes nothing and emits no effect. Only a matching write
    /// result can resolve Saving, including when Back arrives before the ack.
    pub fn dispatch(&mut self, action: Action) -> Result<Option<Effect>, Rejected> {
        use Action::*;
        use Choice::*;
        use Phase::*;

        let mut effect = None;
        self.phase = match (self.phase, action) {
            (Boot(id), IntroEnded(done)) if id == done => Games,
            (Boot(id), MediaFailed(failed)) if id == failed => IntroRecovery,
            (Boot(id), Back) => {
                effect = Some(Effect::CancelIntro(id));
                Games
            }
            (IntroRecovery, RetryMedia) => {
                let id = MediaId(next_id()?);
                effect = Some(Effect::StartIntro(id));
                Boot(id)
            }
            (IntroRecovery | OpeningRecovery, Back) => Games,

            (Games | Saved, Back) => return Ok(Some(Effect::ExitRequested)),
            (Games | Saved, Play) | (OpeningRecovery, RetryMedia) => {
                let id = MediaId(next_id()?);
                effect = Some(Effect::StartOpening(id));
                Opening(id)
            }
            (Opening(id), OpeningEnded(done)) if id == done => Editing(self.applied),
            (Opening(id), MediaFailed(failed)) if id == failed => OpeningRecovery,
            (Opening(id), Back) => {
                effect = Some(Effect::CancelOpening(id));
                Games
            }

            (Editing(Dynamic), Next) | (Editing(AlwaysOn), Previous) => Editing(Compass),
            (Editing(Compass), Previous) => Editing(Dynamic),
            (Editing(Compass), Next) => Editing(AlwaysOn),
            (Editing(_) | Failed(_), Back) => Games,

            (Editing(draft), Continue) | (Failed(draft), Retry) => {
                return self.request_save(draft).map(Some);
            }
            (Saving { token, draft }, SaveSucceeded(done)) if token == done => {
                self.applied = draft;
                Saved
            }
            (Saving { token, draft }, SaveFailed(done)) if token == done => Failed(draft),
            (Failed(draft), UseForSession) => {
                self.session_only = true;
                self.applied = draft;
                Games
            }
            (Editing(draft), UseForSession) if self.session_only => {
                self.applied = draft;
                Games
            }
            _ => return Err(Rejected),
        };
        Ok(effect)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exhausted_counter_rejects_repeatedly_without_wrapping() {
        let counter = AtomicU64::new(u64::MAX - 1);
        assert_eq!(allocate_id(&counter), Ok(u64::MAX - 1));
        assert_eq!(counter.load(Ordering::Relaxed), u64::MAX);
        for _ in 0..2 {
            assert_eq!(allocate_id(&counter), Err(Rejected));
            assert_eq!(counter.load(Ordering::Relaxed), u64::MAX);
        }
    }
}
