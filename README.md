# ChronosLearn

ChronosLearn is a local-first time block planning and active recall learning app built with Tauri v2, React, TypeScript, Tailwind CSS, Zustand, SQLite WAL, and Rust-backed scheduling commands.

ChronosLearn 是一个本地优先的时间块规划与主动回忆学习应用，技术栈为 Tauri v2、React、TypeScript、Tailwind CSS、Zustand、SQLite WAL 和 Rust 后端调度命令。

## Current MVP Scope

- Scaffolded desktop app shell with React and Tauri v2.
- SQLite initialization with WAL mode and PRD-aligned `items`, `schedules`, and `flashcards` tables.
- Schedule commands for database init, today's schedule query, and schedule upsert.
- Markdown card parser for `::` Q&A cards and `==cloze==` cards.
- Rust background FSRS command placeholder that keeps scheduling work off the WebView thread.
- Calendar workspace, review session view, focus timer overlay, and ReactFlow concept whiteboard.

## 当前 MVP 范围

- 已初始化 React + Tauri v2 桌面应用骨架。
- SQLite 初始化启用 WAL，并创建符合 PRD 的 `items`、`schedules`、`flashcards` 表。
- 提供数据库初始化、今日日程查询、日程 upsert 命令。
- 提供 Markdown `::` 问答卡与 `==cloze==` 挖空卡解析器。
- 提供 Rust 后台 FSRS 命令占位实现，确保排程计算不阻塞 WebView 线程。
- 提供时间块工作台、复习会话、专注番茄钟浮层和 ReactFlow 概念白板。

## Development

```powershell
npm install
npm run dev
```

For the Tauri desktop shell:

```powershell
npm run tauri dev
```

## 开发

```powershell
npm install
npm run dev
```

运行 Tauri 桌面壳：

```powershell
npm run tauri dev
```

## Validation

```powershell
npm run build
cd src-tauri
cargo check
cargo test
```

## 验证

```powershell
npm run build
cd src-tauri
cargo check
cargo test
```

## Data Protection

ChronosLearn keeps the internal application data identity stable as `ChronosLearn`, even if the user-facing product name changes later. Release builds resolve the SQLite database under the operating system app data directory and store it as `chronos_data/metadata.db`.

On startup, the Rust backend initializes `schema_migrations` and `data_backups`, enables SQLite WAL mode, runs schema migrations, and checks database integrity. When an existing database needs a schema upgrade, ChronosLearn checkpoints WAL and creates a migration backup under `chronos_data/backups/` before applying schema changes. The app keeps the latest migration backups and avoids creating duplicate backups when the schema is already current.

The status bar database panel shows the current schema version, integrity status, database path, backup count, and any detected legacy data-directory candidates. It also supports manual exports under `chronos_data/exports/` and restoring the latest managed backup. Restore first creates a pre-restore safety backup, then reloads the app after replacing the managed database files.

## Settings

ChronosLearn includes a Settings workspace for language, theme, startup view, reminders, appearance density, data protection actions, integration status, and diagnostics. The first i18n layer supports Chinese and English across the app shell, navigation, settings workspace, and data protection panel. Theme settings support system, light, and dark modes with shared UI tokens for the app shell and settings surfaces.

## 数据保护

ChronosLearn 会保持内部应用数据身份为稳定的 `ChronosLearn`，即使后续用户可见产品名发生变化也不随意更改。正式版会在操作系统应用数据目录下保存 SQLite 数据库，路径形态为 `chronos_data/metadata.db`。

启动时，Rust 后端会初始化 `schema_migrations` 与 `data_backups`，启用 SQLite WAL 模式，执行 schema 迁移，并检查数据库完整性。当已有数据库需要升级 schema 时，ChronosLearn 会先 checkpoint WAL，并在 `chronos_data/backups/` 下创建迁移备份，再应用 schema 变化。schema 已是最新版本时，不会重复创建迁移备份。

底部状态栏的数据库面板会显示当前 schema 版本、完整性状态、数据库路径、备份数量和探测到的旧数据目录候选。面板也支持在 `chronos_data/exports/` 下创建手动导出，以及恢复最新的受管备份。恢复前会先创建恢复前安全备份，然后替换受管数据库文件并重新加载应用。

## 设置

ChronosLearn 提供设置工作区，用于管理语言、主题、启动默认视图、提醒、界面密度、数据保护操作、集成状态和诊断开关。第一层 i18n 已覆盖应用壳、导航、设置工作区和数据保护面板，支持中文与 English 切换。主题设置支持跟随系统、浅色和深色模式，并通过共享 UI token 覆盖应用壳与设置界面。

## Integration Notes

Drag2Note and Odin are not modified in this MVP pass. ChronosLearn currently uses a local `chronos_data/metadata.db` path by default and exposes the command/interface shape required for future shared SQLite integration.

## 集成说明

本轮 MVP 不修改 Drag2Note 和 Odin。ChronosLearn 当前默认使用本地 `chronos_data/metadata.db`，并已暴露后续共享 SQLite 集成所需的命令与接口形态。
