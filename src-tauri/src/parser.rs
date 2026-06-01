use regex::Regex;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

const EXCLUDED_SAMPLE_NOTEBOOK_FILES: &[&str] = &["computer_network.md"];

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct ParsedFlashcard {
    pub id: String,
    pub item_id: String,
    pub front: String,
    pub back: String,
    pub state: i32,
    pub difficulty: f64,
    pub stability: f64,
    pub retrievability: f64,
    pub reps: i32,
    pub lapses: i32,
    pub last_review: Option<i64>,
    pub next_review: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct ParsedNotebook {
    pub id: String,
    pub title: String,
    pub file_path: String,
    pub preview_text: String,
    pub updated_at: i64,
    pub cards: Vec<ParsedFlashcard>,
}

#[tauri::command]
pub fn scan_markdown_cards(root_dir: String) -> Result<Vec<ParsedFlashcard>, String> {
    scan_markdown_cards_from_dir(&root_dir)
}

pub fn scan_markdown_cards_from_dir(root_dir: &str) -> Result<Vec<ParsedFlashcard>, String> {
    Ok(scan_markdown_notebooks_from_dir(root_dir)?
        .into_iter()
        .flat_map(|notebook| notebook.cards)
        .collect())
}

pub fn scan_markdown_notebooks_from_dir(root_dir: &str) -> Result<Vec<ParsedNotebook>, String> {
    let scan_root = resolve_scan_root(root_dir)?;
    let mut files = Vec::new();
    collect_markdown_files(&scan_root, &mut files).map_err(|error| error.to_string())?;

    let mut notebooks = Vec::new();
    for file in files {
        let content = fs::read_to_string(&file).map_err(|error| error.to_string())?;
        let item_id = file
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("markdown")
            .to_string();
        let metadata = fs::metadata(&file).map_err(|error| error.to_string())?;
        let updated_at = metadata
            .modified()
            .ok()
            .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|duration| duration.as_millis() as i64)
            .unwrap_or_else(|| chrono::Local::now().timestamp_millis());
        notebooks.push(ParsedNotebook {
            id: item_id.clone(),
            title: item_id.clone(),
            file_path: file.to_string_lossy().to_string(),
            preview_text: extract_preview_text(&content),
            updated_at,
            cards: parse_markdown_cards_from_str(&item_id, &content),
        });
    }
    Ok(notebooks)
}

fn resolve_scan_root(root_dir: &str) -> Result<PathBuf, String> {
    let requested = Path::new(root_dir);
    if requested.exists() {
        return Ok(requested.to_path_buf());
    }

    if requested.is_relative() {
        let current_dir = std::env::current_dir().map_err(|error| error.to_string())?;
        if let Some(parent) = current_dir.parent() {
            let project_relative = parent.join(requested);
            if project_relative.exists() {
                return Ok(project_relative);
            }
        }
    }

    Err(format!(
        "markdown scan root does not exist: {}",
        requested.display()
    ))
}

pub fn parse_markdown_cards_from_str(item_id: &str, content: &str) -> Vec<ParsedFlashcard> {
    let mut cards = Vec::new();
    let cloze_regex = Regex::new(r"==([^=\n]+)==").unwrap();
    let now = chrono::Local::now().timestamp_millis();

    for line in content.lines() {
        if let Some((front, back)) = line.split_once("::") {
            let front = front.trim();
            let back = back.trim();
            if !front.is_empty() && !back.is_empty() {
                cards.push(new_card(item_id, cards.len(), front, back, now));
            }
        }

        let plain = cloze_regex.replace_all(line, "$1").to_string();
        for capture in cloze_regex.captures_iter(line) {
            let answer = capture.get(1).map(|value| value.as_str()).unwrap_or("");
            if answer.trim().is_empty() {
                continue;
            }
            let front = plain.replacen(answer, "[...]", 1);
            cards.push(new_card(
                item_id,
                cards.len(),
                front.trim(),
                answer.trim(),
                now,
            ));
        }
    }

    cards
}

fn collect_markdown_files(path: &Path, files: &mut Vec<PathBuf>) -> std::io::Result<()> {
    for entry in fs::read_dir(path)? {
        let entry = entry?;
        let entry_path = entry.path();
        if entry_path.is_dir() {
            collect_markdown_files(&entry_path, files)?;
        } else if entry_path.extension().and_then(|value| value.to_str()) == Some("md")
            && !is_excluded_sample_notebook_file(&entry_path)
        {
            files.push(entry_path);
        }
    }
    Ok(())
}

fn is_excluded_sample_notebook_file(path: &Path) -> bool {
    path.file_name()
        .and_then(|value| value.to_str())
        .map(|file_name| EXCLUDED_SAMPLE_NOTEBOOK_FILES.contains(&file_name))
        .unwrap_or(false)
}

fn extract_preview_text(content: &str) -> String {
    content
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty() && !line.starts_with('#'))
        .unwrap_or("")
        .replace("::", " ")
        .replace("==", "")
        .chars()
        .take(160)
        .collect()
}

fn new_card(
    item_id: &str,
    index: usize,
    front: &str,
    back: &str,
    timestamp: i64,
) -> ParsedFlashcard {
    ParsedFlashcard {
        id: format!("{item_id}#{index}"),
        item_id: item_id.to_string(),
        front: front.to_string(),
        back: back.to_string(),
        state: 0,
        difficulty: 0.0,
        stability: 0.0,
        retrievability: 0.0,
        reps: 0,
        lapses: 0,
        last_review: None,
        next_review: timestamp,
        created_at: timestamp,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_qa_card() {
        let cards = parse_markdown_cards_from_str("item", "TCP? :: Reliable transport");
        assert_eq!(cards.len(), 1);
        assert_eq!(cards[0].front, "TCP?");
        assert_eq!(cards[0].back, "Reliable transport");
    }

    #[test]
    fn parses_multiple_cloze_cards() {
        let cards = parse_markdown_cards_from_str(
            "item",
            "==三次握手== establishes TCP and ==四次挥手== closes TCP.",
        );
        assert_eq!(cards.len(), 2);
        assert_eq!(
            cards[0].front,
            "[...] establishes TCP and 四次挥手 closes TCP."
        );
        assert_eq!(cards[0].back, "三次握手");
        assert_eq!(cards[1].back, "四次挥手");
    }

    #[test]
    fn ignores_plain_markdown() {
        let cards = parse_markdown_cards_from_str("item", "# Heading\nNo cards here.");
        assert!(cards.is_empty());
    }

    #[test]
    fn errors_when_scan_root_is_missing() {
        let result = scan_markdown_cards_from_dir("definitely-missing-notebook-dir");
        assert!(result.is_err());
    }

    #[test]
    fn scans_project_notebook_from_tauri_working_dir() {
        let notebooks = scan_markdown_notebooks_from_dir("notebook").unwrap();
        let cards: Vec<_> = notebooks
            .iter()
            .flat_map(|notebook| notebook.cards.iter())
            .collect();
        let python_cards = cards
            .iter()
            .filter(|card| card.item_id == "Python_Day1_函数_类_异常_类型标注")
            .count();
        assert!(python_cards >= 90);
        assert!(cards.iter().all(|card| card.item_id != "computer_network"));
        assert!(notebooks.iter().all(|notebook| !notebook.file_path.is_empty()));
    }
}
