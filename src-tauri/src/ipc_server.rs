const PIPE_NAME: &str = r"\\.\pipe\chronos-agent-v1";

#[cfg(windows)]
pub fn spawn_named_pipe_server(app_handle: tauri::AppHandle) {
    tauri::async_runtime::spawn(async move {
        if let Err(error) = run_server(app_handle).await {
            eprintln!("chronos named pipe server stopped: {error}");
        }
    });
}

#[cfg(not(windows))]
pub fn spawn_named_pipe_server(_app_handle: tauri::AppHandle) {}

#[cfg(windows)]
async fn run_server(app: tauri::AppHandle) -> std::io::Result<()> {
    use serde_json::json;
    use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
    use tokio::net::windows::named_pipe::ServerOptions;
    use tauri::{Manager, Emitter};

    loop {
        let server = ServerOptions::new().create(PIPE_NAME)?;
        server.connect().await?;
        
        let app_clone = app.clone();
        tauri::async_runtime::spawn(async move {
            let mut reader = BufReader::new(server);
            loop {
                let mut line = String::new();
                let read = match reader.read_line(&mut line).await {
                    Ok(read) => read,
                    Err(_) => break,
                };
                if read == 0 {
                    break;
                }

                let response = match serde_json::from_str::<serde_json::Value>(&line) {
                    Ok(request) => {
                        let id = request
                            .get("id")
                            .cloned()
                            .unwrap_or(serde_json::Value::Null);
                        let method = request
                            .get("method")
                            .and_then(|value| value.as_str())
                            .unwrap_or("");
                        match method {
                            "search_today_schedules" => {
                                let data_dir = active_db_dir(&app_clone);
                                let schedules = if let Ok(conn) = crate::database::init_db(&data_dir) {
                                    let (start, end) = crate::database::today_range();
                                    crate::database::query_schedules(&conn, start, end).unwrap_or_default()
                                } else {
                                    Vec::new()
                                };
                                
                                json!({
                                    "jsonrpc": "2.0",
                                    "id": id,
                                    "result": {
                                        "schedules": schedules.into_iter().map(|s| {
                                            let start_time = format_local_time(s.start_time);
                                            let end_time = format_local_time(s.end_time);
                                            let time_str = format!("{start_time} - {end_time}");
                                            json!({
                                                "id": s.id,
                                                "title": s.title,
                                                "time": time_str,
                                                "status": s.status
                                            })
                                        }).collect::<Vec<_>>()
                                    }
                                })
                            },
                            "trigger_focus_timer" => {
                                let schedule_id = request
                                    .get("params")
                                    .and_then(|p| p.get("schedule_id"))
                                    .and_then(|id| id.as_str())
                                    .unwrap_or("");
                                    
                                if let Some(window) = app_clone.get_webview_window("main") {
                                    let _ = window.show();
                                    let _ = window.unminimize();
                                    let _ = window.set_focus();
                                    let _ = window.set_always_on_top(true);
                                    let _ = window.emit("trigger-focus", schedule_id);
                                }
                                
                                json!({
                                    "jsonrpc": "2.0",
                                    "id": id,
                                    "result": { "accepted": true }
                                })
                            },
                            "agent_inject_knowledge" => {
                                let cards = request.get("params")
                                    .and_then(|p| p.get("cards"))
                                    .and_then(|c| c.as_array())
                                    .cloned()
                                    .unwrap_or_default();

                                let data_dir = active_db_dir(&app_clone);
                                let count = if let Ok(mut conn) = crate::database::init_db(&data_dir) {
                                    crate::database::inject_custom_flashcards(&mut conn, &cards).unwrap_or(0)
                                } else {
                                    0
                                };

                                if let Some(window) = app_clone.get_webview_window("main") {
                                    let _ = window.emit("chronos_sync_db_event", ());
                                }

                                json!({
                                    "jsonrpc": "2.0",
                                    "id": id,
                                    "result": { "injected": count }
                                })
                            },
                            "chronos_sync_db_event" => json!({
                                "jsonrpc": "2.0",
                                "id": id,
                                "result": { "synced": true }
                            }),
                            _ => json!({
                                "jsonrpc": "2.0",
                                "id": id,
                                "error": { "code": -32601, "message": "method not found" }
                            }),
                        }
                    }
                    Err(error) => json!({
                        "jsonrpc": "2.0",
                        "id": null,
                        "error": { "code": -32700, "message": error.to_string() }
                    }),
                };

                let payload = format!("{response}\n");
                if reader
                    .get_mut()
                    .write_all(payload.as_bytes())
                    .await
                    .is_err()
                {
                    break;
                }
            }
        });
    }
}

#[cfg(windows)]
fn format_local_time(timestamp_millis: i64) -> String {
    use chrono::TimeZone;

    chrono::Local
        .timestamp_millis_opt(timestamp_millis)
        .single()
        .map(|time| time.format("%H:%M").to_string())
        .unwrap_or_else(|| "invalid time".to_string())
}

#[cfg(windows)]
fn active_db_dir(app: &tauri::AppHandle) -> String {
    use tauri::Manager;

    app.state::<crate::AppState>()
        .db_dir
        .lock()
        .map(|dir| dir.clone())
        .unwrap_or_else(|_| "chronos_data".to_string())
}

#[cfg(all(test, windows))]
mod tests {
    use super::format_local_time;

    #[test]
    fn formats_invalid_named_pipe_schedule_times_without_panicking() {
        assert_eq!(format_local_time(i64::MAX), "invalid time");
        assert_eq!(format_local_time(0).len(), 5);
    }
}
