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

    use chrono::TimeZone;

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
                                let schedules = if let Ok(conn) = crate::database::init_db("chronos_data") {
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
                                            let start_time = chrono::Local.timestamp_millis_opt(s.start_time).unwrap();
                                            let end_time = chrono::Local.timestamp_millis_opt(s.end_time).unwrap();
                                            let time_str = format!("{} - {}", start_time.format("%H:%M"), end_time.format("%H:%M"));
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
