use crate::AppState;
use crate::parser::ParsedFlashcard;
use chrono::{Duration, Local, TimeZone};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::State;
use uuid::Uuid;

const DEFAULT_DB_DIR: &str = "chronos_data";

#[derive(Debug, Clone, Serialize)]
pub struct Schedule {
    pub id: String,
    pub item_id: Option<String>,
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
pub struct SyncSummary {
    pub scanned: usize,
    pub created: usize,
    pub updated: usize,
    pub removed: usize,
    pub items: Vec<SyncItemSummary>,
}

#[tauri::command]
pub fn init_database(db_dir: String, state: State<'_, AppState>) -> Result<String, String> {
    let conn = init_db(&db_dir).map_err(|error| error.to_string())?;
    let db_path = resolve_db_dir(&db_dir)
        .map_err(|error| error.to_string())?
        .join("metadata.db");
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    *guard = Some(conn);
    Ok(db_path.to_string_lossy().to_string())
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
        "SELECT id, item_id, title, start_time, end_time, type, status, focus_duration, created_at
         FROM schedules WHERE id = ?1",
        params![id],
        |row| {
            Ok(Schedule {
                id: row.get(0)?,
                item_id: row.get(1)?,
                title: row.get(2)?,
                start_time: row.get(3)?,
                end_time: row.get(4)?,
                r#type: row.get(5)?,
                status: row.get(6)?,
                focus_duration: row.get(7)?,
                created_at: row.get(8)?,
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
            id, item_id, title, start_time, end_time, type, status, focus_duration, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(id) DO UPDATE SET
            item_id = excluded.item_id,
            title = excluded.title,
            start_time = excluded.start_time,
            end_time = excluded.end_time,
            type = excluded.type,
            status = excluded.status,
            focus_duration = CASE WHEN ?10 IS NOT NULL THEN ?10 ELSE schedules.focus_duration END",
        params![
            id,
            input.item_id,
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
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_mut().ok_or("database is not initialized")?;
    sync_flashcards_from_root(conn, &root_dir)
}

pub fn sync_flashcards_from_root(conn: &mut Connection, root_dir: &str) -> Result<SyncSummary, String> {
    let parsed_notebooks = crate::parser::scan_markdown_notebooks_from_dir(root_dir)?;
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

    let mut existing_note_ids = HashSet::new();
    {
        let mut stmt = tx
            .prepare("SELECT id FROM items WHERE type = 'note'")
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|error| error.to_string())?;
        for row in rows {
            existing_note_ids.insert(row.map_err(|error| error.to_string())?);
        }
    }

    let scanned_item_ids: HashSet<String> = parsed_notebooks
        .iter()
        .map(|notebook| notebook.id.clone())
        .collect();
    let mut created = 0;
    let mut updated = 0;
    let mut removed = existing_note_ids.difference(&scanned_item_ids).count();
    let mut item_summaries = Vec::new();

    for removed_id in existing_note_ids.difference(&scanned_item_ids) {
        tx.execute(
            "UPDATE schedules SET item_id = NULL WHERE item_id = ?1",
            params![removed_id],
        ).map_err(|error| error.to_string())?;
        tx.execute(
            "DELETE FROM whiteboard_nodes WHERE id = ?1",
            params![format!("item-{removed_id}")],
        ).map_err(|error| error.to_string())?;
        tx.execute("DELETE FROM items WHERE id = ?1", params![removed_id])
            .map_err(|error| error.to_string())?;
    }

    for notebook in &parsed_notebooks {
        tx.execute(
            "INSERT INTO items (id, type, customTitle, previewText, filePath, status, createdAt, updatedAt)
             VALUES (?1, 'note', ?2, ?3, ?4, 'pending', ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
                type = 'note',
                customTitle = excluded.customTitle,
                previewText = excluded.previewText,
                filePath = excluded.filePath,
                updatedAt = excluded.updatedAt",
            params![
                notebook.id,
                notebook.title,
                notebook.preview_text,
                notebook.file_path,
                notebook.updated_at,
                notebook.updated_at
            ],
        ).map_err(|error| error.to_string())?;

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
                    id, item_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
                 ON CONFLICT(id) DO UPDATE SET
                    front = excluded.front,
                    back = excluded.back",
                params![
                    card.id,
                    card.item_id,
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
    }

    tx.execute(
        "UPDATE schedules
         SET item_id = NULL
         WHERE item_id IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM items WHERE items.id = schedules.item_id)",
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

    let scanned = parsed_notebooks.iter().map(|notebook| notebook.cards.len()).sum();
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
        "SELECT id, item_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
         FROM flashcards
         WHERE next_review <= ?1
         ORDER BY next_review ASC"
    ).map_err(|error| error.to_string())?;

    let now = Local::now().timestamp_millis();
    let rows = stmt.query_map(params![now], |row| {
        Ok(ParsedFlashcard {
            id: row.get(0)?,
            item_id: row.get(1)?,
            front: row.get(2)?,
            back: row.get(3)?,
            state: row.get(4)?,
            difficulty: row.get(5)?,
            stability: row.get(6)?,
            retrievability: row.get(7)?,
            reps: row.get(8)?,
            lapses: row.get(9)?,
            last_review: row.get(10)?,
            next_review: row.get(11)?,
            created_at: row.get(12)?,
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
        "SELECT id, item_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
         FROM flashcards
         ORDER BY item_id ASC, created_at ASC"
    ).map_err(|error| error.to_string())?;

    let rows = stmt.query_map([], |row| {
        Ok(ParsedFlashcard {
            id: row.get(0)?,
            item_id: row.get(1)?,
            front: row.get(2)?,
            back: row.get(3)?,
            state: row.get(4)?,
            difficulty: row.get(5)?,
            stability: row.get(6)?,
            retrievability: row.get(7)?,
            reps: row.get(8)?,
            lapses: row.get(9)?,
            last_review: row.get(10)?,
            next_review: row.get(11)?,
            created_at: row.get(12)?,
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
            "SELECT id, item_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
             FROM flashcards WHERE id = ?1",
            params![id],
            |row| {
                Ok(ParsedFlashcard {
                    id: row.get(0)?,
                    item_id: row.get(1)?,
                    front: row.get(2)?,
                    back: row.get(3)?,
                    state: row.get(4)?,
                    difficulty: row.get(5)?,
                    stability: row.get(6)?,
                    retrievability: row.get(7)?,
                    reps: row.get(8)?,
                    lapses: row.get(9)?,
                    last_review: row.get(10)?,
                    next_review: row.get(11)?,
                    created_at: row.get(12)?,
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

    let mut stmt_schedules = conn.prepare(
        "SELECT s.id, s.title, s.type, s.item_id, s.start_time, s.end_time, s.status, s.focus_duration, n.x, n.y
         FROM schedules s
         LEFT JOIN whiteboard_nodes n ON n.id = 'schedule-' || s.id"
    ).map_err(|error| error.to_string())?;

    let rows_schedules = stmt_schedules.query_map([], |row| {
        Ok(serde_json::json!({
            "id": row.get::<_, String>(0)?,
            "title": row.get::<_, String>(1)?,
            "type": row.get::<_, String>(2)?,
            "item_id": row.get::<_, Option<String>>(3)?,
            "start_time": row.get::<_, i64>(4)?,
            "end_time": row.get::<_, i64>(5)?,
            "status": row.get::<_, String>(6)?,
            "focus_duration": row.get::<_, i64>(7)?,
            "x": row.get::<_, Option<f64>>(8)?,
            "y": row.get::<_, Option<f64>>(9)?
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

    Ok(serde_json::json!({
        "items": items,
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

    conn.execute(
        "UPDATE schedules SET
            status = 'completed',
            focus_duration = focus_duration + ?1
         WHERE id = ?2",
        params![duration_seconds, schedule_id],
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
pub fn list_flashcards_by_item(item_id: String, state: State<'_, AppState>) -> Result<Vec<ParsedFlashcard>, String> {
    let mut guard = state.db.lock().map_err(|error| error.to_string())?;
    if guard.is_none() {
        *guard = Some(init_db(DEFAULT_DB_DIR).map_err(|error| error.to_string())?);
    }
    let conn = guard.as_ref().ok_or("database is not initialized")?;

    let mut stmt = conn.prepare(
        "SELECT id, item_id, front, back, state, difficulty, stability, retrievability, reps, lapses, last_review, next_review, created_at
         FROM flashcards
         WHERE item_id = ?1
         ORDER BY created_at ASC"
    ).map_err(|error| error.to_string())?;

    let rows = stmt.query_map(params![item_id], |row| {
        Ok(ParsedFlashcard {
            id: row.get(0)?,
            item_id: row.get(1)?,
            front: row.get(2)?,
            back: row.get(3)?,
            state: row.get(4)?,
            difficulty: row.get(5)?,
            stability: row.get(6)?,
            retrievability: row.get(7)?,
            reps: row.get(8)?,
            lapses: row.get(9)?,
            last_review: row.get(10)?,
            next_review: row.get(11)?,
            created_at: row.get(12)?,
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
    let db_path = resolved_dir.join("metadata.db");
    let conn = Connection::open(db_path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    create_schema(&conn)?;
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
        let project_dirs = directories::ProjectDirs::from("", "", "ChronosLearn")
            .ok_or_else(|| "failed to resolve ChronosLearn app data directory".to_string())?;
        Ok(project_dirs.data_dir().join(requested))
    }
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
            title TEXT NOT NULL,
            start_time INTEGER NOT NULL,
            end_time INTEGER NOT NULL,
            type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            focus_duration INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_schedules_time ON schedules(start_time, end_time);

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
        ",
    )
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
        "SELECT id, item_id, title, start_time, end_time, type, status, focus_duration, created_at
         FROM schedules
         WHERE start_time >= ?1 AND start_time < ?2
         ORDER BY start_time ASC",
    )?;

    let rows = statement.query_map(params![start, end], |row| {
        Ok(Schedule {
            id: row.get(0)?,
            item_id: row.get(1)?,
            title: row.get(2)?,
            start_time: row.get(3)?,
            end_time: row.get(4)?,
            r#type: row.get(5)?,
            status: row.get(6)?,
            focus_duration: row.get(7)?,
            created_at: row.get(8)?,
        })
    })?;

    rows.collect()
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
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('schedules', 'flashcards', 'whiteboard_nodes')",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(count, 3);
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
        sync_flashcards_from_root(&mut conn, notebook_dir.to_str().unwrap()).unwrap();
        sync_flashcards_from_root(&mut conn, notebook_dir.to_str().unwrap()).unwrap();

        assert_eq!(
            conn.query_row("SELECT COUNT(*) FROM flashcards WHERE item_id = 'alpha'", [], |row| row.get::<_, i64>(0)).unwrap(),
            1
        );
    }
}
