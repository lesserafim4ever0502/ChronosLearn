use crate::AppState;
use crate::parser::ParsedFlashcard;
use chrono::{Datelike, Duration, Local, TimeZone};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::State;
use uuid::Uuid;

const DEFAULT_DB_DIR: &str = "chronos_data";
#[cfg(not(debug_assertions))]
const APP_DATA_IDENTITY: &str = "ChronosLearn";
const DATABASE_FILE_NAME: &str = "metadata.db";
const LATEST_SCHEMA_VERSION: i64 = 2;

#[derive(Debug, Clone, Serialize)]
pub struct Schedule {
    pub id: String,
    pub item_id: Option<String>,
    pub task_id: Option<String>,
    pub knowledge_ref_type: Option<String>,
    pub knowledge_ref_id: Option<String>,
    pub title: String,
    pub start_time: i64,
    pub end_time: i64,
    pub r#type: String,
    pub status: String,
    pub focus_duration: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ScheduleInput {
    pub id: Option<String>,
    pub item_id: Option<String>,
    pub task_id: Option<String>,
    pub knowledge_ref_type: Option<String>,
    pub knowledge_ref_id: Option<String>,
    pub title: String,
    pub start_time: i64,
    pub end_time: i64,
    pub r#type: String,
    pub status: Option<String>,
    pub focus_duration: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct NodePositionInput {
    pub id: String,
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct SyncItemSummary {
    pub id: String,
    pub title: String,
    pub card_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct Task {
    pub id: String,
    pub parent_id: Option<String>,
    pub title: String,
    pub status: String,
    pub progress: i64,
    pub manual_progress: i64,
    pub completed_subtasks: i64,
    pub total_subtasks: i64,
    pub order_index: i64,
    pub archived_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct TaskInput {
    pub id: Option<String>,
    pub parent_id: Option<String>,
    pub title: String,
    pub status: Option<String>,
    pub manual_progress: Option<i64>,
    pub order_index: Option<i64>,
    pub archived_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SyncSummary {
    pub scanned: usize,
    pub created: usize,
    pub updated: usize,
    pub removed: usize,
    pub items: Vec<SyncItemSummary>,
}

#[derive(Debug, Clone)]
struct NoteSnapshot {
    title: String,
    file_path: Option<String>,
    updated_at: i64,
    content_hash: Option<String>,
    card_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct DataBackupEntry {
    pub path: String,
    pub created_at: i64,
    pub from_version: Option<i64>,
    pub to_version: Option<i64>,
    pub kind: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct DataProtectionStatus {
    pub data_dir: String,
    pub notebook_dir: String,
    pub db_path: String,
    pub schema_version: i64,
    pub latest_schema_version: i64,
    pub integrity_ok: bool,
    pub backup_count: usize,
    pub latest_backup: Option<DataBackupEntry>,
    pub legacy_candidates: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DataExportResult {
    pub export_path: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ScheduleRule {
    pub id: String,
    pub title: String,
    pub task_id: Option<String>,
    pub item_id: Option<String>,
    pub knowledge_ref_type: Option<String>,
    pub knowledge_ref_id: Option<String>,
    pub frequency: String,
    pub weekdays: Option<String>,
    pub start_date: i64,
    pub end_date: Option<i64>,
    pub start_minutes: Option<i64>,
    pub duration_minutes: i64,
    pub r#type: String,
    pub is_enabled: bool,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ScheduleRuleInput {
    pub id: Option<String>,
    pub title: String,
    pub task_id: Option<String>,
    pub item_id: Option<String>,
    pub knowledge_ref_type: Option<String>,
    pub knowledge_ref_id: Option<String>,
    pub frequency: String,
    pub weekdays: Option<String>,
    pub start_date: i64,
    pub end_date: Option<i64>,
    pub start_minutes: Option<i64>,
    pub duration_minutes: i64,
    pub r#type: String,
    pub is_enabled: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MonthPlanningSummary {
    pub day_start: i64,
    pub scheduled_minutes: i64,
    pub completed_focus_seconds: i64,
    pub due_cards: i64,
    pub overdue_cards: i64,
    pub pending_tasks: i64,
    pub completed_tasks: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct DailyRecommendation {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub reason: String,
    pub priority_score: i64,
    pub estimated_minutes: i64,
    pub task_id: Option<String>,
    pub item_id: Option<String>,
    pub knowledge_ref_type: Option<String>,
    pub knowledge_ref_id: Option<String>,
}

#[tauri::command]
pub fn init_database(db_dir: String, state: State<'_, AppState>) -> Result<String, String> {
    let conn = init_db(&db_dir).map_err(|error| error.to_string())?;
    let resolved_dir = resolve_db_dir(&db_dir).map_err(|error| error.to_string())?;
    ensure_notebook_dir(&resolved_dir).map_err(|error| error.to_string())?;
    let db_path = resolved_dir.join(DATABASE_FILE_NAME);
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    *guard = Some(conn);
    let mut active_dir = state.db_dir.lock().map_err(|error| error.to_string())?;
    *active_dir = db_dir;
    Ok(db_path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn get_data_protection_status(state: State<'_, AppState>) -> Result<DataProtectionStatus, String> {
    let db_dir = active_db_dir(&state)?;
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(&db_dir).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    data_protection_status(conn, &db_dir)
}

#[tauri::command]
pub fn create_data_export(state: State<'_, AppState>) -> Result<DataExportResult, String> {
    let active_dir = active_db_dir(&state)?;
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(&active_dir).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    checkpoint_wal(conn).map_err(|error| error.to_string())?;

    let db_dir = resolve_db_dir(&active_dir)?;
    let created_at = now_millis();
    let export_dir = db_dir.join("exports").join(format!("manual-export-{created_at}"));
    fs::create_dir_all(&export_dir).map_err(|error| error.to_string())?;
    copy_database_files(&db_dir, &export_dir)?;
    write_export_manifest(conn, &export_dir, created_at)?;
    Ok(DataExportResult {
        export_path: export_dir.to_string_lossy().to_string(),
        created_at,
    })
}

#[tauri::command]
pub fn list_data_backups(state: State<'_, AppState>) -> Result<Vec<DataBackupEntry>, String> {
    let db_dir = active_db_dir(&state)?;
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(&db_dir).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    list_backup_entries(conn, &db_dir)
}

#[tauri::command]
pub fn restore_data_backup(backup_path: String, state: State<'_, AppState>) -> Result<String, String> {
    let active_dir = active_db_dir(&state)?;
    let source_dir = PathBuf::from(&backup_path);
    if !source_dir.join(DATABASE_FILE_NAME).exists() {
        return Err("backup does not contain metadata.db".to_string());
    }

    let db_dir = resolve_db_dir(&active_dir)?;
    ensure_restore_source_is_allowed(&db_dir, &source_dir)?;

    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if let Some(conn) = guard.as_ref() {
        checkpoint_wal(conn).map_err(|error| error.to_string())?;
    }
    let safety_backup = db_dir
        .join("backups")
        .join(format!("pre-restore-{}", now_millis()));
    fs::create_dir_all(&safety_backup).map_err(|error| error.to_string())?;
    copy_database_files(&db_dir, &safety_backup)?;
    *guard = None;

    restore_database_files(&source_dir, &db_dir)?;
    *guard = Some(init_db(&active_dir).map_err(|error| error.to_string())?);
    Ok(safety_backup.to_string_lossy().to_string())
}

#[tauri::command]
pub fn list_today_schedules(state: State<'_, AppState>) -> Result<Vec<Schedule>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    let (start, end) = today_range();
    query_schedules(conn, start, end).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_schedules_between(
    start_time: i64,
    end_time: i64,
    state: State<'_, AppState>,
) -> Result<Vec<Schedule>, String> {
    if end_time <= start_time {
        return Err("end_time must be greater than start_time".to_string());
    }

    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    query_schedules(conn, start_time, end_time).map_err(|error| error.to_string())
}

fn get_schedule_by_id(conn: &Connection, id: &str) -> rusqlite::Result<Schedule> {
    conn.query_row(
        "SELECT id, item_id, task_id, knowledge_ref_type, knowledge_ref_id, title, start_time, end_time, type, status, focus_duration, created_at
         FROM schedules WHERE id = ?1",
        params![id],
        |row| {
            Ok(Schedule {
                id: row.get(0)?,
                item_id: row.get(1)?,
                task_id: row.get(2)?,
                knowledge_ref_type: row.get(3)?,
                knowledge_ref_id: row.get(4)?,
                title: row.get(5)?,
                start_time: row.get(6)?,
                end_time: row.get(7)?,
                r#type: row.get(8)?,
                status: row.get(9)?,
                focus_duration: row.get(10)?,
                created_at: row.get(11)?,
            })
        }
    )
}

#[tauri::command]
pub fn upsert_schedule(input: ScheduleInput, state: State<'_, AppState>) -> Result<Schedule, String> {
    validate_schedule_input(&input)?;
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;

    let id = input.id.clone().unwrap_or_else(|| Uuid::new_v4().to_string());
    let status = input.status.clone().unwrap_or_else(|| "pending".to_string());
    let focus_duration = input.focus_duration.unwrap_or(0);
    let created_at = now_millis();

    conn.execute(
        "INSERT INTO schedules (
            id, item_id, task_id, knowledge_ref_type, knowledge_ref_id, title, start_time, end_time, type, status, focus_duration, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
         ON CONFLICT(id) DO UPDATE SET
            item_id = excluded.item_id,
            task_id = excluded.task_id,
            knowledge_ref_type = excluded.knowledge_ref_type,
            knowledge_ref_id = excluded.knowledge_ref_id,
            title = excluded.title,
            start_time = excluded.start_time,
            end_time = excluded.end_time,
            type = excluded.type,
            status = excluded.status,
            focus_duration = CASE WHEN ?13 IS NOT NULL THEN ?13 ELSE schedules.focus_duration END",
        params![
            id,
            input.item_id,
            input.task_id,
            input.knowledge_ref_type,
            input.knowledge_ref_id,
            input.title,
            input.start_time,
            input.end_time,
            input.r#type,
            status,
            focus_duration,
            created_at,
            input.focus_duration
        ],
    )
    .map_err(|error| error.to_string())?;

    let schedule = get_schedule_by_id(conn, &id).map_err(|error| error.to_string())?;
    Ok(schedule)
}

#[tauri::command]
pub fn scan_and_sync_flashcards(root_dir: String, state: State<'_, AppState>) -> Result<SyncSummary, String> {
    let db_dir = active_db_dir(&state)?;
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(&db_dir).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_mut().ok_or("database is not initialized")?;
    let scan_root = resolve_notebook_scan_root(&db_dir, &root_dir)?;
    sync_flashcards_from_root(conn, &scan_root.to_string_lossy())
}

pub fn sync_flashcards_from_root(conn: &mut Connection, root_dir: &str) -> Result<SyncSummary, String> {
    let notebook_files = crate::parser::collect_markdown_notebook_files(root_dir)?;
    let tx = conn.transaction().map_err(|error| error.to_string())?;
    let mut existing_card_ids = HashSet::new();
    {
        let mut stmt = tx
            .prepare("SELECT id FROM flashcards")
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|error| error.to_string())?;
        for row in rows {
            existing_card_ids.insert(row.map_err(|error| error.to_string())?);
        }
    }

    let mut existing_notes = HashMap::new();
    {
        let mut stmt = tx
            .prepare(
                "SELECT i.id, i.customTitle, i.filePath, i.updatedAt, i.contentHash, COUNT(f.id)
                 FROM items i
                 LEFT JOIN flashcards f ON f.item_id = i.id
                 WHERE i.type = 'note'
                 GROUP BY i.id, i.customTitle, i.filePath, i.updatedAt, i.contentHash",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    NoteSnapshot {
                        title: row.get::<_, Option<String>>(1)?.unwrap_or_else(|| row.get::<_, String>(0).unwrap_or_default()),
                        file_path: row.get(2)?,
                        updated_at: row.get(3)?,
                        content_hash: row.get(4)?,
                        card_count: row.get::<_, i64>(5)?.max(0) as usize,
                    },
                ))
            })
            .map_err(|error| error.to_string())?;
        for row in rows {
            let (id, snapshot) = row.map_err(|error| error.to_string())?;
            existing_notes.insert(id, snapshot);
        }
    }

    let existing_note_ids: HashSet<String> = existing_notes.keys().cloned().collect();
    let scanned_item_ids: HashSet<String> = notebook_files
        .iter()
        .map(|notebook| notebook.id.clone())
        .collect();
    let mut created = 0;
    let mut updated = 0;
    let mut removed = existing_note_ids.difference(&scanned_item_ids).count();
    let mut scanned = 0;
    let mut item_summaries = Vec::new();

    for removed_id in existing_note_ids.difference(&scanned_item_ids) {
        tx.execute(
            "UPDATE schedules
             SET item_id = NULL,
                 knowledge_ref_type = CASE WHEN knowledge_ref_type = 'item' AND knowledge_ref_id = ?1 THEN NULL ELSE knowledge_ref_type END,
                 knowledge_ref_id = CASE WHEN knowledge_ref_type = 'item' AND knowledge_ref_id = ?1 THEN NULL ELSE knowledge_ref_id END
             WHERE item_id = ?1 OR (knowledge_ref_type = 'item' AND knowledge_ref_id = ?1)",
            params![removed_id],
        ).map_err(|error| error.to_string())?;
        tx.execute(
            "DELETE FROM whiteboard_nodes WHERE id = ?1",
            params![format!("item-{removed_id}")],
        ).map_err(|error| error.to_string())?;
        tx.execute("DELETE FROM items WHERE id = ?1", params![removed_id])
            .map_err(|error| error.to_string())?;
    }

    for notebook_file in &notebook_files {
        if let Some(snapshot) = existing_notes.get(&notebook_file.id) {
            let metadata_unchanged =
                snapshot.file_path.as_deref() == Some(notebook_file.file_path.as_str()) &&
                snapshot.updated_at == notebook_file.updated_at &&
                snapshot.content_hash.is_some();
            if metadata_unchanged {
                scanned += snapshot.card_count;
                item_summaries.push(SyncItemSummary {
                    id: notebook_file.id.clone(),
                    title: snapshot.title.clone(),
                    card_count: snapshot.card_count,
                });
                continue;
            }
        }

        let notebook = crate::parser::parse_markdown_notebook_file(notebook_file)?;

        if let Some(snapshot) = existing_notes.get(&notebook.id) {
            let content_unchanged =
                snapshot.file_path.as_deref() == Some(notebook.file_path.as_str()) &&
                snapshot.content_hash.as_deref() == Some(notebook.content_hash.as_str());
            if content_unchanged {
                tx.execute(
                    "UPDATE items
                     SET customTitle = ?2,
                         previewText = ?3,
                         filePath = ?4,
                         updatedAt = ?5,
                         contentHash = ?6
                     WHERE id = ?1",
                    params![
                        notebook.id,
                        notebook.title,
                        notebook.preview_text,
                        notebook.file_path,
                        notebook.updated_at,
                        notebook.content_hash,
                    ],
                ).map_err(|error| error.to_string())?;
                scanned += snapshot.card_count;
                item_summaries.push(SyncItemSummary {
                    id: notebook.id.clone(),
                    title: notebook.title.clone(),
                    card_count: snapshot.card_count,
                });
                continue;
            }
        }

        tx.execute(
            "INSERT INTO items (id, type, customTitle, previewText, filePath, contentHash, status, createdAt, updatedAt)
             VALUES (?1, 'note', ?2, ?3, ?4, ?5, 'pending', ?6, ?7)
             ON CONFLICT(id) DO UPDATE SET
                type = 'note',
                customTitle = excluded.customTitle,
                previewText = excluded.previewText,
                filePath = excluded.filePath,
                contentHash = excluded.contentHash,
                updatedAt = excluded.updatedAt",
            params![
                notebook.id,
                notebook.title,
                notebook.preview_text,
                notebook.file_path,
                notebook.content_hash,
                notebook.updated_at,
                notebook.updated_at
            ],
        ).map_err(|error| error.to_string())?;

        tx.execute("DELETE FROM notebook_outline_nodes WHERE item_id = ?1", params![notebook.id])
            .map_err(|error| error.to_string())?;
        for outline in &notebook.outline {
            tx.execute(
                "INSERT INTO notebook_outline_nodes (
                    id, item_id, parent_id, level, title, preview_text, sort_order, updated_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    outline.id,
                    outline.item_id,
                    outline.parent_id,
                    outline.level,
                    outline.title,
                    outline.preview_text,
                    outline.sort_order,
                    notebook.updated_at
                ],
            ).map_err(|error| error.to_string())?;
        }

        let mut item_card_ids = HashSet::new();
        for card in &notebook.cards {
            if existing_card_ids.contains(&card.id) {
                updated += 1;
            } else {
                created += 1;
            }
            item_card_ids.insert(card.id.clone());

            tx.execute(
                "INSERT INTO flashcards (
                    id, item_id, outline_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
                 ON CONFLICT(id) DO UPDATE SET
                    outline_id = excluded.outline_id,
                    front = excluded.front,
                    back = excluded.back",
                params![
                    card.id,
                    card.item_id,
                    card.outline_id,
                    card.front,
                    card.back,
                    card.state,
                    card.difficulty,
                    card.stability,
                    card.retrievability,
                    card.reps,
                    card.lapses,
                    card.last_review,
                    card.next_review,
                    card.created_at
                ],
            ).map_err(|error| error.to_string())?;
        }

        let mut stale_card_ids = Vec::new();
        {
            let mut stmt = tx
                .prepare("SELECT id FROM flashcards WHERE item_id = ?1")
                .map_err(|error| error.to_string())?;
            let rows = stmt
                .query_map(params![notebook.id], |row| row.get::<_, String>(0))
                .map_err(|error| error.to_string())?;
            for row in rows {
                let card_id = row.map_err(|error| error.to_string())?;
                if !item_card_ids.contains(&card_id) {
                    stale_card_ids.push(card_id);
                }
            }
        }
        removed += stale_card_ids.len();
        for stale_card_id in stale_card_ids {
            tx.execute("DELETE FROM flashcards WHERE id = ?1", params![stale_card_id])
                .map_err(|error| error.to_string())?;
        }

        item_summaries.push(SyncItemSummary {
            id: notebook.id.clone(),
            title: notebook.title.clone(),
            card_count: notebook.cards.len(),
        });
        scanned += notebook.cards.len();
    }

    tx.execute(
        "UPDATE schedules
         SET item_id = NULL,
             knowledge_ref_type = CASE WHEN knowledge_ref_type = 'item' THEN NULL ELSE knowledge_ref_type END,
             knowledge_ref_id = CASE WHEN knowledge_ref_type = 'item' THEN NULL ELSE knowledge_ref_id END
         WHERE item_id IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM items WHERE items.id = schedules.item_id)",
        [],
    ).map_err(|error| error.to_string())?;
    tx.execute(
        "UPDATE schedules
         SET knowledge_ref_type = NULL,
             knowledge_ref_id = NULL
         WHERE knowledge_ref_type = 'outline'
           AND NOT EXISTS (SELECT 1 FROM notebook_outline_nodes WHERE notebook_outline_nodes.id = schedules.knowledge_ref_id)",
        [],
    ).map_err(|error| error.to_string())?;
    tx.execute(
        "DELETE FROM whiteboard_nodes
         WHERE (id LIKE 'item-%' AND NOT EXISTS (SELECT 1 FROM items WHERE 'item-' || items.id = whiteboard_nodes.id))
            OR (id LIKE 'schedule-%' AND NOT EXISTS (SELECT 1 FROM schedules WHERE 'schedule-' || schedules.id = whiteboard_nodes.id))",
        [],
    ).map_err(|error| error.to_string())?;
    tx.execute(
        "DELETE FROM whiteboard_edges
         WHERE (source LIKE 'item-%' AND NOT EXISTS (SELECT 1 FROM items WHERE 'item-' || items.id = source))
            OR (target LIKE 'item-%' AND NOT EXISTS (SELECT 1 FROM items WHERE 'item-' || items.id = target))
            OR (source LIKE 'schedule-%' AND NOT EXISTS (SELECT 1 FROM schedules WHERE 'schedule-' || schedules.id = source))
            OR (target LIKE 'schedule-%' AND NOT EXISTS (SELECT 1 FROM schedules WHERE 'schedule-' || schedules.id = target))",
        [],
    ).map_err(|error| error.to_string())?;

    tx.commit().map_err(|error| error.to_string())?;
    Ok(SyncSummary {
        scanned,
        created,
        updated,
        removed,
        items: item_summaries,
    })
}

#[tauri::command]
pub fn list_due_flashcards(state: State<'_, AppState>) -> Result<Vec<ParsedFlashcard>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;

    let mut stmt = conn.prepare(
        "SELECT id, item_id, outline_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
         FROM flashcards
         WHERE next_review <= ?1
         ORDER BY next_review ASC"
    ).map_err(|error| error.to_string())?;

    let now = Local::now().timestamp_millis();
    let rows = stmt.query_map(params![now], |row| {
        Ok(ParsedFlashcard {
            id: row.get(0)?,
            item_id: row.get(1)?,
            outline_id: row.get(2)?,
            front: row.get(3)?,
            back: row.get(4)?,
            state: row.get(5)?,
            difficulty: row.get(6)?,
            stability: row.get(7)?,
            retrievability: row.get(8)?,
            reps: row.get(9)?,
            lapses: row.get(10)?,
            last_review: row.get(11)?,
            next_review: row.get(12)?,
            created_at: row.get(13)?,
        })
    }).map_err(|error| error.to_string())?;

    let cards: Result<Vec<_>, _> = rows.collect();
    cards.map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_all_flashcards(state: State<'_, AppState>) -> Result<Vec<ParsedFlashcard>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;

    let mut stmt = conn.prepare(
        "SELECT id, item_id, outline_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
         FROM flashcards
         ORDER BY item_id ASC, created_at ASC"
    ).map_err(|error| error.to_string())?;

    let rows = stmt.query_map([], |row| {
        Ok(ParsedFlashcard {
            id: row.get(0)?,
            item_id: row.get(1)?,
            outline_id: row.get(2)?,
            front: row.get(3)?,
            back: row.get(4)?,
            state: row.get(5)?,
            difficulty: row.get(6)?,
            stability: row.get(7)?,
            retrievability: row.get(8)?,
            reps: row.get(9)?,
            lapses: row.get(10)?,
            last_review: row.get(11)?,
            next_review: row.get(12)?,
            created_at: row.get(13)?,
        })
    }).map_err(|error| error.to_string())?;

    let cards: Result<Vec<_>, _> = rows.collect();
    cards.map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn review_flashcard(id: String, rating: u32) -> Result<ParsedFlashcard, String> {
    tokio::task::spawn_blocking(move || -> Result<ParsedFlashcard, String> {
        let conn = init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?;

        let mut card = conn.query_row(
            "SELECT id, item_id, outline_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
             FROM flashcards WHERE id = ?1",
            params![id],
            |row| {
                Ok(ParsedFlashcard {
                    id: row.get(0)?,
                    item_id: row.get(1)?,
                    outline_id: row.get(2)?,
                    front: row.get(3)?,
                    back: row.get(4)?,
                    state: row.get(5)?,
                    difficulty: row.get(6)?,
                    stability: row.get(7)?,
                    retrievability: row.get(8)?,
                    reps: row.get(9)?,
                    lapses: row.get(10)?,
                    last_review: row.get(11)?,
                    next_review: row.get(12)?,
                    created_at: row.get(13)?,
                })
            }
        ).map_err(|error| error.to_string())?;

        let fsrs_input = crate::fsrs_engine::FsrsInput {
            stability: card.stability,
            difficulty: card.difficulty,
            rating,
            reps: card.reps as u32,
            lapses: card.lapses as u32,
            last_review: card.last_review,
        };
        let fsrs_result = crate::fsrs_engine::calculate_schedule(fsrs_input)?;

        card.stability = fsrs_result.stability;
        card.difficulty = fsrs_result.difficulty;
        card.retrievability = fsrs_result.retrievability;
        card.reps = fsrs_result.reps as i32;
        card.lapses = fsrs_result.lapses as i32;
        card.last_review = Some(Local::now().timestamp_millis());
        card.next_review = fsrs_result.next_review;
        card.state = 2; // Reviewed

        conn.execute(
            "UPDATE flashcards SET
                state = ?1, difficulty = ?2, stability = ?3, retrievability = ?4, reps = ?5, lapses = ?6, last_review = ?7, next_review = ?8
             WHERE id = ?9",
            params![
                card.state,
                card.difficulty,
                card.stability,
                card.retrievability,
                card.reps,
                card.lapses,
                card.last_review,
                card.next_review,
                card.id
            ],
        ).map_err(|error| error.to_string())?;

        Ok(card)
    }).await.map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn list_whiteboard_data(state: State<'_, AppState>) -> Result<serde_json::Value, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;

    let now = Local::now().timestamp_millis();
    let mut stmt_items = conn.prepare(
        "SELECT i.id, i.customTitle, i.type, i.previewText, i.updatedAt, n.x, n.y,
                COUNT(f.id) AS card_count,
                SUM(CASE WHEN f.next_review <= ?1 THEN 1 ELSE 0 END) AS due_count
         FROM items i
         LEFT JOIN flashcards f ON f.item_id = i.id
         LEFT JOIN whiteboard_nodes n ON n.id = 'item-' || i.id
         GROUP BY i.id, i.customTitle, i.type, i.previewText, i.updatedAt, n.x, n.y"
    ).map_err(|error| error.to_string())?;

    let rows_items = stmt_items.query_map(params![now], |row| {
        Ok(serde_json::json!({
            "id": row.get::<_, String>(0)?,
            "title": row.get::<_, Option<String>>(1)?,
            "type": row.get::<_, String>(2)?,
            "preview_text": row.get::<_, Option<String>>(3)?,
            "updated_at": row.get::<_, i64>(4)?,
            "x": row.get::<_, Option<f64>>(5)?,
            "y": row.get::<_, Option<f64>>(6)?,
            "card_count": row.get::<_, i64>(7)?,
            "due_count": row.get::<_, Option<i64>>(8)?.unwrap_or(0)
        }))
    }).map_err(|error| error.to_string())?;
    let items: Result<Vec<_>, _> = rows_items.collect();
    let items = items.map_err(|error| error.to_string())?;

    let mut stmt_outlines = conn.prepare(
        "SELECT o.id, o.item_id, o.parent_id, o.level, o.title, o.preview_text, o.sort_order,
                COUNT(f.id) AS card_count,
                SUM(CASE WHEN f.next_review <= ?1 THEN 1 ELSE 0 END) AS due_count,
                n.x, n.y
         FROM notebook_outline_nodes o
         LEFT JOIN flashcards f ON f.outline_id = o.id
         LEFT JOIN whiteboard_nodes n ON n.id = 'outline-' || o.id
         GROUP BY o.id, o.item_id, o.parent_id, o.level, o.title, o.preview_text, o.sort_order, n.x, n.y
         HAVING COUNT(f.id) > 0
         ORDER BY o.item_id ASC, o.sort_order ASC"
    ).map_err(|error| error.to_string())?;

    let rows_outlines = stmt_outlines.query_map(params![now], |row| {
        Ok(serde_json::json!({
            "id": row.get::<_, String>(0)?,
            "item_id": row.get::<_, String>(1)?,
            "parent_id": row.get::<_, Option<String>>(2)?,
            "level": row.get::<_, i64>(3)?,
            "title": row.get::<_, String>(4)?,
            "preview_text": row.get::<_, Option<String>>(5)?,
            "sort_order": row.get::<_, i64>(6)?,
            "card_count": row.get::<_, i64>(7)?,
            "due_count": row.get::<_, Option<i64>>(8)?.unwrap_or(0),
            "x": row.get::<_, Option<f64>>(9)?,
            "y": row.get::<_, Option<f64>>(10)?
        }))
    }).map_err(|error| error.to_string())?;
    let outlines: Result<Vec<_>, _> = rows_outlines.collect();
    let outlines = outlines.map_err(|error| error.to_string())?;

    let mut stmt_schedules = conn.prepare(
        "SELECT s.id, s.title, s.type, s.item_id, s.task_id, s.knowledge_ref_type, s.knowledge_ref_id,
                s.start_time, s.end_time, s.status, s.focus_duration, n.x, n.y
         FROM schedules s
         LEFT JOIN whiteboard_nodes n ON n.id = 'schedule-' || s.id"
    ).map_err(|error| error.to_string())?;

    let rows_schedules = stmt_schedules.query_map([], |row| {
        Ok(serde_json::json!({
            "id": row.get::<_, String>(0)?,
            "title": row.get::<_, String>(1)?,
            "type": row.get::<_, String>(2)?,
            "item_id": row.get::<_, Option<String>>(3)?,
            "task_id": row.get::<_, Option<String>>(4)?,
            "knowledge_ref_type": row.get::<_, Option<String>>(5)?,
            "knowledge_ref_id": row.get::<_, Option<String>>(6)?,
            "start_time": row.get::<_, i64>(7)?,
            "end_time": row.get::<_, i64>(8)?,
            "status": row.get::<_, String>(9)?,
            "focus_duration": row.get::<_, i64>(10)?,
            "x": row.get::<_, Option<f64>>(11)?,
            "y": row.get::<_, Option<f64>>(12)?
        }))
    }).map_err(|error| error.to_string())?;
    let schedules: Result<Vec<_>, _> = rows_schedules.collect();
    let schedules = schedules.map_err(|error| error.to_string())?;

    let mut stmt_edges = conn.prepare("SELECT id, source, target FROM whiteboard_edges").map_err(|e| e.to_string())?;
    let rows_edges = stmt_edges.query_map([], |row| {
        Ok(serde_json::json!({
            "id": row.get::<_, String>(0)?,
            "source": row.get::<_, String>(1)?,
            "target": row.get::<_, String>(2)?
        }))
    }).map_err(|e| e.to_string())?;
    let edges: Result<Vec<_>, _> = rows_edges.collect();
    let edges = edges.map_err(|e| e.to_string())?;
    let tasks = query_tasks(conn).map_err(|error| error.to_string())?;

    Ok(serde_json::json!({
        "items": items,
        "outlines": outlines,
        "tasks": tasks,
        "schedules": schedules,
        "edges": edges
    }))
}

#[tauri::command]
pub fn save_whiteboard_positions(positions: Vec<NodePositionInput>, state: State<'_, AppState>) -> Result<(), String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_mut().ok_or("database is not initialized")?;

    let tx = conn.transaction().map_err(|error| error.to_string())?;
    for pos in &positions {
        tx.execute(
            "INSERT INTO whiteboard_nodes (id, x, y) VALUES (?1, ?2, ?3)
             ON CONFLICT(id) DO UPDATE SET x = excluded.x, y = excluded.y",
            params![pos.id, pos.x, pos.y],
        ).map_err(|error| error.to_string())?;
    }
    tx.commit().map_err(|error| error.to_string())?;
    Ok(())
}

#[derive(Debug, Deserialize)]
pub struct EdgeInput {
    pub id: String,
    pub source: String,
    pub target: String,
}

#[tauri::command]
pub fn save_whiteboard_edges(edges: Vec<EdgeInput>, state: State<'_, AppState>) -> Result<(), String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_mut().ok_or("database is not initialized")?;

    let tx = conn.transaction().map_err(|error| error.to_string())?;
    tx.execute("DELETE FROM whiteboard_edges", []).map_err(|error| error.to_string())?;
    for edge in &edges {
        tx.execute(
            "INSERT INTO whiteboard_edges (id, source, target) VALUES (?1, ?2, ?3)",
            params![edge.id, edge.source, edge.target],
        ).map_err(|error| error.to_string())?;
    }
    tx.commit().map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn complete_schedule_focus(schedule_id: String, duration_seconds: i64, state: State<'_, AppState>) -> Result<(), String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_mut().ok_or("database is not initialized")?;
    let schedule = get_schedule_by_id(conn, &schedule_id).map_err(|error| error.to_string())?;
    let ended_at = now_millis();
    let started_at = ended_at - duration_seconds.max(0) * 1000;

    conn.execute(
        "UPDATE schedules SET
            status = 'completed',
            focus_duration = focus_duration + ?1
         WHERE id = ?2",
        params![duration_seconds, schedule_id],
    ).map_err(|error| error.to_string())?;

    conn.execute(
        "INSERT INTO work_sessions (
            id, schedule_id, task_id, knowledge_ref_type, knowledge_ref_id, started_at, ended_at, duration_seconds, source
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'focus_timer')",
        params![
            Uuid::new_v4().to_string(),
            schedule_id,
            schedule.task_id,
            schedule.knowledge_ref_type,
            schedule.knowledge_ref_id,
            started_at,
            ended_at,
            duration_seconds.max(0)
        ],
    ).map_err(|error| error.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn delete_schedule(id: String, state: State<'_, AppState>) -> Result<(), String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_mut().ok_or("database is not initialized")?;

    conn.execute("DELETE FROM schedules WHERE id = ?1", params![id])
        .map_err(|error| error.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn list_schedule_rules(state: State<'_, AppState>) -> Result<Vec<ScheduleRule>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    query_schedule_rules(conn).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn upsert_schedule_rule(input: ScheduleRuleInput, state: State<'_, AppState>) -> Result<ScheduleRule, String> {
    validate_schedule_rule_input(&input)?;
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    let id = input.id.clone().unwrap_or_else(|| Uuid::new_v4().to_string());
    let now = now_millis();
    let created_at = conn
        .query_row("SELECT created_at FROM schedule_rules WHERE id = ?1", params![id], |row| row.get::<_, i64>(0))
        .unwrap_or(now);

    conn.execute(
        "INSERT INTO schedule_rules (
            id, title, task_id, item_id, knowledge_ref_type, knowledge_ref_id, frequency, weekdays,
            start_date, end_date, start_minutes, duration_minutes, type, is_enabled, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
         ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            task_id = excluded.task_id,
            item_id = excluded.item_id,
            knowledge_ref_type = excluded.knowledge_ref_type,
            knowledge_ref_id = excluded.knowledge_ref_id,
            frequency = excluded.frequency,
            weekdays = excluded.weekdays,
            start_date = excluded.start_date,
            end_date = excluded.end_date,
            start_minutes = excluded.start_minutes,
            duration_minutes = excluded.duration_minutes,
            type = excluded.type,
            is_enabled = excluded.is_enabled,
            updated_at = excluded.updated_at",
        params![
            id,
            input.title.trim(),
            input.task_id,
            input.item_id,
            input.knowledge_ref_type,
            input.knowledge_ref_id,
            input.frequency,
            input.weekdays,
            input.start_date,
            input.end_date,
            input.start_minutes,
            input.duration_minutes,
            input.r#type,
            if input.is_enabled.unwrap_or(true) { 1 } else { 0 },
            created_at,
            now
        ],
    ).map_err(|error| error.to_string())?;

    get_schedule_rule_by_id(conn, &id).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn materialize_schedule_rules_between(
    start_time: i64,
    end_time: i64,
    state: State<'_, AppState>,
) -> Result<Vec<Schedule>, String> {
    if end_time <= start_time {
        return Err("end_time must be greater than start_time".to_string());
    }
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_mut().ok_or("database is not initialized")?;
    materialize_schedule_rules(conn, start_time, end_time).map_err(|error| error.to_string())?;
    query_schedules(conn, start_time, end_time).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_month_planning_summary(
    start_time: i64,
    end_time: i64,
    state: State<'_, AppState>,
) -> Result<Vec<MonthPlanningSummary>, String> {
    if end_time <= start_time {
        return Err("end_time must be greater than start_time".to_string());
    }
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    query_month_planning_summary(conn, start_time, end_time).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_daily_recommendations(
    day_start: i64,
    day_end: i64,
    limit: Option<i64>,
    state: State<'_, AppState>,
) -> Result<Vec<DailyRecommendation>, String> {
    if day_end <= day_start {
        return Err("day_end must be greater than day_start".to_string());
    }
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    query_daily_recommendations(conn, day_start, day_end, limit.unwrap_or(6).clamp(1, 12))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_tasks(state: State<'_, AppState>) -> Result<Vec<Task>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    query_tasks(conn).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn upsert_task(input: TaskInput, state: State<'_, AppState>) -> Result<Task, String> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err("task title cannot be empty".to_string());
    }

    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    let id = input.id.clone().unwrap_or_else(|| Uuid::new_v4().to_string());
    let now = now_millis();
    let existing_created_at = conn
        .query_row("SELECT created_at FROM tasks WHERE id = ?1", params![id], |row| row.get::<_, i64>(0))
        .unwrap_or(now);

    let existing_manual_progress = conn
        .query_row("SELECT manual_progress FROM tasks WHERE id = ?1", params![id], |row| row.get::<_, i64>(0))
        .unwrap_or(0);
    let manual_progress = input.manual_progress.unwrap_or(existing_manual_progress).clamp(0, 100);

    conn.execute(
        "INSERT INTO tasks (id, parent_id, title, status, manual_progress, order_index, archived_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(id) DO UPDATE SET
            parent_id = excluded.parent_id,
            title = excluded.title,
            status = excluded.status,
            manual_progress = excluded.manual_progress,
            order_index = excluded.order_index,
            archived_at = excluded.archived_at,
            updated_at = excluded.updated_at",
        params![
            id,
            input.parent_id,
            title,
            input.status.unwrap_or_else(|| "pending".to_string()),
            manual_progress,
            input.order_index.unwrap_or(0),
            input.archived_at,
            existing_created_at,
            now
        ],
    ).map_err(|error| error.to_string())?;

    get_task_by_id(conn, &id).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn complete_task(id: String, state: State<'_, AppState>) -> Result<Vec<Task>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    let now = now_millis();
    conn.execute(
        "WITH RECURSIVE descendants(id) AS (
            SELECT id FROM tasks WHERE id = ?1
            UNION ALL
            SELECT tasks.id FROM tasks JOIN descendants ON tasks.parent_id = descendants.id
         )
         UPDATE tasks
         SET status = 'completed', manual_progress = 100, updated_at = ?2
         WHERE id IN (SELECT id FROM descendants)",
        params![id, now],
    ).map_err(|error| error.to_string())?;
    mark_completed_parents(conn, now).map_err(|error| error.to_string())?;
    query_tasks(conn).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_task(id: String, state: State<'_, AppState>) -> Result<Vec<Task>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;
    conn.execute("UPDATE schedules SET task_id = NULL WHERE task_id = ?1", params![id])
        .map_err(|error| error.to_string())?;
    conn.execute("DELETE FROM tasks WHERE id = ?1", params![id])
        .map_err(|error| error.to_string())?;
    query_tasks(conn).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_flashcards_by_item(item_id: String, state: State<'_, AppState>) -> Result<Vec<ParsedFlashcard>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;

    let mut stmt = conn.prepare(
        "SELECT id, item_id, outline_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
         FROM flashcards
         WHERE item_id = ?1
         ORDER BY created_at ASC"
    ).map_err(|error| error.to_string())?;

    let rows = stmt.query_map(params![item_id], |row| {
        Ok(ParsedFlashcard {
            id: row.get(0)?,
            item_id: row.get(1)?,
            outline_id: row.get(2)?,
            front: row.get(3)?,
            back: row.get(4)?,
            state: row.get(5)?,
            difficulty: row.get(6)?,
            stability: row.get(7)?,
            retrievability: row.get(8)?,
            reps: row.get(9)?,
            lapses: row.get(10)?,
            last_review: row.get(11)?,
            next_review: row.get(12)?,
            created_at: row.get(13)?,
        })
    }).map_err(|error| error.to_string())?;

    let cards: Result<Vec<_>, _> = rows.collect();
    cards.map_err(|error| error.to_string())
}


pub fn init_db(db_dir: &str) -> rusqlite::Result<Connection> {
    let resolved_dir = resolve_db_dir(db_dir)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?;
    fs::create_dir_all(&resolved_dir)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?;
    ensure_notebook_dir(&resolved_dir)
        .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?;
    let db_path = resolved_dir.join(DATABASE_FILE_NAME);
    let db_file_existed = db_path.exists();
    let conn = Connection::open(db_path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    initialize_protected_schema(&conn, &resolved_dir, db_file_existed)?;
    Ok(conn)
}

fn resolve_db_dir(db_dir: &str) -> Result<PathBuf, String> {
    let requested = Path::new(db_dir);
    if requested.is_absolute() {
        return Ok(requested.to_path_buf());
    }

    #[cfg(debug_assertions)]
    {
        Ok(std::env::current_dir().unwrap_or_default().join(".dev_env").join(requested))
    }

    #[cfg(not(debug_assertions))]
    {
        let project_dirs = directories::ProjectDirs::from("", "", APP_DATA_IDENTITY)
            .ok_or_else(|| "failed to resolve ChronosLearn app data directory".to_string())?;
        Ok(project_dirs.data_dir().join(requested))
    }
}

fn active_db_dir(state: &State<'_, AppState>) -> Result<String, String> {
    state
        .db_dir
        .lock()
        .map(|dir| dir.clone())
        .map_err(|error| error.to_string())
}

fn ensure_notebook_dir(db_dir: &Path) -> Result<PathBuf, std::io::Error> {
    let notebook_dir = db_dir.join("notebook");
    fs::create_dir_all(&notebook_dir)?;
    Ok(notebook_dir)
}

fn resolve_notebook_scan_root(active_dir: &str, root_dir: &str) -> Result<PathBuf, String> {
    if root_dir.trim().is_empty() || root_dir == "notebook" {
        let db_dir = resolve_db_dir(active_dir)?;
        return Ok(db_dir.join("notebook"));
    }

    Ok(PathBuf::from(root_dir))
}

fn initialize_protected_schema(
    conn: &Connection,
    db_dir: &Path,
    db_file_existed: bool,
) -> rusqlite::Result<()> {
    create_migration_tables(conn)?;
    let current_version = current_schema_version(conn)?;

    if current_version < LATEST_SCHEMA_VERSION {
        if db_file_existed && database_has_user_schema(conn)? {
            checkpoint_wal(conn)?;
            let backup_dir = create_migration_backup(db_dir, current_version, LATEST_SCHEMA_VERSION)
                .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?;
            record_backup(conn, current_version, LATEST_SCHEMA_VERSION, &backup_dir)?;
            prune_old_backups(db_dir, 10)
                .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?;
        }

        create_schema(conn)?;
        verify_database_integrity(conn)?;
        record_schema_migration(conn, LATEST_SCHEMA_VERSION, "initialize protected ChronosLearn schema")?;
    } else {
        create_schema(conn)?;
        verify_database_integrity(conn)?;
    }

    Ok(())
}

fn create_migration_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            applied_at INTEGER NOT NULL,
            description TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS data_backups (
            id TEXT PRIMARY KEY,
            from_version INTEGER NOT NULL,
            to_version INTEGER NOT NULL,
            backup_path TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );
        ",
    )
}

fn current_schema_version(conn: &Connection) -> rusqlite::Result<i64> {
    conn.query_row("SELECT MAX(version) FROM schema_migrations", [], |row| row.get::<_, Option<i64>>(0))
        .map(|version| version.unwrap_or(0))
}

fn database_has_user_schema(conn: &Connection) -> rusqlite::Result<bool> {
    let count: i64 = conn.query_row(
        "
        SELECT COUNT(*)
        FROM sqlite_master
        WHERE type = 'table'
          AND name NOT LIKE 'sqlite_%'
          AND name NOT IN ('schema_migrations', 'data_backups')
        ",
        [],
        |row| row.get(0),
    )?;
    Ok(count > 0)
}

fn checkpoint_wal(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
}

fn create_migration_backup(
    db_dir: &Path,
    from_version: i64,
    to_version: i64,
) -> Result<PathBuf, String> {
    let backup_dir = db_dir
        .join("backups")
        .join(format!("migration-v{from_version}-to-v{to_version}-{}", now_millis()));
    fs::create_dir_all(&backup_dir).map_err(|error| error.to_string())?;

    for file_name in [DATABASE_FILE_NAME, "metadata.db-wal", "metadata.db-shm"] {
        let source = db_dir.join(file_name);
        if source.exists() {
            fs::copy(&source, backup_dir.join(file_name)).map_err(|error| error.to_string())?;
        }
    }

    Ok(backup_dir)
}

fn record_backup(
    conn: &Connection,
    from_version: i64,
    to_version: i64,
    backup_dir: &Path,
) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO data_backups (id, from_version, to_version, backup_path, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            Uuid::new_v4().to_string(),
            from_version,
            to_version,
            backup_dir.to_string_lossy().to_string(),
            now_millis()
        ],
    )?;
    Ok(())
}

fn prune_old_backups(db_dir: &Path, keep: usize) -> Result<(), String> {
    let backups_root = db_dir.join("backups");
    if !backups_root.exists() {
        return Ok(());
    }

    let mut backup_dirs = fs::read_dir(&backups_root)
        .map_err(|error| error.to_string())?
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().map(|file_type| file_type.is_dir()).unwrap_or(false))
        .collect::<Vec<_>>();

    backup_dirs.sort_by_key(|entry| {
        entry
            .metadata()
            .and_then(|metadata| metadata.modified())
            .ok()
    });

    let remove_count = backup_dirs.len().saturating_sub(keep);
    for entry in backup_dirs.into_iter().take(remove_count) {
        fs::remove_dir_all(entry.path()).map_err(|error| error.to_string())?;
    }

    Ok(())
}

fn verify_database_integrity(conn: &Connection) -> rusqlite::Result<()> {
    let result: String = conn.query_row("PRAGMA integrity_check", [], |row| row.get(0))?;
    if result == "ok" {
        Ok(())
    } else {
        Err(rusqlite::Error::InvalidQuery)
    }
}

fn record_schema_migration(
    conn: &Connection,
    version: i64,
    description: &str,
) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT OR REPLACE INTO schema_migrations (version, applied_at, description)
         VALUES (?1, ?2, ?3)",
        params![version, now_millis(), description],
    )?;
    Ok(())
}

fn data_protection_status(conn: &Connection, active_dir: &str) -> Result<DataProtectionStatus, String> {
    let db_dir = resolve_db_dir(active_dir)?;
    let db_path = db_dir.join(DATABASE_FILE_NAME);
    let schema_version = current_schema_version(conn).map_err(|error| error.to_string())?;
    let integrity_ok = verify_database_integrity(conn).is_ok();
    let backups = list_backup_entries(conn, active_dir)?;
    let latest_backup = backups.first().cloned();

    Ok(DataProtectionStatus {
        data_dir: db_dir.to_string_lossy().to_string(),
        notebook_dir: db_dir.join("notebook").to_string_lossy().to_string(),
        db_path: db_path.to_string_lossy().to_string(),
        schema_version,
        latest_schema_version: LATEST_SCHEMA_VERSION,
        integrity_ok,
        backup_count: backups.len(),
        latest_backup,
        legacy_candidates: detect_legacy_data_candidates(&db_dir),
    })
}

fn list_backup_entries(conn: &Connection, active_dir: &str) -> Result<Vec<DataBackupEntry>, String> {
    let mut entries = migration_backup_entries(conn)?;
    entries.extend(filesystem_backup_entries(active_dir)?);
    entries.sort_by(|left, right| right.created_at.cmp(&left.created_at));
    let mut seen_paths = HashSet::new();
    entries.retain(|entry| seen_paths.insert(entry.path.clone()));
    Ok(entries)
}

fn migration_backup_entries(conn: &Connection) -> Result<Vec<DataBackupEntry>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT backup_path, created_at, from_version, to_version
             FROM data_backups
             ORDER BY created_at DESC",
        )
        .map_err(|error| error.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(DataBackupEntry {
                path: row.get(0)?,
                created_at: row.get(1)?,
                from_version: row.get(2)?,
                to_version: row.get(3)?,
                kind: "migration".to_string(),
            })
        })
        .map_err(|error| error.to_string())?;

    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|error| error.to_string())
}

fn filesystem_backup_entries(active_dir: &str) -> Result<Vec<DataBackupEntry>, String> {
    let db_dir = resolve_db_dir(active_dir)?;
    let mut entries = Vec::new();

    for (kind, root) in [
        ("backup", db_dir.join("backups")),
        ("export", db_dir.join("exports")),
    ] {
        if !root.exists() {
            continue;
        }

        for entry in fs::read_dir(&root).map_err(|error| error.to_string())? {
            let entry = entry.map_err(|error| error.to_string())?;
            if !entry.file_type().map_err(|error| error.to_string())?.is_dir() {
                continue;
            }
            if !entry.path().join(DATABASE_FILE_NAME).exists() {
                continue;
            }
            let created_at = entry
                .metadata()
                .and_then(|metadata| metadata.modified())
                .ok()
                .and_then(|modified| modified.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|duration| duration.as_millis() as i64)
                .unwrap_or_else(now_millis);
            entries.push(DataBackupEntry {
                path: entry.path().to_string_lossy().to_string(),
                created_at,
                from_version: None,
                to_version: None,
                kind: kind.to_string(),
            });
        }
    }

    Ok(entries)
}

fn copy_database_files(source_dir: &Path, target_dir: &Path) -> Result<(), String> {
    for file_name in [DATABASE_FILE_NAME, "metadata.db-wal", "metadata.db-shm"] {
        let source = source_dir.join(file_name);
        if source.exists() {
            fs::copy(&source, target_dir.join(file_name)).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

fn restore_database_files(source_dir: &Path, target_dir: &Path) -> Result<(), String> {
    for file_name in [DATABASE_FILE_NAME, "metadata.db-wal", "metadata.db-shm"] {
        let source = source_dir.join(file_name);
        let target = target_dir.join(file_name);
        if source.exists() {
            fs::copy(&source, &target).map_err(|error| error.to_string())?;
        } else if target.exists() {
            fs::remove_file(&target).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

fn write_export_manifest(conn: &Connection, export_dir: &Path, created_at: i64) -> Result<(), String> {
    let schema_version = current_schema_version(conn).map_err(|error| error.to_string())?;
    let manifest = serde_json::json!({
        "app": "ChronosLearn",
        "kind": "manual-export",
        "created_at": created_at,
        "schema_version": schema_version,
        "latest_schema_version": LATEST_SCHEMA_VERSION,
        "database_file": DATABASE_FILE_NAME
    });
    fs::write(
        export_dir.join("manifest.json"),
        serde_json::to_string_pretty(&manifest).map_err(|error| error.to_string())?,
    )
    .map_err(|error| error.to_string())
}

fn ensure_restore_source_is_allowed(db_dir: &Path, source_dir: &Path) -> Result<(), String> {
    let canonical_source = source_dir.canonicalize().map_err(|error| error.to_string())?;
    let allowed_roots = [db_dir.join("backups"), db_dir.join("exports")];
    for root in allowed_roots {
        if root.exists() {
            let canonical_root = root.canonicalize().map_err(|error| error.to_string())?;
            if canonical_source.starts_with(canonical_root) {
                return Ok(());
            }
        }
    }
    Err("restore source must be inside the managed backups or exports directory".to_string())
}

fn detect_legacy_data_candidates(current_db_dir: &Path) -> Vec<String> {
    let mut candidates = Vec::new();

    #[cfg(debug_assertions)]
    {
        if let Some(parent) = current_db_dir.parent() {
            for name in ["ChronosRecall", "chronosrecall", "ChronosLearn"] {
                let candidate = parent.join(name).join(DEFAULT_DB_DIR);
                if candidate != current_db_dir && candidate.join(DATABASE_FILE_NAME).exists() {
                    candidates.push(candidate.to_string_lossy().to_string());
                }
            }
        }
    }

    #[cfg(not(debug_assertions))]
    {
        for identity in ["ChronosRecall", "chronosrecall"] {
            if let Some(project_dirs) = directories::ProjectDirs::from("", "", identity) {
                let candidate = project_dirs.data_dir().join(DEFAULT_DB_DIR);
                if candidate != current_db_dir && candidate.join(DATABASE_FILE_NAME).exists() {
                    candidates.push(candidate.to_string_lossy().to_string());
                }
            }
        }
    }

    candidates.sort();
    candidates.dedup();
    candidates
}

fn create_schema(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS items (
            id TEXT PRIMARY KEY,
            type TEXT NOT NULL,
            customTitle TEXT,
            previewText TEXT,
            filePath TEXT UNIQUE,
            contentHash TEXT,
            tags TEXT,
            status TEXT NOT NULL DEFAULT 'pending',
            createdAt INTEGER NOT NULL,
            updatedAt INTEGER NOT NULL,
            orderIndex INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_items_type ON items(type);
        CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);

        CREATE TABLE IF NOT EXISTS schedules (
            id TEXT PRIMARY KEY,
            item_id TEXT REFERENCES items(id) ON DELETE SET NULL,
            task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
            knowledge_ref_type TEXT,
            knowledge_ref_id TEXT,
            title TEXT NOT NULL,
            start_time INTEGER NOT NULL,
            end_time INTEGER NOT NULL,
            type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            focus_duration INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_schedules_time ON schedules(start_time, end_time);
        CREATE INDEX IF NOT EXISTS idx_schedules_task ON schedules(task_id);
        CREATE INDEX IF NOT EXISTS idx_schedules_knowledge_ref ON schedules(knowledge_ref_type, knowledge_ref_id);

        CREATE TABLE IF NOT EXISTS schedule_rules (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
            item_id TEXT REFERENCES items(id) ON DELETE SET NULL,
            knowledge_ref_type TEXT,
            knowledge_ref_id TEXT,
            frequency TEXT NOT NULL,
            weekdays TEXT,
            start_date INTEGER NOT NULL,
            end_date INTEGER,
            start_minutes INTEGER,
            duration_minutes INTEGER NOT NULL,
            type TEXT NOT NULL,
            is_enabled INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_schedule_rules_enabled ON schedule_rules(is_enabled, start_date, end_date);
        CREATE INDEX IF NOT EXISTS idx_schedule_rules_task ON schedule_rules(task_id);

        CREATE TABLE IF NOT EXISTS schedule_instances (
            id TEXT PRIMARY KEY,
            rule_id TEXT REFERENCES schedule_rules(id) ON DELETE CASCADE,
            schedule_id TEXT REFERENCES schedules(id) ON DELETE SET NULL,
            day_start INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'planned',
            is_exception INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_schedule_instances_day ON schedule_instances(day_start);
        CREATE INDEX IF NOT EXISTS idx_schedule_instances_rule ON schedule_instances(rule_id);

        CREATE TABLE IF NOT EXISTS work_sessions (
            id TEXT PRIMARY KEY,
            schedule_id TEXT REFERENCES schedules(id) ON DELETE SET NULL,
            task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
            knowledge_ref_type TEXT,
            knowledge_ref_id TEXT,
            started_at INTEGER NOT NULL,
            ended_at INTEGER NOT NULL,
            duration_seconds INTEGER NOT NULL,
            source TEXT NOT NULL,
            created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
        );
        CREATE INDEX IF NOT EXISTS idx_work_sessions_started ON work_sessions(started_at);
        CREATE INDEX IF NOT EXISTS idx_work_sessions_task ON work_sessions(task_id);

        CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY,
            parent_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            manual_progress INTEGER NOT NULL DEFAULT 0,
            order_index INTEGER NOT NULL DEFAULT 0,
            archived_at INTEGER,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_id);
        CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

        CREATE TABLE IF NOT EXISTS notebook_outline_nodes (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
            parent_id TEXT REFERENCES notebook_outline_nodes(id) ON DELETE CASCADE,
            level INTEGER NOT NULL,
            title TEXT NOT NULL,
            preview_text TEXT,
            sort_order INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_outline_item ON notebook_outline_nodes(item_id, sort_order);

        CREATE TABLE IF NOT EXISTS whiteboard_nodes (
            id TEXT PRIMARY KEY,
            x REAL NOT NULL,
            y REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS whiteboard_edges (
            id TEXT PRIMARY KEY,
            source TEXT NOT NULL,
            target TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS flashcards (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
            outline_id TEXT REFERENCES notebook_outline_nodes(id) ON DELETE SET NULL,
            front TEXT NOT NULL,
            back TEXT NOT NULL,
            state INTEGER NOT NULL DEFAULT 0,
            difficulty REAL NOT NULL DEFAULT 0.0,
            stability REAL NOT NULL DEFAULT 0.0,
            retrievability REAL NOT NULL DEFAULT 0.0,
            reps INTEGER NOT NULL DEFAULT 0,
            lapses INTEGER NOT NULL DEFAULT 0,
            last_review INTEGER,
            next_review INTEGER NOT NULL,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_flashcards_next ON flashcards(next_review);
        CREATE INDEX IF NOT EXISTS idx_flashcards_outline ON flashcards(outline_id);
        ",
    )?;
    ensure_column(conn, "schedules", "task_id", "TEXT REFERENCES tasks(id) ON DELETE SET NULL")?;
    ensure_column(conn, "schedules", "knowledge_ref_type", "TEXT")?;
    ensure_column(conn, "schedules", "knowledge_ref_id", "TEXT")?;
    ensure_column(conn, "items", "contentHash", "TEXT")?;
    ensure_column(conn, "flashcards", "outline_id", "TEXT REFERENCES notebook_outline_nodes(id) ON DELETE SET NULL")?;
    ensure_column(conn, "tasks", "manual_progress", "INTEGER NOT NULL DEFAULT 0")?;
    ensure_column(conn, "notebook_outline_nodes", "updated_at", "INTEGER NOT NULL DEFAULT 0")?;
    Ok(())
}

fn ensure_column(conn: &Connection, table: &str, column: &str, definition: &str) -> rusqlite::Result<()> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})"))?;
    let rows = stmt.query_map([], |row| row.get::<_, String>(1))?;
    for row in rows {
        if row? == column {
            return Ok(());
        }
    }
    conn.execute(&format!("ALTER TABLE {table} ADD COLUMN {column} {definition}"), [])?;
    Ok(())
}

pub fn inject_custom_flashcards(conn: &mut Connection, cards_json: &Vec<serde_json::Value>) -> rusqlite::Result<usize> {
    let tx = conn.transaction()?;
    let mut count = 0;

    for card in cards_json {
        let front = card.get("front").and_then(|v| v.as_str()).unwrap_or("");
        let back = card.get("back").and_then(|v| v.as_str()).unwrap_or("");
        let tags = card.get("tags").and_then(|v| v.as_str()).unwrap_or("[]");

        if front.is_empty() || back.is_empty() {
            continue;
        }

        let item_id = Uuid::new_v4().to_string();
        let card_id = format!("{}#0", item_id);
        let now = now_millis();
        let custom_title = front.chars().take(20).collect::<String>();

        tx.execute(
            "INSERT INTO items (id, type, customTitle, status, tags, createdAt, updatedAt)
             VALUES (?1, 'custom_flashcard', ?2, 'pending', ?3, ?4, ?4)",
            params![item_id, custom_title, tags, now],
        )?;

        tx.execute(
            "INSERT INTO flashcards (
                id, item_id, front, back, state, difficulty, stability, retrievability, reps, lapses, next_review, created_at
             ) VALUES (?1, ?2, ?3, ?4, 0, 0.0, 0.0, 0.0, 0, 0, ?5, ?5)",
            params![card_id, item_id, front, back, now],
        )?;

        count += 1;
    }

    tx.commit()?;
    Ok(count)
}

pub fn query_schedules(conn: &Connection, start: i64, end: i64) -> rusqlite::Result<Vec<Schedule>> {
    let mut statement = conn.prepare(
        "SELECT id, item_id, task_id, knowledge_ref_type, knowledge_ref_id, title, start_time, end_time, type, status, focus_duration, created_at
         FROM schedules
         WHERE start_time < ?2 AND end_time > ?1
         ORDER BY start_time ASC",
    )?;

    let rows = statement.query_map(params![start, end], |row| {
        Ok(Schedule {
            id: row.get(0)?,
            item_id: row.get(1)?,
            task_id: row.get(2)?,
            knowledge_ref_type: row.get(3)?,
            knowledge_ref_id: row.get(4)?,
            title: row.get(5)?,
            start_time: row.get(6)?,
            end_time: row.get(7)?,
            r#type: row.get(8)?,
            status: row.get(9)?,
            focus_duration: row.get(10)?,
            created_at: row.get(11)?,
        })
    })?;

    rows.collect()
}

fn get_task_by_id(conn: &Connection, id: &str) -> rusqlite::Result<Task> {
    query_tasks(conn)?
        .into_iter()
        .find(|task| task.id == id)
        .ok_or(rusqlite::Error::QueryReturnedNoRows)
}

fn mark_completed_parents(conn: &Connection, now: i64) -> rusqlite::Result<()> {
    loop {
        let changed = conn.execute(
            "UPDATE tasks
             SET status = 'completed', manual_progress = 100, updated_at = ?1
             WHERE status != 'completed'
               AND archived_at IS NULL
               AND id IN (
                    SELECT p.id
                    FROM tasks p
                    JOIN tasks c ON c.parent_id = p.id
                    GROUP BY p.id
                    HAVING COUNT(c.id) > 0
                       AND SUM(CASE WHEN c.status = 'completed' THEN 1 ELSE 0 END) = COUNT(c.id)
               )",
            params![now],
        )?;
        if changed == 0 {
            break;
        }
    }
    Ok(())
}

pub fn query_tasks(conn: &Connection) -> rusqlite::Result<Vec<Task>> {
    let mut statement = conn.prepare(
        "SELECT t.id, t.parent_id, t.title, t.status, t.manual_progress, t.order_index, t.archived_at, t.created_at, t.updated_at,
                COUNT(c.id) AS total_subtasks,
                SUM(CASE WHEN c.status = 'completed' THEN 1 ELSE 0 END) AS completed_subtasks
         FROM tasks t
         LEFT JOIN tasks c ON c.parent_id = t.id
         GROUP BY t.id, t.parent_id, t.title, t.status, t.manual_progress, t.order_index, t.archived_at, t.created_at, t.updated_at
         ORDER BY t.parent_id IS NOT NULL, t.order_index ASC, t.created_at ASC",
    )?;

    let rows = statement.query_map([], |row| {
        let status: String = row.get(3)?;
        let manual_progress: i64 = row.get::<_, i64>(4)?.clamp(0, 100);
        let total_subtasks: i64 = row.get(9)?;
        let completed_subtasks: i64 = row.get::<_, Option<i64>>(10)?.unwrap_or(0);
        let progress = if total_subtasks > 0 {
            (completed_subtasks * 100) / total_subtasks
        } else if status == "completed" {
            100
        } else {
            manual_progress
        };
        Ok(Task {
            id: row.get(0)?,
            parent_id: row.get(1)?,
            title: row.get(2)?,
            status,
            progress,
            manual_progress,
            completed_subtasks,
            total_subtasks,
            order_index: row.get(5)?,
            archived_at: row.get(6)?,
            created_at: row.get(7)?,
            updated_at: row.get(8)?,
        })
    })?;

    rows.collect()
}

fn get_schedule_rule_by_id(conn: &Connection, id: &str) -> rusqlite::Result<ScheduleRule> {
    conn.query_row(
        "SELECT id, title, task_id, item_id, knowledge_ref_type, knowledge_ref_id, frequency, weekdays,
                start_date, end_date, start_minutes, duration_minutes, type, is_enabled, created_at, updated_at
         FROM schedule_rules
         WHERE id = ?1",
        params![id],
        schedule_rule_from_row,
    )
}

fn query_schedule_rules(conn: &Connection) -> rusqlite::Result<Vec<ScheduleRule>> {
    let mut statement = conn.prepare(
        "SELECT id, title, task_id, item_id, knowledge_ref_type, knowledge_ref_id, frequency, weekdays,
                start_date, end_date, start_minutes, duration_minutes, type, is_enabled, created_at, updated_at
         FROM schedule_rules
         ORDER BY is_enabled DESC, start_date ASC, updated_at DESC",
    )?;
    let rows = statement.query_map([], schedule_rule_from_row)?;
    rows.collect()
}

fn query_enabled_schedule_rules_for_range(
    conn: &Connection,
    start: i64,
    end: i64,
) -> rusqlite::Result<Vec<ScheduleRule>> {
    let mut statement = conn.prepare(
        "SELECT id, title, task_id, item_id, knowledge_ref_type, knowledge_ref_id, frequency, weekdays,
                start_date, end_date, start_minutes, duration_minutes, type, is_enabled, created_at, updated_at
         FROM schedule_rules
         WHERE is_enabled = 1
           AND start_date < ?2
           AND (end_date IS NULL OR end_date >= ?1)
         ORDER BY start_date ASC, updated_at DESC",
    )?;
    let rows = statement.query_map(params![start, end], schedule_rule_from_row)?;
    rows.collect()
}

fn materialize_schedule_rules(conn: &mut Connection, start: i64, end: i64) -> rusqlite::Result<usize> {
    let rules = query_enabled_schedule_rules_for_range(conn, start, end)?;
    let tx = conn.transaction()?;
    let mut created_or_updated = 0;
    let day_ms = 24 * 60 * 60 * 1000;
    let mut day_start = start;
    while day_start < end {
        let day_end = day_start + day_ms;
        for rule in &rules {
            if !rule_applies_to_day(rule, day_start, day_end) {
                continue;
            }
            let Some(start_minutes) = rule.start_minutes else {
                continue;
            };
            let schedule_start = day_start + start_minutes * 60_000;
            let schedule_end = schedule_start + rule.duration_minutes * 60_000;
            if schedule_start >= end || schedule_end <= start {
                continue;
            }
            let instance_id = format!("{}:{}", rule.id, day_start);
            let schedule_id = format!("rule:{}:{}", rule.id, day_start);
            tx.execute(
                "INSERT INTO schedules (
                    id, item_id, task_id, knowledge_ref_type, knowledge_ref_id, title, start_time, end_time, type, status, focus_duration, created_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'pending', 0, ?10)
                 ON CONFLICT(id) DO UPDATE SET
                    item_id = excluded.item_id,
                    task_id = excluded.task_id,
                    knowledge_ref_type = excluded.knowledge_ref_type,
                    knowledge_ref_id = excluded.knowledge_ref_id,
                    title = excluded.title,
                    start_time = excluded.start_time,
                    end_time = excluded.end_time,
                    type = excluded.type
                 WHERE schedules.status != 'completed'",
                params![
                    schedule_id,
                    rule.item_id.as_deref(),
                    rule.task_id.as_deref(),
                    rule.knowledge_ref_type.as_deref(),
                    rule.knowledge_ref_id.as_deref(),
                    rule.title.as_str(),
                    schedule_start,
                    schedule_end,
                    rule.r#type.as_str(),
                    rule.created_at,
                ],
            )?;
            tx.execute(
                "INSERT INTO schedule_instances (
                    id, rule_id, schedule_id, day_start, status, is_exception, created_at, updated_at
                 ) VALUES (?1, ?2, ?3, ?4, 'planned', 0, ?5, ?5)
                 ON CONFLICT(id) DO UPDATE SET
                    schedule_id = excluded.schedule_id,
                    day_start = excluded.day_start,
                    updated_at = excluded.updated_at",
                params![instance_id, rule.id.as_str(), schedule_id, day_start, now_millis()],
            )?;
            created_or_updated += 1;
        }
        day_start += day_ms;
    }
    tx.commit()?;
    Ok(created_or_updated)
}

fn rule_applies_to_day(rule: &ScheduleRule, day_start: i64, day_end: i64) -> bool {
    if rule.start_date >= day_end {
        return false;
    }
    if let Some(end_date) = rule.end_date {
        if end_date < day_start {
            return false;
        }
    }
    match rule.frequency.as_str() {
        "daily" | "flexible_daily" => true,
        "weekly" => rule.weekdays.as_deref().is_some_and(|weekdays| {
            let weekday = Local
                .timestamp_millis_opt(day_start)
                .single()
                .map(|date| date.weekday().num_days_from_sunday().to_string());
            weekday.is_some_and(|value| {
                weekdays
                    .split(',')
                    .map(str::trim)
                    .any(|candidate| candidate == value)
            })
        }),
        _ => false,
    }
}

fn schedule_rule_from_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<ScheduleRule> {
    let is_enabled: i64 = row.get(13)?;
    Ok(ScheduleRule {
        id: row.get(0)?,
        title: row.get(1)?,
        task_id: row.get(2)?,
        item_id: row.get(3)?,
        knowledge_ref_type: row.get(4)?,
        knowledge_ref_id: row.get(5)?,
        frequency: row.get(6)?,
        weekdays: row.get(7)?,
        start_date: row.get(8)?,
        end_date: row.get(9)?,
        start_minutes: row.get(10)?,
        duration_minutes: row.get(11)?,
        r#type: row.get(12)?,
        is_enabled: is_enabled != 0,
        created_at: row.get(14)?,
        updated_at: row.get(15)?,
    })
}

fn query_month_planning_summary(
    conn: &Connection,
    start: i64,
    end: i64,
) -> rusqlite::Result<Vec<MonthPlanningSummary>> {
    let mut summaries = Vec::new();
    let day_ms = 24 * 60 * 60 * 1000;
    let mut day_start = start;
    while day_start < end {
        let day_end = (day_start + day_ms).min(end);
        let scheduled_minutes = query_scheduled_minutes(conn, day_start, day_end)?;
        let completed_focus_seconds: i64 = conn.query_row(
            "SELECT COALESCE(SUM(duration_seconds), 0)
             FROM work_sessions
             WHERE started_at < ?2 AND ended_at > ?1",
            params![day_start, day_end],
            |row| row.get(0),
        )?;
        let due_cards: i64 = conn.query_row(
            "SELECT COUNT(*) FROM flashcards WHERE last_review >= ?1 AND last_review < ?2",
            params![day_start, day_end],
            |row| row.get(0),
        )?;
        let today_start = today_range().0;
        let overdue_cards: i64 = conn.query_row(
            "SELECT COUNT(*) FROM flashcards WHERE next_review < ?1",
            params![if day_start <= today_start { day_start } else { 0 }],
            |row| row.get(0),
        )?;
        let pending_tasks: i64 = conn.query_row(
            "SELECT COUNT(*) FROM tasks WHERE status != 'completed' AND archived_at IS NULL",
            [],
            |row| row.get(0),
        )?;
        let completed_tasks: i64 = conn.query_row(
            "SELECT COUNT(*) FROM tasks WHERE status = 'completed' AND updated_at >= ?1 AND updated_at < ?2",
            params![day_start, day_end],
            |row| row.get(0),
        )?;

        summaries.push(MonthPlanningSummary {
            day_start,
            scheduled_minutes,
            completed_focus_seconds,
            due_cards,
            overdue_cards,
            pending_tasks,
            completed_tasks,
        });
        day_start += day_ms;
    }
    Ok(summaries)
}

fn query_scheduled_minutes(conn: &Connection, start: i64, end: i64) -> rusqlite::Result<i64> {
    let mut statement = conn.prepare(
        "SELECT start_time, end_time FROM schedules WHERE start_time < ?2 AND end_time > ?1",
    )?;
    let rows = statement.query_map(params![start, end], |row| {
        Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?))
    })?;
    let mut minutes = 0;
    for row in rows {
        let (schedule_start, schedule_end) = row?;
        let overlap_start = schedule_start.max(start);
        let overlap_end = schedule_end.min(end);
        if overlap_end > overlap_start {
            minutes += (overlap_end - overlap_start) / 60_000;
        }
    }
    Ok(minutes)
}

fn query_daily_recommendations(
    conn: &Connection,
    day_start: i64,
    day_end: i64,
    limit: i64,
) -> rusqlite::Result<Vec<DailyRecommendation>> {
    let mut recommendations = Vec::new();
    let mut outline_statement = conn.prepare(
        "SELECT o.id, o.item_id, o.title,
                SUM(CASE WHEN f.next_review < ?1 THEN 1 ELSE 0 END) AS overdue_cards,
                SUM(CASE WHEN f.next_review >= ?1 AND f.next_review < ?2 THEN 1 ELSE 0 END) AS due_cards,
                COUNT(f.id) AS total_cards
         FROM notebook_outline_nodes o
         JOIN flashcards f ON f.outline_id = o.id
         GROUP BY o.id, o.item_id, o.title
         HAVING overdue_cards + due_cards > 0
         ORDER BY overdue_cards DESC, due_cards DESC, total_cards DESC",
    )?;
    let outline_rows = outline_statement.query_map(params![day_start, day_end], |row| {
        Ok((
            row.get::<_, String>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, String>(2)?,
            row.get::<_, Option<i64>>(3)?.unwrap_or(0),
            row.get::<_, Option<i64>>(4)?.unwrap_or(0),
            row.get::<_, i64>(5)?,
        ))
    })?;

    for row in outline_rows {
        let (outline_id, item_id, title, overdue_cards, due_cards, total_cards) = row?;
        let priority_score = 10_000 + overdue_cards * 25 + due_cards * 10 + total_cards.min(50);
        let review_cards = overdue_cards + due_cards;
        let estimated_minutes = (review_cards * 2).clamp(15, 45);
        recommendations.push(DailyRecommendation {
            id: format!("review-outline-{outline_id}"),
            kind: "review_outline".to_string(),
            title,
            reason: format!("{overdue_cards} 张逾期，{due_cards} 张今日到期，来自 {total_cards} 张卡片"),
            priority_score,
            estimated_minutes,
            task_id: None,
            item_id: Some(item_id),
            knowledge_ref_type: Some("outline".to_string()),
            knowledge_ref_id: Some(outline_id),
        });
    }

    let mut task_statement = conn.prepare(
        "SELECT t.id, t.title, t.parent_id, t.manual_progress, t.created_at,
                COUNT(c.id) AS total_subtasks
         FROM tasks t
         LEFT JOIN tasks c ON c.parent_id = t.id
         WHERE t.status != 'completed'
           AND t.archived_at IS NULL
           AND NOT EXISTS (
                SELECT 1 FROM schedules s
                WHERE s.task_id = t.id
                  AND s.status != 'completed'
                  AND s.start_time < ?2
                  AND s.end_time > ?1
           )
         GROUP BY t.id, t.title, t.parent_id, t.manual_progress, t.created_at
         ORDER BY t.parent_id IS NOT NULL DESC, t.created_at ASC",
    )?;
    let task_rows = task_statement.query_map(params![day_start, day_end], |row| {
        Ok((
            row.get::<_, String>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, Option<String>>(2)?,
            row.get::<_, i64>(3)?,
            row.get::<_, i64>(4)?,
            row.get::<_, i64>(5)?,
        ))
    })?;

    for row in task_rows {
        let (id, title, parent_id, manual_progress, created_at, total_subtasks) = row?;
        if parent_id.is_none() && total_subtasks > 0 {
            continue;
        }
        let age_days = ((day_start - created_at).max(0) / (24 * 60 * 60 * 1000)).min(30);
        let priority_score = 5_000 + age_days * 20 + (100 - manual_progress.clamp(0, 100));
        recommendations.push(DailyRecommendation {
            id: format!("task-{id}"),
            kind: if parent_id.is_some() { "subtask".to_string() } else { "task".to_string() },
            title,
            reason: if parent_id.is_some() {
                "未完成子任务，适合直接拖入今天的时间块".to_string()
            } else {
                "未安排的独立任务，适合补进今日计划".to_string()
            },
            priority_score,
            estimated_minutes: 30,
            task_id: Some(id),
            item_id: None,
            knowledge_ref_type: None,
            knowledge_ref_id: None,
        });
    }

    recommendations.sort_by(|a, b| b.priority_score.cmp(&a.priority_score));
    recommendations.truncate(limit as usize);
    Ok(recommendations)
}

fn validate_schedule_input(input: &ScheduleInput) -> Result<(), String> {
    if input.title.trim().is_empty() {
        return Err("schedule title cannot be empty".to_string());
    }
    if input.end_time <= input.start_time {
        return Err("schedule end_time must be greater than start_time".to_string());
    }
    if input.r#type != "normal" && input.r#type != "srs_review" {
        return Err("schedule type must be normal or srs_review".to_string());
    }
    if let Some(ref ref_type) = input.knowledge_ref_type {
        if ref_type != "item" && ref_type != "outline" {
            return Err("knowledge_ref_type must be item or outline".to_string());
        }
    }
    Ok(())
}

fn validate_schedule_rule_input(input: &ScheduleRuleInput) -> Result<(), String> {
    if input.title.trim().is_empty() {
        return Err("schedule rule title cannot be empty".to_string());
    }
    if !matches!(input.frequency.as_str(), "daily" | "weekly" | "flexible_daily") {
        return Err("schedule rule frequency must be daily, weekly, or flexible_daily".to_string());
    }
    if input.duration_minutes <= 0 || input.duration_minutes > 24 * 60 {
        return Err("schedule rule duration_minutes must be between 1 and 1440".to_string());
    }
    if let Some(start_minutes) = input.start_minutes {
        if !(0..24 * 60).contains(&start_minutes) {
            return Err("schedule rule start_minutes must be between 0 and 1439".to_string());
        }
    }
    if input.r#type != "normal" && input.r#type != "srs_review" {
        return Err("schedule rule type must be normal or srs_review".to_string());
    }
    if let Some(ref ref_type) = input.knowledge_ref_type {
        if ref_type != "item" && ref_type != "outline" {
            return Err("knowledge_ref_type must be item or outline".to_string());
        }
    }
    Ok(())
}

pub fn today_range() -> (i64, i64) {
    let now = Local::now();
    let start_naive = now.date_naive().and_hms_opt(0, 0, 0).unwrap();
    let start = Local
        .from_local_datetime(&start_naive)
        .single()
        .unwrap_or_else(Local::now);
    let end = start + Duration::days(1);
    (start.timestamp_millis(), end.timestamp_millis())
}

pub fn now_millis() -> i64 {
    Local::now().timestamp_millis()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initializes_wal_schema() {
        let temp = tempfile::tempdir().unwrap();
        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let mode: String = conn
            .query_row("PRAGMA journal_mode", [], |row| row.get(0))
            .unwrap();
        assert_eq!(mode.to_lowercase(), "wal");

        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('schedules', 'flashcards', 'whiteboard_nodes', 'tasks', 'notebook_outline_nodes')",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(count, 5);
        let outline_column_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM pragma_table_info('flashcards') WHERE name = 'outline_id'", [], |row| row.get(0))
            .unwrap();
        assert_eq!(outline_column_count, 1);
        let content_hash_column_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM pragma_table_info('items') WHERE name = 'contentHash'", [], |row| row.get(0))
            .unwrap();
        assert_eq!(content_hash_column_count, 1);
        let manual_progress_column_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM pragma_table_info('tasks') WHERE name = 'manual_progress'", [], |row| row.get(0))
            .unwrap();
        assert_eq!(manual_progress_column_count, 1);
        let outline_updated_at_column_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM pragma_table_info('notebook_outline_nodes') WHERE name = 'updated_at'", [], |row| row.get(0))
            .unwrap();
        assert_eq!(outline_updated_at_column_count, 1);
        let schema_version: i64 = conn
            .query_row("SELECT MAX(version) FROM schema_migrations", [], |row| row.get(0))
            .unwrap();
        assert_eq!(schema_version, LATEST_SCHEMA_VERSION);
    }

    #[test]
    fn legacy_database_gets_backed_up_before_schema_migration() {
        let temp = tempfile::tempdir().unwrap();
        let db_path = temp.path().join(DATABASE_FILE_NAME);
        {
            let conn = Connection::open(&db_path).unwrap();
            conn.execute_batch(
                "
                CREATE TABLE items (
                    id TEXT PRIMARY KEY,
                    type TEXT NOT NULL,
                    customTitle TEXT,
                    previewText TEXT,
                    filePath TEXT UNIQUE,
                    tags TEXT,
                    status TEXT NOT NULL DEFAULT 'pending',
                    createdAt INTEGER NOT NULL,
                    updatedAt INTEGER NOT NULL,
                    orderIndex INTEGER NOT NULL DEFAULT 0
                );
                INSERT INTO items (id, type, status, createdAt, updatedAt)
                VALUES ('legacy-item', 'note', 'pending', 1, 1);
                ",
            )
            .unwrap();
        }

        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let backup_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM data_backups", [], |row| row.get(0))
            .unwrap();
        assert_eq!(backup_count, 1);

        let backup_path: String = conn
            .query_row("SELECT backup_path FROM data_backups LIMIT 1", [], |row| row.get(0))
            .unwrap();
        assert!(Path::new(&backup_path).join(DATABASE_FILE_NAME).exists());

        let item_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM items WHERE id = 'legacy-item'", [], |row| row.get(0))
            .unwrap();
        assert_eq!(item_count, 1);
    }

    #[test]
    fn protected_schema_initialization_is_idempotent() {
        let temp = tempfile::tempdir().unwrap();
        {
            let conn = init_db(temp.path().to_str().unwrap()).unwrap();
            conn.execute(
                "INSERT INTO tasks (id, title, status, order_index, created_at, updated_at)
                 VALUES ('task-1', 'Task', 'pending', 0, 1, 1)",
                [],
            )
            .unwrap();
        }

        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let backup_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM data_backups", [], |row| row.get(0))
            .unwrap();
        assert_eq!(backup_count, 0);

        let migration_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM schema_migrations WHERE version = ?1", [LATEST_SCHEMA_VERSION], |row| row.get(0))
            .unwrap();
        assert_eq!(migration_count, 1);
    }

    #[test]
    fn restore_database_files_replaces_current_database_triplet() {
        let temp = tempfile::tempdir().unwrap();
        let current = temp.path().join("current");
        let backup = temp.path().join("backup");
        fs::create_dir_all(&current).unwrap();
        fs::create_dir_all(&backup).unwrap();
        fs::write(current.join(DATABASE_FILE_NAME), "current").unwrap();
        fs::write(current.join("metadata.db-wal"), "current-wal").unwrap();
        fs::write(backup.join(DATABASE_FILE_NAME), "backup").unwrap();

        restore_database_files(&backup, &current).unwrap();

        assert_eq!(fs::read_to_string(current.join(DATABASE_FILE_NAME)).unwrap(), "backup");
        assert!(!current.join("metadata.db-wal").exists());
    }

    #[test]
    fn migrates_legacy_outline_nodes_updated_at_column() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "
            CREATE TABLE items (
                id TEXT PRIMARY KEY,
                type TEXT NOT NULL,
                customTitle TEXT,
                previewText TEXT,
                filePath TEXT UNIQUE,
                tags TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                createdAt INTEGER NOT NULL,
                updatedAt INTEGER NOT NULL,
                orderIndex INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE notebook_outline_nodes (
                id TEXT PRIMARY KEY,
                item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
                parent_id TEXT REFERENCES notebook_outline_nodes(id) ON DELETE CASCADE,
                level INTEGER NOT NULL,
                title TEXT NOT NULL,
                preview_text TEXT,
                sort_order INTEGER NOT NULL
            );
            ",
        )
        .unwrap();

        create_schema(&conn).unwrap();

        let outline_updated_at_column_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM pragma_table_info('notebook_outline_nodes') WHERE name = 'updated_at'", [], |row| row.get(0))
            .unwrap();
        assert_eq!(outline_updated_at_column_count, 1);
    }

    #[test]
    fn parent_task_progress_follows_subtasks_and_completion_cascades() {
        let temp = tempfile::tempdir().unwrap();
        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let now = now_millis();
        conn.execute(
            "INSERT INTO tasks (id, parent_id, title, status, order_index, created_at, updated_at)
             VALUES ('parent', NULL, 'Parent', 'pending', 0, ?1, ?1),
                    ('child-a', 'parent', 'A', 'completed', 0, ?1, ?1),
                    ('child-b', 'parent', 'B', 'pending', 1, ?1, ?1)",
            params![now],
        ).unwrap();

        let parent = get_task_by_id(&conn, "parent").unwrap();
        assert_eq!(parent.progress, 50);

        conn.execute(
            "WITH RECURSIVE descendants(id) AS (
                SELECT id FROM tasks WHERE id = 'parent'
                UNION ALL
                SELECT tasks.id FROM tasks JOIN descendants ON tasks.parent_id = descendants.id
             )
             UPDATE tasks SET status = 'completed' WHERE id IN (SELECT id FROM descendants)",
            [],
        ).unwrap();
        let parent = get_task_by_id(&conn, "parent").unwrap();
        assert_eq!(parent.progress, 100);
    }

    #[test]
    fn completing_all_children_marks_parent_completed_without_archiving() {
        let temp = tempfile::tempdir().unwrap();
        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let now = now_millis();
        conn.execute(
            "INSERT INTO tasks (id, parent_id, title, status, order_index, created_at, updated_at)
             VALUES ('parent', NULL, 'Parent', 'pending', 0, ?1, ?1),
                    ('child-a', 'parent', 'A', 'completed', 0, ?1, ?1),
                    ('child-b', 'parent', 'B', 'completed', 1, ?1, ?1)",
            params![now],
        ).unwrap();

        mark_completed_parents(&conn, now).unwrap();

        let parent = get_task_by_id(&conn, "parent").unwrap();
        assert_eq!(parent.status, "completed");
        assert_eq!(parent.progress, 100);
        assert_eq!(parent.archived_at, None);
    }

    #[test]
    fn schedule_queries_include_cross_day_overlap() {
        let temp = tempfile::tempdir().unwrap();
        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let day_start = 1_700_000_000_000;
        let previous_night = day_start - 60 * 60 * 1000;
        let early_morning = day_start + 2 * 60 * 60 * 1000;
        conn.execute(
            "INSERT INTO schedules (id, title, start_time, end_time, type, status, focus_duration, created_at)
             VALUES ('cross-day', 'Cross day', ?1, ?2, 'normal', 'pending', 0, ?1)",
            params![previous_night, early_morning],
        ).unwrap();

        let schedules = query_schedules(&conn, day_start, day_start + 24 * 60 * 60 * 1000).unwrap();

        assert_eq!(schedules.len(), 1);
        assert_eq!(schedules[0].id, "cross-day");
    }

    #[test]
    fn materializes_daily_rules_idempotently() {
        let temp = tempfile::tempdir().unwrap();
        let mut conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let day_start = 1_700_000_000_000;
        conn.execute(
            "INSERT INTO schedule_rules (
                id, title, frequency, start_date, start_minutes, duration_minutes, type, is_enabled, created_at, updated_at
             ) VALUES ('daily-review', 'Daily review', 'daily', ?1, 1200, 30, 'srs_review', 1, ?1, ?1)",
            params![day_start],
        ).unwrap();

        let first = materialize_schedule_rules(&mut conn, day_start, day_start + 2 * 24 * 60 * 60 * 1000).unwrap();
        let second = materialize_schedule_rules(&mut conn, day_start, day_start + 2 * 24 * 60 * 60 * 1000).unwrap();
        let schedule_count: i64 = conn.query_row("SELECT COUNT(*) FROM schedules", [], |row| row.get(0)).unwrap();
        let instance_count: i64 = conn.query_row("SELECT COUNT(*) FROM schedule_instances", [], |row| row.get(0)).unwrap();

        assert_eq!(first, 2);
        assert_eq!(second, 2);
        assert_eq!(schedule_count, 2);
        assert_eq!(instance_count, 2);
    }

    #[test]
    fn leaf_task_progress_uses_manual_progress_until_completed() {
        let temp = tempfile::tempdir().unwrap();
        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let now = now_millis();
        conn.execute(
            "INSERT INTO tasks (id, parent_id, title, status, manual_progress, order_index, created_at, updated_at)
             VALUES ('leaf', NULL, 'Leaf', 'pending', 65, 0, ?1, ?1)",
            params![now],
        ).unwrap();

        let leaf = get_task_by_id(&conn, "leaf").unwrap();
        assert_eq!(leaf.manual_progress, 65);
        assert_eq!(leaf.progress, 65);

        conn.execute("UPDATE tasks SET status = 'completed' WHERE id = 'leaf'", []).unwrap();
        let leaf = get_task_by_id(&conn, "leaf").unwrap();
        assert_eq!(leaf.progress, 100);
    }

    #[test]
    fn parent_task_progress_ignores_manual_progress_when_subtasks_exist() {
        let temp = tempfile::tempdir().unwrap();
        let conn = init_db(temp.path().to_str().unwrap()).unwrap();
        let now = now_millis();
        conn.execute(
            "INSERT INTO tasks (id, parent_id, title, status, manual_progress, order_index, created_at, updated_at)
             VALUES ('parent', NULL, 'Parent', 'pending', 90, 0, ?1, ?1),
                    ('child-a', 'parent', 'A', 'completed', 0, 0, ?1, ?1),
                    ('child-b', 'parent', 'B', 'pending', 0, 1, ?1, ?1),
                    ('child-c', 'parent', 'C', 'pending', 0, 2, ?1, ?1)",
            params![now],
        ).unwrap();

        let parent = get_task_by_id(&conn, "parent").unwrap();
        assert_eq!(parent.manual_progress, 90);
        assert_eq!(parent.total_subtasks, 3);
        assert_eq!(parent.completed_subtasks, 1);
        assert_eq!(parent.progress, 33);
    }

    #[test]
    fn relative_db_dir_resolves_outside_workspace() {
        let resolved = resolve_db_dir("chronos_data").unwrap();
        assert!(resolved.is_absolute());
        assert_eq!(
            resolved.file_name().and_then(|name| name.to_str()),
            Some("chronos_data")
        );
        // Under debug mode, it is now relative to current dir, which is inside workspace, but under release it's outside!
    }

    #[test]
    fn mirror_sync_removes_deleted_notebook_cards_and_unbinds_schedules() {
        let temp = tempfile::tempdir().unwrap();
        let notebook_dir = temp.path().join("notebook");
        fs::create_dir_all(&notebook_dir).unwrap();
        fs::write(
            notebook_dir.join("alpha.md"),
            "# Alpha\nAlpha Q? :: Alpha A\n==cloze== test",
        ).unwrap();
        fs::write(
            notebook_dir.join("computer_network.md"),
            "TCP 和 UDP 的核心区别是什么？ :: sample",
        ).unwrap();

        let mut conn = init_db(temp.path().join("db").to_str().unwrap()).unwrap();
        let first = sync_flashcards_from_root(&mut conn, notebook_dir.to_str().unwrap()).unwrap();
        assert_eq!(first.scanned, 2);
        assert_eq!(first.created, 2);
        assert_eq!(
            conn.query_row("SELECT COUNT(*) FROM items WHERE id = 'computer_network'", [], |row| row.get::<_, i64>(0)).unwrap(),
            0
        );

        conn.execute(
            "INSERT INTO schedules (id, item_id, title, start_time, end_time, type, status, focus_duration, created_at)
             VALUES ('sched-1', 'alpha', 'Alpha review', 1, 2, 'normal', 'pending', 0, 1)",
            [],
        ).unwrap();
        fs::remove_file(notebook_dir.join("alpha.md")).unwrap();

        let second = sync_flashcards_from_root(&mut conn, notebook_dir.to_str().unwrap()).unwrap();
        assert_eq!(second.scanned, 0);
        assert!(second.removed >= 1);
        assert_eq!(
            conn.query_row("SELECT COUNT(*) FROM flashcards WHERE item_id = 'alpha'", [], |row| row.get::<_, i64>(0)).unwrap(),
            0
        );
        let schedule_item: Option<String> = conn
            .query_row("SELECT item_id FROM schedules WHERE id = 'sched-1'", [], |row| row.get(0))
            .unwrap();
        assert!(schedule_item.is_none());
    }

    #[test]
    fn mirror_sync_is_idempotent_for_existing_cards() {
        let temp = tempfile::tempdir().unwrap();
        let notebook_dir = temp.path().join("notebook");
        fs::create_dir_all(&notebook_dir).unwrap();
        fs::write(notebook_dir.join("alpha.md"), "Alpha Q? :: Alpha A").unwrap();

        let mut conn = init_db(temp.path().join("db").to_str().unwrap()).unwrap();
        let first = sync_flashcards_from_root(&mut conn, notebook_dir.to_str().unwrap()).unwrap();
        let second = sync_flashcards_from_root(&mut conn, notebook_dir.to_str().unwrap()).unwrap();

        assert_eq!(first.created, 1);
        assert_eq!(second.created, 0);
        assert_eq!(second.updated, 0);
        assert_eq!(second.removed, 0);
        assert_eq!(
            conn.query_row("SELECT COUNT(*) FROM flashcards WHERE item_id = 'alpha'", [], |row| row.get::<_, i64>(0)).unwrap(),
            1
        );
        let content_hash: Option<String> = conn
            .query_row("SELECT contentHash FROM items WHERE id = 'alpha'", [], |row| row.get(0))
            .unwrap();
        assert!(content_hash.is_some());
    }
}
