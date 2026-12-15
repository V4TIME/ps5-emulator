//! Single-instance Wasm adapter. Console owns playback, navigation and write
//! correlation; the current page stays put until a write has been resolved.

use super::{Action, Choice, Console, Effect, MediaId, Phase, Record, Rejected, Restore, SaveId, Screen};
use std::cell::RefCell;
use wasm_bindgen::prelude::wasm_bindgen;

mod library;

const STARTUP: i32 = 0;
const GAMES: i32 = 1;
const OPENING: i32 = 2;
const NAVIGATION: i32 = 3;
const TEXT: i32 = 4;
const BRIGHTNESS: i32 = 6;
const INTRO_ERROR: i32 = 7;
const OPENING_ERROR: i32 = 8;
const FINISH: i32 = 9;
const MEDIA: i32 = 10;
const SEARCH: i32 = 11;
const SETTINGS: i32 = 12;
const PROFILE: i32 = 13;
const DETAILS: i32 = 14;
const OPTIONS: i32 = 15;
const ARTWORK: i32 = 17;
const PLAYER: i32 = 18;
const CONNECTING: i32 = 19;
const RECORDED: i32 = 20;
const PRACTICE: i32 = 21;

// navigation, text, subtitles, brightness, scheme, invert, volume, mute,
// reduced motion, contrast, 12-hour clock, caption shade, bold focus
type Preferences = [i32; 13];
const DEFAULTS: Preferences = [0, 0, 0, 17, 0, 0, 100, 0, 0, 0, 0, 1, 0];
const MAX: Preferences = [2, 3, 3, 30, 1, 1, 100, 1, 1, 1, 1, 2, 1];

enum Operation {
    Launch,
    Motion { clip: i32, target: i32 },
}

struct Live {
    console: Console,
    page: i32,
    parent: i32,
    applied: Preferences,
    pending: Preferences,
    draft: i32,
    tab: i32,
    binding: i32,
    paused: bool,
    practice: i32,
    stage: i32,
    pad_context: i32,
    pad_action: i32,
    pad_paused: bool,
    operation: Option<(i32, Operation)>,
    game: i32,
    expanded: bool,
}

impl Live {
    fn new(record: Preferences) -> Result<Self, Rejected> {
        let valid = record.iter().zip(MAX).all(|(&v, max)| (0..=max).contains(&v));
        let restore = if valid {
            Restore::Record(Record { version: 1, choice: record[0] })
        } else {
            Restore::Unreadable
        };
        let (console, _) = Console::start(restore)?;
        Ok(Self {
            console,
            page: GAMES,
            parent: GAMES,
            applied: if valid { record } else { DEFAULTS },
            pending: DEFAULTS,
            draft: 0,
            tab: 6,
            binding: 0,
            paused: false,
            practice: 0,
            stage: 0,
            pad_context: 0,
            pad_action: -1,
            pad_paused: false,
            operation: None,
            game: 0,
            expanded: false,
        })
    }

    fn route(&self) -> i32 {
        if matches!(self.operation, Some((_, Operation::Launch))) {
            return CONNECTING;
        }
        match self.console.phase {
            Phase::Boot(_) => STARTUP,
            Phase::IntroRecovery => INTRO_ERROR,
            Phase::Opening(_) => OPENING,
            Phase::OpeningRecovery => OPENING_ERROR,
            _ => self.page,
        }
    }

    fn current_draft(&self) -> Result<i32, Rejected> {
        match (self.page, self.console.view().screen) {
            (NAVIGATION, Screen::Navigation { draft }) => Ok(draft as i32),
            (TEXT, _) => Ok(self.draft),
            (RECORDED, _) if self.stage == 0 => Ok(self.draft),
            _ => Err(Rejected),
        }
    }

    fn get(&self, field: i32) -> i32 {
        use Phase::*;
        match (field, self.console.phase) {
            (0, _) => self.route(),
            (1, Boot(id) | Opening(id)) => id.0 as i32,
            (2, Saving { token, .. }) => token.0 as i32,
            (1 | 2, _) => 0,
            (3, Saving { .. }) => 1,
            (3, Failed(_)) => 2,
            (3, _) if self.console.session_only => 3,
            (3, _) => 0,
            (4, _) => self.current_draft().unwrap_or(-1),
            (5, _) => self.tab,
            (6, _) => self.binding,
            (7, _) => self.paused.into(),
            (8, _) => self.practice,
            (9, _) if self.page == SETTINGS && self.parent == FINISH => FINISH,
            (9, _) if self.page == SETTINGS && self.parent == RECORDED => RECORDED,
            (9, _) => 0,
            (10..=15, _) => self.applied[(field - 10) as usize],
            (20..=25, Saving { .. }) => self.pending[(field - 20) as usize],
            (30..=36, _) => self.applied[(field - 24) as usize],
            (40..=46, Saving { .. }) => self.pending[(field - 34) as usize],
            (60, _) => match self.operation {
                Some((_, Operation::Motion { clip, .. })) => clip,
                _ => 0,
            },
            (61, _) => self.operation.as_ref().map_or(0, |(id, _)| *id),
            (62, _) => self.game,
            (63, _) => self.expanded.into(),
            (64, _) if self.page == PRACTICE => self.pad_context,
            (65, _) if self.page == PRACTICE => self.pad_action,
            (66, _) if self.page == RECORDED => self.stage,
            (67, _) if self.page == PRACTICE => self.pad_paused.into(),
            _ => -1,
        }
    }

    fn enter(&mut self, page: i32) {
        self.page = page;
        match page {
            NAVIGATION => {
                self.expanded = false;
                self.console.phase = Phase::Editing(self.console.applied);
            }
            TEXT => self.draft = self.applied[1],
            SETTINGS => {
                self.tab = if self.parent == RECORDED && self.stage == 2 { 0 } else { 6 };
            }
            _ => {}
        }
    }

    fn enter_recorded(&mut self, stage: i32) {
        self.page = RECORDED;
        self.stage = stage;
        if stage == 0 {
            self.draft = self.applied[3];
            self.pad_context = 0;
            self.pad_action = -1;
            self.pad_paused = false;
        } else {
            self.draft = -1;
        }
    }

    fn back_setup(&mut self) {
        match self.page {
            NAVIGATION => { self.page = GAMES; self.console.phase = Phase::Games; },
            TEXT => self.enter(NAVIGATION),
            RECORDED if self.stage == 0 => self.enter(TEXT),
            RECORDED if self.stage == 1 => self.enter_recorded(0),
            RECORDED if self.stage == 2 => self.enter_recorded(1),
            PRACTICE => self.enter_recorded(2),
            _ => {}
        }
    }

    fn back(&mut self) -> Result<i32, Rejected> {
        match self.route() {
            GAMES if self.expanded => self.expanded = false,
            NAVIGATION => {
                self.console.dispatch(Action::Back)?;
                self.page = GAMES;
                self.parent = GAMES;
            }
            TEXT | RECORDED | PRACTICE => self.back_setup(),
            SETTINGS if self.parent != GAMES => {
                self.page = self.parent;
                self.parent = GAMES;
            }
            MEDIA..=PLAYER => {
                self.paused = false;
                self.page = self.parent;
                self.parent = GAMES;
            }
            route => {
                if self.console.dispatch(Action::Back)? == Some(Effect::ExitRequested) {
                    return Ok(1);
                }
                if matches!(route, NAVIGATION | OPENING_ERROR) {
                    self.expanded = false;
                    self.page = GAMES;
                    self.parent = GAMES;
                }
            }
        }
        Ok(0)
    }

    fn apply(&mut self, record: Preferences) {
        self.applied = record;
        match self.page {
            BRIGHTNESS => self.enter(FINISH),
            NAVIGATION => {
                self.enter(TEXT);
                // The write already committed. Skip the optional entry on ID exhaustion.
                if self.draft == 0 && record[8] == 0 {
                    let _ = self.begin(Operation::Motion { clip: 5, target: 0 });
                }
            }
            TEXT => self.enter_recorded(0),
            RECORDED if self.stage == 0 => self.enter_recorded(1),
            _ => {} // Immediate settings edits stay on the selected tab.
        }
    }

    fn submit(&mut self, record: Preferences) -> Result<i32, Rejected> {
        let nav = Choice::decode(record[0]).ok_or(Rejected)?;
        if self.console.session_only {
            self.console.applied = nav;
            self.console.phase = Phase::Games;
            self.apply(record);
            return Ok(0);
        }
        self.console.request_save(nav)?;
        self.pending = record;
        Ok(2)
    }

    fn resolve(&mut self, action: i32, value: i32) -> Result<i32, Rejected> {
        use Action::*;
        let result = match action {
            0 => Back,
            10 => SaveSucceeded(SaveId(value as u64)),
            11 => SaveFailed(SaveId(value as u64)),
            12 => Retry,
            13 => UseForSession,
            _ => return Err(Rejected),
        };
        if let Some(Effect::Save { .. }) = self.console.dispatch(result)? {
            return Ok(2);
        }
        match result {
            SaveSucceeded(_) | UseForSession => self.apply(self.pending),
            Back if self.page == PRACTICE || self.page == SETTINGS => {}
            Back => self.back_setup(),
            _ => {}
        }
        Ok(0)
    }

    fn settings(&mut self, action: i32, value: i32) -> Result<i32, Rejected> {
        let mut record = self.applied;
        match action {
            19 | 20 | 22..=24 | 30..=36 => {
                let index = if action < 25 { action - 19 } else { action - 24 } as usize;
                if !(0..=MAX[index]).contains(&value) {
                    return Err(Rejected);
                }
                record[index] = value;
            }
            25 => {
                let fields: &[usize] = match self.tab {
                    0..=2 => &[4],
                    3 => &[3],
                    4 => &[1, 10, 11],
                    5 => &[5],
                    7 => &[6, 7],
                    8 => &[8, 9, 12],
                    9 => &[0],
                    _ => return Err(Rejected),
                };
                for &field in fields {
                    record[field] = DEFAULTS[field];
                }
            }
            26 if self.tab != 6 => {
                record = DEFAULTS;
                record[2] = self.applied[2];
            }
            _ => return Err(Rejected),
        }
        self.submit(record)
    }

    fn begin(&mut self, operation: Operation) -> Result<(), Rejected> {
        self.operation = Some((super::next_id()? as i32, operation));
        Ok(())
    }

    fn move_choice(&mut self, forward: bool) -> Result<(), Rejected> {
        let from = self.current_draft()?;
        let target = if forward { from + 1 } else { from - 1 };
        let clip = match (self.page, from, target) {
            (NAVIGATION, 0, 1) => 1,
            (NAVIGATION, 1, 0) => 2,
            (NAVIGATION, 1, 2) => 3,
            (NAVIGATION, 2, 1) => 4,
            (TEXT, 0, 1) => 6,
            (TEXT, 1, 0) => 7,
            (TEXT, 1, 2) => 8,
            (TEXT, 2, 1) => 9,
            (TEXT, 2, 3) => 10,
            (TEXT, 3, 2) => 11,
            _ => return Err(Rejected),
        };
        self.begin(Operation::Motion { clip, target })
    }

    fn send(&mut self, action: i32, value: i32) -> Result<i32, Rejected> {
        use Action::*;
        if value != 0 && !matches!(action, 2 | 3 | 9..=11 | 14..=16 | 18..=24 | 27 | 28 | 30..=38 | 40) {
            return Err(Rejected);
        }
        if let Some((id, operation)) = &self.operation {
            match (operation, action) {
                (_, 0) => {}
                (Operation::Launch, 27) if *id == value => {
                    self.console.dispatch(Play)?;
                }
                (Operation::Motion { target, .. }, 28) if *id == value => {
                    if self.page == NAVIGATION {
                        self.console.phase = Phase::Editing(Choice::decode(*target).ok_or(Rejected)?);
                    } else {
                        self.draft = *target;
                    }
                }
                _ => return Err(Rejected),
            }
            self.operation = None;
            return Ok(0);
        }
        if matches!(self.console.phase, Phase::Saving { .. } | Phase::Failed(_)) {
            return self.resolve(action, value);
        }
        match (self.route(), action) {
            (_, 0) => return self.back(),
            (GAMES, 1) => {
                self.begin(Operation::Launch)?;
                self.expanded = false;
            }
            (DETAILS, 1) if self.game == 0 => self.begin(Operation::Launch)?,
            (STARTUP, 2) => {
                self.console.dispatch(IntroEnded(MediaId(value as u64)))?;
            }
            (OPENING, 2) => {
                self.console.dispatch(OpeningEnded(MediaId(value as u64)))?;
                self.expanded = false;
                self.page = NAVIGATION;
            }
            (STARTUP | OPENING, 3) => {
                self.console.dispatch(MediaFailed(MediaId(value as u64)))?;
            }
            (INTRO_ERROR | OPENING_ERROR, 4) => {
                self.console.dispatch(RetryMedia)?;
            }
            (OPTIONS, 5) => self.enter(NAVIGATION),
            (NAVIGATION | TEXT, 6 | 7) if self.applied[8] == 0 => self.move_choice(action == 7)?,
            (NAVIGATION, 6 | 7) => {
                self.console.dispatch(if action == 6 { Previous } else { Next })?;
            }
            (NAVIGATION, 9) => {
                self.console.phase = Phase::Editing(Choice::decode(value).ok_or(Rejected)?);
            }
            (TEXT, 6 | 7 | 9) | (RECORDED, 9) if self.page != RECORDED || self.stage == 0 => {
                let draft = match action {
                    6 => self.draft - 1,
                    7 => self.draft + 1,
                    _ => value,
                };
                let max = if self.page == RECORDED { MAX[3] } else { MAX[1] };
                if !(0..=max).contains(&draft) {
                    return Err(Rejected);
                }
                self.draft = draft;
            }
            (NAVIGATION | TEXT, 8 | 13) if self.console.session_only == (action == 13) => {
                let mut record = self.applied;
                record[if self.page == NAVIGATION { 0 } else { 1 }] = self.current_draft()?;
                return self.submit(record);
            }
            (RECORDED, 13) if self.stage == 0 && self.console.session_only => {
                let mut record = self.applied;
                record[3] = self.current_draft()?;
                return self.submit(record);
            }
            (RECORDED, 39) if (0..=2).contains(&self.stage) => {
                match self.stage {
                    0 if !self.console.session_only => {
                        let mut record = self.applied;
                        record[3] = self.current_draft()?;
                        return self.submit(record);
                    }
                    0 => return Err(Rejected),
                    1 => self.enter_recorded(2),
                    2 => self.page = PRACTICE,
                    _ => unreachable!(),
                }
            }
            (PRACTICE, 8) => {
                self.page = GAMES;
                self.parent = GAMES;
                self.pad_paused = false;
                self.console.phase = Phase::Games;
            }
            (PRACTICE, 40) if (0..=7).contains(&value) => {
                if self.pad_paused && !matches!(value, 5 | 7) { return Err(Rejected); }
                self.pad_action = value;
                match value {
                    0 | 3 => self.pad_context = (self.pad_context + 4) % 5,
                    1 | 2 => self.pad_context = (self.pad_context + 1) % 5,
                    5 => self.back_setup(),
                    6 => {
                        let mut record = self.applied;
                        record[4] = 1 - record[4];
                        return self.submit(record);
                    }
                    7 => self.pad_paused = !self.pad_paused,
                    _ => {}
                }
            }
            (PRACTICE, 40) => return Err(Rejected),
            (page, 14) => {
                match (page, value) {
                    (GAMES, MEDIA..=PLAYER)
                    | (OPTIONS, ARTWORK)
                    | (OPTIONS | SEARCH, DETAILS | PLAYER)
                    | (MEDIA, PLAYER)
                    | (RECORDED, SETTINGS) if page != RECORDED || self.stage == 2 => {}
                    _ => return Err(Rejected),
                }
                self.parent = page;
                if value == DETAILS {
                    self.game = 0;
                }
                self.enter(value);
            }
            (GAMES | SEARCH | PROFILE, 37) if (0..library::game_count()).contains(&value) => {
                self.parent = self.page;
                self.game = value;
                self.enter(DETAILS);
            }
            (GAMES, 38) if matches!(value, 0 | 1) => self.expanded = value == 1,
            (SETTINGS, 15) if (0..=9).contains(&value) => self.tab = value,
            (SETTINGS, 16) if (0..=4).contains(&value) => self.binding = value,
            (SETTINGS, 17) => self.paused = !self.paused,
            (SETTINGS, 18) if (0..=3).contains(&value) => self.practice = value,
            (SETTINGS, 19..=26 | 30..=36) => return self.settings(action, value),
            _ => return Err(Rejected),
        }
        Ok(0)
    }
}

thread_local! {
    static APP: RefCell<Option<Live>> = const { RefCell::new(None) };
}

#[wasm_bindgen]
pub fn boot(record: &[i32]) -> i32 {
    APP.with_borrow_mut(|slot| {
        if slot.is_some() {
            return -1;
        }
        let record = record.try_into().unwrap_or([-1; DEFAULTS.len()]);
        let Ok(app) = Live::new(record) else {
            return -1;
        };
        *slot = Some(app);
        0
    })
}

#[wasm_bindgen]
pub fn send(action: i32, value: i32) -> i32 {
    APP.with_borrow_mut(|slot| {
        slot.as_mut()
            .ok_or(Rejected)
            .and_then(|app| app.send(action, value))
            .unwrap_or(-1)
    })
}

#[wasm_bindgen]
pub fn get(field: i32) -> i32 {
    APP.with_borrow(|slot| slot.as_ref().map_or(-1, |app| app.get(field)))
}
