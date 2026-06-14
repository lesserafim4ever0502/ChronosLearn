mod database;
mod fsrs_engine;
mod ipc_server;
mod parser;

use rusqlite::Connection;
use std::sync::Mutex;

pub struct AppState {
    pub db: Mutex<Option<Connection>>,
    pub db_dir: Mutex<String>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            db: Mutex::new(None),
            db_dir: Mutex::new("chronos_data".to_string()),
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
            database::delete_schedule,
            database::list_schedule_rules,
            database::upsert_schedule_rule,
            database::materialize_schedule_rules_between,
            database::list_month_planning_summary,
            database::list_daily_recommendations,
            database::scan_and_sync_flashcards,
            database::list_due_flashcards,
            database::list_all_flashcards,
            database::review_flashcard,
            database::list_whiteboard_data,
            database::save_whiteboard_positions,
            database::save_whiteboard_edges,
            database::complete_schedule_focus,
            database::list_flashcards_by_item,
            database::list_tasks,
            database::upsert_task,
            database::complete_task,
            database::delete_task,
            database::get_data_protection_status,
            database::create_data_export,
            database::list_data_backups,
            database::restore_data_backup,
            fsrs_engine::calculate_card_fsrs,
            parser::scan_markdown_cards
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
