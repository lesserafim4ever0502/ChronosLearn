mod database;
mod fsrs_engine;
mod ipc_server;
mod parser;

use rusqlite::Connection;
use std::sync::Mutex;

pub struct AppState {
    pub db: Mutex<Option<Connection>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            db: Mutex::new(None),
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(AppState::default())
        .setup(|app| {
            ipc_server::spawn_named_pipe_server(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            database::init_database,
            database::list_today_schedules,
            database::list_schedules_between,
            database::upsert_schedule,
            database::scan_and_sync_flashcards,
            database::list_due_flashcards,
            database::review_flashcard,
            database::list_whiteboard_data,
            fsrs_engine::calculate_card_fsrs,
            parser::scan_markdown_cards
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
