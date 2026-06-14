# ChronosLearn

ChronosLearn is a local-first time block planning and active recall learning app built with Tauri v2, React, TypeScript, Tailwind CSS, Zustand, SQLite WAL, and Rust-backed scheduling commands.

ChronosLearn 是一个本地优先的时间块规划与主动回忆学习应用，技术栈为 Tauri v2、React、TypeScript、Tailwind CSS、Zustand、SQLite WAL 和 Rust 后端调度命令。

## Current MVP Scope

- Scaffolded desktop app shell with React and Tauri v2.
- SQLite initialization with WAL mode and PRD-aligned `items`, `schedules`, and `flashcards` tables.
- Schedule commands for database init, today's schedule query, and schedule upsert.
- Markdown card parser for `::` Q&A cards and `==cloze==` cards.
- Incremental notebook mirror sync using file metadata and content hashes.
- Lazy review data loading so the app shell starts with due-card data before full card history.
- Rust background FSRS command placeholder that keeps scheduling work off the WebView thread.
- Calendar workspace, review session view, focus timer overlay, and ReactFlow concept whiteboard.

## 当前 MVP 范围

- 已初始化 React + Tauri v2 桌面应用骨架。
- SQLite 初始化启用 WAL，并创建符合 PRD 的 `items`、`schedules`、`flashcards` 表。
- 提供数据库初始化、今日日程查询、日程 upsert 命令。
- 提供 Markdown `::` 问答卡与 `==cloze==` 挖空卡解析器。
- 提供基于文件元信息与内容哈希的 notebook 增量镜像同步。
- 复习数据采用延迟加载，应用外壳启动时优先加载到期卡片，再在复习页加载全量历史。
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

ChronosLearn keeps the internal application data identity stable as `ChronosLearn`, even if the user-facing product name changes later. The installer location only stores the application executable; ChronosLearn data is stored separately in the managed data directory. By default, release builds resolve the SQLite database under the operating system app data directory and store it as `chronos_data/metadata.db`.

Users can change the managed data directory in Settings. Absolute paths such as `E:\ChronosLearnData` are used directly; relative paths such as `chronos_data` are resolved under the platform app data directory in release builds. The SQLite database, WAL sidecars, managed backups, manual exports, and `notebook/` import folder all follow the active data directory. Existing databases are not moved automatically when changing the setting, so users should export or copy data manually when relocating a populated directory.

Knowledge cards are imported from the active data directory's `notebook/` folder. Put Markdown files with `::` Q&A cards or `==cloze==` cards into that folder, then use the Review workspace sync action. Settings shows the exact import folder path and can open it in Explorer.

On startup, the Rust backend initializes `schema_migrations` and `data_backups`, enables SQLite WAL mode, runs schema migrations, and checks database integrity. When an existing database needs a schema upgrade, ChronosLearn checkpoints WAL and creates a migration backup under `chronos_data/backups/` before applying schema changes. The app keeps the latest migration backups and avoids creating duplicate backups when the schema is already current.

The status bar database panel shows the current schema version, integrity status, database path, backup count, and any detected legacy data-directory candidates. It also supports manual exports under `chronos_data/exports/` and restoring the latest managed backup. Restore first creates a pre-restore safety backup, then reloads the app after replacing the managed database files.

## Settings

ChronosLearn includes a Settings workspace for language, theme, startup view, reminders, appearance density, data protection actions, integration status, and diagnostics. The first i18n layer supports Chinese and English across the app shell, navigation, settings workspace, and data protection panel. Theme settings support system, light, and dark modes with shared UI tokens for the app shell and settings surfaces.

## Planning System

ChronosLearn separates long-lived tasks, notebook knowledge, schedule rules, calendar instances, and work sessions. The backend now includes tables for recurring schedule rules, schedule instances, and work sessions, while existing schedule lookups use time-range overlap so cross-day blocks are not missed. Enabled daily and weekly rules can be materialized idempotently into visible calendar schedules for the requested date range.

The calendar workspace includes a month planning view with daily schedule load, review pressure, and completed focus minutes. Daily recommendations are rule-based in this phase: overdue and due FSRS cards come first, followed by unscheduled executable tasks or subtasks. Recommendations can be scheduled once for today or promoted into enabled daily rules. Parent tasks stay visible as progress containers while scheduled subtasks are hidden from the draggable task pool; a parent task becomes completed only after all direct subtasks are completed.

## Performance and Developer Structure

The app shell initializes SQLite and due flashcards first, then loads full review history inside the review workspace. Calendar overlap layout and whiteboard graph construction are extracted into pure utility modules so complex rendering calculations can be tested and tuned outside large React components. Browser-preview mock persistence is isolated in `src/utils/mockBridge.ts`, keeping the Tauri command wrapper focused on typed API boundaries.

Notebook sync stores a `contentHash` for note items. Unchanged files are skipped by comparing file path, modified time, and stored hash metadata; files with changed timestamps but identical content only refresh note metadata without rewriting every card.

## 数据保护

ChronosLearn 会保持内部应用数据身份为稳定的 `ChronosLearn`，即使后续用户可见产品名发生变化也不随意更改。安装目录只保存应用可执行文件；ChronosLearn 数据会单独保存在受管数据目录中。默认情况下，正式版会在操作系统应用数据目录下保存 SQLite 数据库，路径形态为 `chronos_data/metadata.db`。

用户可以在设置中修改受管数据目录。`E:\ChronosLearnData` 这类绝对路径会直接使用；`chronos_data` 这类相对路径在正式版中会解析到平台应用数据目录下。SQLite 数据库、WAL 辅助文件、受管备份、手动导出和 `notebook/` 导入文件夹都会跟随当前数据目录。切换目录时不会自动搬迁旧数据库；如果要迁移已有数据，需要先导出或手动复制旧目录内容。

知识卡片从当前数据目录下的 `notebook/` 文件夹导入。把包含 `::` 问答卡或 `==cloze==` 挖空卡的 Markdown 文件放进该文件夹，再在复习工作区执行同步即可。设置页会显示准确的导入目录路径，并支持直接在资源管理器中打开。

启动时，Rust 后端会初始化 `schema_migrations` 与 `data_backups`，启用 SQLite WAL 模式，执行 schema 迁移，并检查数据库完整性。当已有数据库需要升级 schema 时，ChronosLearn 会先 checkpoint WAL，并在 `chronos_data/backups/` 下创建迁移备份，再应用 schema 变化。schema 已是最新版本时，不会重复创建迁移备份。

底部状态栏的数据库面板会显示当前 schema 版本、完整性状态、数据库路径、备份数量和探测到的旧数据目录候选。面板也支持在 `chronos_data/exports/` 下创建手动导出，以及恢复最新的受管备份。恢复前会先创建恢复前安全备份，然后替换受管数据库文件并重新加载应用。

## 设置

ChronosLearn 提供设置工作区，用于管理语言、主题、启动默认视图、提醒、界面密度、数据保护操作、集成状态和诊断开关。第一层 i18n 已覆盖应用壳、导航、设置工作区和数据保护面板，支持中文与 English 切换。主题设置支持跟随系统、浅色和深色模式，并通过共享 UI token 覆盖应用壳与设置界面。

## 规划系统

ChronosLearn 将长期任务、笔记知识、日程规则、日历实例和执行记录分层管理。后端已新增重复日程规则、日程实例和执行记录表；现有日程查询改为时间段重叠查询，因此跨天时间块不会因为开始时间落在前一天而漏查。启用的每日和每周规则可以按请求日期范围幂等展开成可见日程。

日历工作区新增月规划视图，按天展示日程负载、复习压力和已完成专注分钟数。当前阶段的每日推荐采用确定性规则：逾期和今日到期的 FSRS 卡片优先，其次推荐未安排的可执行任务或子任务。推荐项可以一次性安排到今天，也可以提升为启用的每日规则。父任务会作为进度容器继续显示，已排进日程的子任务会从可拖任务池隐藏；只有所有直接子任务完成后，父任务才会自动完成。

## 性能与开发结构

应用外壳会先初始化 SQLite 和到期卡片，再由复习工作区加载全量复习历史。日历重叠布局和白板图谱构建已提取为纯工具模块，复杂渲染计算可以脱离大型 React 组件测试与调优。浏览器预览用的 mock 持久化被隔离到 `src/utils/mockBridge.ts`，让 Tauri 命令封装专注于类型化 API 边界。

Notebook 同步会为笔记 item 存储 `contentHash`。未变化文件会通过文件路径、修改时间和已存哈希元信息跳过；时间戳变化但内容相同的文件只刷新笔记元数据，不再重写所有卡片。

## Integration Notes

Drag2Note and Odin are not modified in this MVP pass. ChronosLearn currently uses a local `chronos_data/metadata.db` path by default and exposes the command/interface shape required for future shared SQLite integration.

## 集成说明

本轮 MVP 不修改 Drag2Note 和 Odin。ChronosLearn 当前默认使用本地 `chronos_data/metadata.db`，并已暴露后续共享 SQLite 集成所需的命令与接口形态。
