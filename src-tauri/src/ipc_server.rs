const PIPE_NAME: &str = r"\\.\pipe\chronos-agent-v1";

#[cfg(windows)]
pub fn spawn_named_pipe_server() {
    tauri::async_runtime::spawn(async {
        if let Err(error) = run_server().await {
            eprintln!("chronos named pipe server stopped: {error}");
        }
    });
}

#[cfg(not(windows))]
pub fn spawn_named_pipe_server() {}

#[cfg(windows)]
async fn run_server() -> std::io::Result<()> {
    use serde_json::json;
    use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
    use tokio::net::windows::named_pipe::ServerOptions;

    loop {
        let server = ServerOptions::new().create(PIPE_NAME)?;
        server.connect().await?;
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
                            "search_today_schedules" => json!({
                                "jsonrpc": "2.0",
                                "id": id,
                                "result": { "schedules": [] }
                            }),
                            "trigger_focus_timer" => json!({
                                "jsonrpc": "2.0",
                                "id": id,
                                "result": { "accepted": true }
                            }),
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
