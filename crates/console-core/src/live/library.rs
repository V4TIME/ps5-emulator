//! Single-console library. Catalog order is the persisted favorites bit order;
//! append new games, never reorder them. The JS host copies each result immediately.
use std::cell::RefCell;

// Title, genre, description, alternate spellings.
const GAMES: &[(&str, &str, &str, &[&str])] = &[
    ("Grand Theft Auto VI", "Action adventure", "Visit Vice City in the opening sequence and customize your setup. This preview has no gameplay.", &["GTA VI", "GTA 6", "Grand Theft Auto 6"]),
    ("Grand Theft Auto V", "Action adventure", "Three lives intersect in Los Santos and the countryside of San Andreas.", &["GTA V", "GTA 5", "Grand Theft Auto 5"]),
    ("Red Dead Redemption 2", "Western", "Follow an outlaw camp on the move through the American frontier.", &["RDR2", "Red Dead Redemption II"]),
    ("Minecraft", "Sandbox", "Mine resources, build a shelter or create a world one block at a time.", &["MC"]),
    ("Gran Turismo 7", "Racing", "Collect cars and learn the racing line on circuits around the world.", &["GT7"]),
    ("Horizon Forbidden West", "Adventure", "Explore a wild frontier shared by people and animal-like machines.", &["HFW"]),
    ("Astro Bot", "Platformer", "Hop between planets to reunite a scattered robot crew.", &[]),
    ("Elden Ring", "Action RPG", "Chart your own route through the ruins of the Lands Between.", &[]),
    ("Rocket League", "Sports", "Score aerial goals with rocket-powered cars.", &["RL"]),
    ("Ghost of Tsushima", "Adventure", "Follow the wind across an island in feudal Japan.", &[]),
    ("God of War Ragnarök", "Action adventure", "A father and son travel across the nine realms of Norse myth.", &["God of War Ragnarok", "GOW Ragnarok"]),
    ("Marvel’s Spider-Man 2", "Action adventure", "Switch between two heroes as you swing across New York City.", &["Spider Man II"]),
    ("Call of Duty", "Action", "Explore the series, from historical campaigns to stories set in the future.", &["COD"]),
    ("The Sims 4", "Life simulation", "Create a household, design a home and shape the stories of your Sims.", &["Sims IV"]),
    ("Destiny 2", "Science fiction", "Travel the solar system as a Guardian and explore its lost worlds.", &["D2"]),
    ("Call of Duty: Infinite Warfare", "Science fiction", "Follow the crew of the Retribution on a journey beyond Earth.", &["COD Infinite Warfare", "COD IW"]),
    ("Call of Duty: Modern Warfare Remastered", "Action", "Revisit the original Modern Warfare story with remastered visuals and sound.", &["COD Modern Warfare Remastered", "COD MWR"]),
    ("Call of Duty: Modern Warfare 2 Campaign Remastered", "Action", "A remastered edition of the 2009 single-player story.", &["COD Modern Warfare 2", "COD MW2", "MW2 Remastered"]),
    ("Call of Duty: WWII", "Historical action", "Follow a squad through the European campaign of World War II.", &["COD WWII", "COD WW2", "Call of Duty WW2"]),
    ("Battlefield 2042", "Action", "A near-future multiplayer setting with vast landscapes and shifting weather.", &["BF 2042"]),
];

struct Player {
    name: String,
    avatar: i32,
    favorites: i32,
}

thread_local! {
    static INPUT: RefCell<String> = const { RefCell::new(String::new()) };
    static OUTPUT: RefCell<String> = const { RefCell::new(String::new()) };
    static PLAYERS: RefCell<Vec<Player>> = const { RefCell::new(Vec::new()) };
    static ACTIVE: std::cell::Cell<i32> = const { std::cell::Cell::new(-1) };
}

fn output(value: &str) -> usize {
    OUTPUT.with_borrow_mut(|buffer| {
        buffer.clear();
        buffer.push_str(value);
        buffer.len()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn game_ptr() -> *const u8 {
    OUTPUT.with_borrow(|buffer| buffer.as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn game_count() -> i32 {
    GAMES.len() as i32
}

#[unsafe(no_mangle)]
pub extern "C" fn game_field(index: usize, field: usize) -> usize {
    let Some(&(title, genre, description, _)) = GAMES.get(index) else {
        return 0;
    };
    output([title, genre, description].get(field).unwrap_or(&""))
}

#[unsafe(no_mangle)]
pub extern "C" fn query_clear() {
    INPUT.with_borrow_mut(String::clear);
}

#[unsafe(no_mangle)]
pub extern "C" fn query_push(scalar: u32) {
    INPUT.with_borrow_mut(|value| value.push(char::from_u32(scalar).unwrap_or(char::REPLACEMENT_CHARACTER)));
}

fn normalized(value: &str) -> String {
    value.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}

#[unsafe(no_mangle)]
pub extern "C" fn game_matches(index: usize) -> i32 {
    let Some(&(title, _, _, aliases)) = GAMES.get(index) else {
        return 0;
    };
    INPUT.with_borrow(|value| {
        let query = normalized(value);
        (value.trim().is_empty() || (!query.is_empty() && (normalized(title).contains(&query)
            || aliases.iter().any(|alias| normalized(alias).contains(&query))))).into()
    })
}

fn nickname() -> Option<String> {
    INPUT.with_borrow(|value| {
        let name = value.trim();
        (!name.is_empty() && name.encode_utf16().count() <= 20 && !name.chars().any(char::is_control))
            .then(|| name.to_owned())
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn player_count() -> i32 {
    PLAYERS.with_borrow(|players| players.len() as i32)
}

#[unsafe(no_mangle)]
pub extern "C" fn player_active() -> i32 {
    ACTIVE.get()
}

#[unsafe(no_mangle)]
pub extern "C" fn player_name(index: usize) -> usize {
    PLAYERS.with_borrow(|players| players.get(index).map_or(0, |p| output(&p.name)))
}

#[unsafe(no_mangle)]
pub extern "C" fn player_avatar(index: usize) -> i32 {
    PLAYERS.with_borrow(|players| players.get(index).map_or(-1, |p| p.avatar))
}

#[unsafe(no_mangle)]
pub extern "C" fn player_favorites(index: usize) -> i32 {
    PLAYERS.with_borrow(|players| players.get(index).map_or(-1, |p| p.favorites))
}

#[unsafe(no_mangle)]
pub extern "C" fn player_restore(avatar: i32, favorites: i32) -> i32 {
    if !(0..6).contains(&avatar) || !(0..1 << game_count()).contains(&favorites) {
        return -1;
    }
    let Some(name) = nickname() else { return -1 };
    PLAYERS.with_borrow_mut(|players| players.push(Player { name, avatar, favorites }));
    0
}

#[unsafe(no_mangle)]
pub extern "C" fn player_create() -> i32 {
    let index = player_count();
    if player_restore(index % 6, 0) != 0 {
        return -1;
    }
    player_switch(index)
}

#[unsafe(no_mangle)]
pub extern "C" fn player_switch(index: i32) -> i32 {
    if !(0..player_count()).contains(&index) {
        return -1;
    }
    ACTIVE.set(index);
    0
}

fn edit(index: i32, change: impl FnOnce(&mut Player)) -> i32 {
    PLAYERS.with_borrow_mut(|players| {
        let Some(player) = players.get_mut(index as usize) else { return -1 };
        change(player);
        0
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn player_rename(index: i32) -> i32 {
    let Some(name) = nickname() else { return -1 };
    edit(index, |player| player.name = name)
}

#[unsafe(no_mangle)]
pub extern "C" fn player_style(avatar: i32) -> i32 {
    if !(0..6).contains(&avatar) {
        return -1;
    }
    edit(player_active(), |player| player.avatar = avatar)
}

#[unsafe(no_mangle)]
pub extern "C" fn player_favorite(index: i32) -> i32 {
    if !(0..game_count()).contains(&index) {
        return -1;
    }
    edit(player_active(), |player| player.favorites ^= 1 << index)
}
