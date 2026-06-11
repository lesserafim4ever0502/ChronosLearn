use regex::Regex;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

const EXCLUDED_SAMPLE_NOTEBOOK_FILES: &[&str] = &["computer_network.md"];

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct ParsedFlashcard {
    pub id: String,
    pub item_id: String,
    pub outline_id: Option<String>,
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
    pub content_hash: String,
    pub updated_at: i64,
    pub outline: Vec<ParsedOutlineNode>,
    pub cards: Vec<ParsedFlashcard>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct MarkdownNotebookFile {
    pub id: String,
    pub path: PathBuf,
    pub file_path: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct ParsedOutlineNode {
    pub id: String,
    pub item_id: String,
    pub parent_id: Option<String>,
    pub level: i32,
    pub title: String,
    pub preview_text: String,
    pub sort_order: i32,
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
    let files = collect_markdown_notebook_files(root_dir)?;
    files
        .iter()
        .map(parse_markdown_notebook_file)
        .collect()
}

pub fn collect_markdown_notebook_files(root_dir: &str) -> Result<Vec<MarkdownNotebookFile>, String> {
    let scan_root = resolve_scan_root(root_dir)?;
    let mut files = Vec::new();
    collect_markdown_files(&scan_root, &mut files).map_err(|error| error.to_string())?;

    files
        .into_iter()
        .map(|file| {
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
            Ok(MarkdownNotebookFile {
                id: item_id,
                file_path: file.to_string_lossy().to_string(),
                path: file,
                updated_at,
            })
        })
        .collect()
}

pub fn parse_markdown_notebook_file(file: &MarkdownNotebookFile) -> Result<ParsedNotebook, String> {
    let content = fs::read_to_string(&file.path).map_err(|error| error.to_string())?;
    Ok(ParsedNotebook {
        id: file.id.clone(),
        title: file.id.clone(),
        file_path: file.file_path.clone(),
        preview_text: extract_preview_text(&content),
        content_hash: content_hash(&content),
        updated_at: file.updated_at,
        outline: parse_markdown_outline_from_str(&file.id, &content),
        cards: parse_markdown_cards_from_str(&file.id, &content),
    })
}

fn resolve_scan_root(root_dir: &str) -> Result<PathBuf, String> {
    let requested = Path::new(root_dir);
    if requested.exists() {
        return Ok(requested.to_path_buf());
    }

    if requested.is_relative() {
        let mut candidates = Vec::new();
        let current_dir = std::env::current_dir().map_err(|error| error.to_string())?;
        candidates.push(current_dir.join(requested));
        if let Some(parent) = current_dir.parent() {
            candidates.push(parent.join(requested));
        }

        let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        candidates.push(manifest_dir.join(requested));
        if let Some(project_root) = manifest_dir.parent() {
            candidates.push(project_root.join(requested));
        }

        for candidate in &candidates {
            if candidate.exists() {
                return Ok(candidate.to_path_buf());
            }
        }

        return Err(format!(
            "markdown scan root does not exist: {}; tried: {}",
            requested.display(),
            candidates
                .iter()
                .map(|path| path.display().to_string())
                .collect::<Vec<_>>()
                .join(", ")
        ));
    }

    Err(format!(
        "markdown scan root does not exist: {}",
        requested.display()
    ))
}

pub fn parse_markdown_cards_from_str(item_id: &str, content: &str) -> Vec<ParsedFlashcard> {
    let mut cards = Vec::new();
    let cloze_regex = Regex::new(r"==([^=\n]+)==").unwrap();
    let heading_regex = Regex::new(r"^(#{1,6})\s+(.+)$").unwrap();
    let now = chrono::Local::now().timestamp_millis();
    let mut current_outline_id: Option<String> = None;
    let mut outline_index = 0;

    for line in content.lines() {
        if let Some(capture) = heading_regex.captures(line.trim()) {
            let title = capture.get(2).map(|value| value.as_str()).unwrap_or("").trim();
            if !title.is_empty() {
                current_outline_id = Some(outline_id(item_id, outline_index));
                outline_index += 1;
            }
            continue;
        }

        if let Some((front, back)) = line.split_once("::") {
            let front = front.trim();
            let back = back.trim();
            if !front.is_empty() && !back.is_empty() {
                cards.push(new_card(item_id, current_outline_id.clone(), cards.len(), front, back, now));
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
                current_outline_id.clone(),
                cards.len(),
                front.trim(),
                answer.trim(),
                now,
            ));
        }
    }

    cards
}

pub fn parse_markdown_outline_from_str(item_id: &str, content: &str) -> Vec<ParsedOutlineNode> {
    let heading_regex = Regex::new(r"^(#{1,6})\s+(.+)$").unwrap();
    let lines: Vec<&str> = content.lines().collect();
    let mut nodes = Vec::new();
    let mut stack: Vec<(i32, String)> = Vec::new();

    for (line_index, line) in lines.iter().enumerate() {
        let trimmed = line.trim();
        let Some(capture) = heading_regex.captures(trimmed) else {
            continue;
        };
        let level = capture.get(1).map(|value| value.as_str().len()).unwrap_or(1) as i32;
        let title = capture.get(2).map(|value| value.as_str()).unwrap_or("").trim();
        if title.is_empty() {
            continue;
        }

        while stack.last().map(|(stack_level, _)| *stack_level >= level).unwrap_or(false) {
            stack.pop();
        }
        let parent_id = stack.last().map(|(_, id)| id.clone());
        let id = outline_id(item_id, nodes.len());
        let preview_text = extract_outline_preview(&lines, line_index + 1);
        nodes.push(ParsedOutlineNode {
            id: id.clone(),
            item_id: item_id.to_string(),
            parent_id,
            level,
            title: title.to_string(),
            preview_text,
            sort_order: nodes.len() as i32,
        });
        stack.push((level, id));
    }

    nodes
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

fn content_hash(content: &str) -> String {
    let mut hash = 0xcbf29ce484222325_u64;
    for byte in content.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{hash:016x}")
}

fn extract_outline_preview(lines: &[&str], start_index: usize) -> String {
    let mut preview = Vec::new();
    for line in lines.iter().skip(start_index) {
        let trimmed = line.trim();
        if trimmed.starts_with('#') {
            break;
        }
        if trimmed.is_empty() {
            continue;
        }
        preview.push(trimmed.replace("::", " ").replace("==", ""));
        if preview.join(" ").chars().count() >= 120 {
            break;
        }
    }
    preview.join(" ").chars().take(160).collect()
}

fn outline_id(item_id: &str, index: usize) -> String {
    format!("{item_id}::outline::{index}")
}

fn new_card(
    item_id: &str,
    outline_id: Option<String>,
    index: usize,
    front: &str,
    back: &str,
    timestamp: i64,
) -> ParsedFlashcard {
    ParsedFlashcard {
        id: format!("{item_id}#{index}"),
        item_id: item_id.to_string(),
        outline_id,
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
    fn parses_outline_and_assigns_cards_to_nearest_heading() {
        let content = "# 函数基础\nPython 中定义函数使用哪个关键字? :: def\n## 参数\n`*args` 是什么? :: 可变位置参数";
        let outline = parse_markdown_outline_from_str("python", content);
        let cards = parse_markdown_cards_from_str("python", content);

        assert_eq!(outline.len(), 2);
        assert_eq!(outline[0].title, "函数基础");
        assert_eq!(outline[1].parent_id, Some(outline[0].id.clone()));
        assert_eq!(cards.len(), 2);
        assert_eq!(cards[0].outline_id, Some(outline[0].id.clone()));
        assert_eq!(cards[1].outline_id, Some(outline[1].id.clone()));
    }

    #[test]
    fn errors_when_scan_root_is_missing() {
        let result = scan_markdown_cards_from_dir("definitely-missing-notebook-dir");
        assert!(result.is_err());
    }

    #[test]
    fn resolves_project_notebook_from_tauri_manifest_dir() {
        let root = resolve_scan_root("notebook").unwrap();
        assert!(root.ends_with("notebook"));
        assert!(root.exists());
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
        assert!(notebooks.iter().all(|notebook| !notebook.content_hash.is_empty()));
    }
}
