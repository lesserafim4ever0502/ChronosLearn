# CODEMAP

## Application Shell / 应用外壳

- `src-tauri/`: Tauri v2 Rust backend and desktop shell configuration.
- `src-tauri/`: Tauri v2 Rust 后端与桌面壳配置。
- `src/`: React + TypeScript frontend workspace.
- `src/`: React + TypeScript 前端工作台。

## Rust Backend / Rust 后端

- `src-tauri/src/lib.rs`: Tauri builder, managed app state, command registration, and Named Pipe startup.
- `src-tauri/src/lib.rs`: Tauri builder、托管状态、命令注册和 Named Pipe 启动。
- `src-tauri/src/database.rs`: SQLite WAL initialization, schema creation, schedule query, and schedule upsert.
- `src-tauri/src/database.rs`: SQLite WAL 初始化、建表、日程查询和日程 upsert。
- `src-tauri/src/parser.rs`: Markdown `::` and `==cloze==` flashcard parser with dev-safe notebook path resolution and unit tests.
- `src-tauri/src/parser.rs`: Markdown `::` 与 `==cloze==` 闪卡解析器，包含开发模式 notebook 路径解析与单元测试。
- `src-tauri/src/fsrs_engine.rs`: Rust-side background scheduling command for card review updates.
- `src-tauri/src/fsrs_engine.rs`: Rust 侧后台卡片复习排程命令。
- `src-tauri/src/ipc_server.rs`: Windows Named Pipe JSON-RPC bridge for schedule lookup, focus triggering, and external knowledge injection.
- `src-tauri/src/ipc_server.rs`: 面向日程查询、专注触发和外部知识注入的 Windows Named Pipe JSON-RPC 桥接服务。

## Frontend / 前端

- `src/App.tsx`: Main workspace layout, navigation, lazy workspace loading, status bar, and focus overlay orchestration.
- `src/App.tsx`: 主工作台布局、导航、工作区懒加载、状态栏和专注浮层编排。
- `src/components/CalendarGrid.tsx`: Weekly time block grid and uncontrolled pointer drag behavior.
- `src/components/CalendarGrid.tsx`: 周时间块网格与非受控 pointer 拖拽行为。
- `src/components/FocusTimer.tsx`: Pomodoro focus overlay and HTML audio cleanup.
- `src/components/FocusTimer.tsx`: 番茄钟专注浮层与 HTML audio 清理。
- `src/components/WhiteboardCanvas.tsx`: Lazy-loaded ReactFlow concept whiteboard with persisted custom edges, system `item_id` links, empty state, and observer/canvas cleanup.
- `src/components/WhiteboardCanvas.tsx`: 懒加载的 ReactFlow 概念白板，支持持久化自定义边、基于 `item_id` 的系统关系、空态展示和 observer/canvas 清理。
- `src/components/CardReviewSession.tsx`: MVP active recall review surface.
- `src/components/CardReviewSession.tsx`: MVP 主动回忆复习界面。
- `src/store/useChronosStore.ts`: Zustand state for schedules, review pool, and persistence actions.
- `src/store/useChronosStore.ts`: Zustand 日程、复习池和持久化动作状态。
- `src/utils/tauriBridge.ts`: Typed Tauri command wrapper with dev-browser fallback.
- `src/utils/tauriBridge.ts`: 带开发浏览器 fallback 的类型化 Tauri 命令封装。
