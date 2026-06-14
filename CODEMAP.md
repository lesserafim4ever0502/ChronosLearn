# CODEMAP

## Application Shell / 应用外壳

- `src-tauri/`: Tauri v2 Rust backend and desktop shell configuration.
- `src-tauri/`: Tauri v2 Rust 后端与桌面壳配置。
- `src/`: React + TypeScript frontend workspace.
- `src/`: React + TypeScript 前端工作台。

## Rust Backend / Rust 后端

- `src-tauri/src/lib.rs`: Tauri builder, managed database path state, command registration, and Named Pipe startup.
- `src-tauri/src/lib.rs`: Tauri builder、受管数据库路径状态、命令注册和 Named Pipe 启动。
- `src-tauri/src/main.rs`: Desktop binary entrypoint with Windows single-instance mutex guarding before app startup.
- `src-tauri/src/main.rs`: 桌面二进制入口，在应用启动前通过 Windows 命名互斥锁进行单实例保护。
- `src-tauri/src/database.rs`: SQLite WAL schema, configurable data directory resolution, managed `notebook/` import folder creation, protected schema migrations, migration backups, integrity checks, schedule persistence, planning rules, rule materialization, work sessions, month summaries, daily recommendations, content-hashed incremental notebook mirror sync, flashcard queries, whiteboard graph metadata, and cleanup tests.
- `src-tauri/src/database.rs`: SQLite WAL 建表、可配置数据目录解析、受管 `notebook/` 导入目录创建、受保护 schema 迁移、迁移备份、完整性检查、日程持久化、规划规则、规则物化、执行记录、月摘要、每日推荐、带内容哈希的 notebook 增量镜像同步、闪卡查询、白板图谱元数据和清理测试。
- `src-tauri/src/parser.rs`: Markdown `::` and `==cloze==` flashcard parser with notebook metadata extraction, content hashing, sample-file exclusion, dev-safe path resolution, and unit tests.
- `src-tauri/src/parser.rs`: Markdown `::` 与 `==cloze==` 闪卡解析器，包含笔记元数据提取、内容哈希、示例文件排除、开发模式路径解析与单元测试。
- `src-tauri/src/fsrs_engine.rs`: Rust-side background scheduling command for card review updates.
- `src-tauri/src/fsrs_engine.rs`: Rust 侧后台卡片复习排程命令。
- `src-tauri/src/ipc_server.rs`: Windows Named Pipe JSON-RPC bridge for schedule lookup, focus triggering, and external knowledge injection.
- `src-tauri/src/ipc_server.rs`: 面向日程查询、专注触发和外部知识注入的 Windows Named Pipe JSON-RPC 桥接服务。

## Frontend / 前端

- `src/App.tsx`: Main workspace layout, navigation, lazy workspace loading, due-card-first bootstrap, status bar, data protection panel actions, and focus overlay orchestration.
- `src/App.tsx`: 主工作台布局、导航、工作区懒加载、优先加载到期卡片的启动流程、状态栏、数据保护面板操作和专注浮层编排。
- `index.html` and `src/assets/icon.png`: Frontend title, favicon entrypoint, and single source image for the app icon.
- `index.html` 与 `src/assets/icon.png`: 前端标题、favicon 入口，以及应用图标的唯一源图。
- `src-tauri/icons/icon.ico`: Windows bundle icon regenerated from `src/assets/icon.png`.
- `src-tauri/icons/icon.ico`: 由 `src/assets/icon.png` 重新生成的 Windows 打包图标。
- `src/components/SettingsPanel.tsx`: Settings workspace for language, theme, reminders, data directory selection, visible card import folder access, data protection, integrations, and diagnostics.
- `src/components/SettingsPanel.tsx`: 设置工作区，覆盖语言、主题、提醒、数据目录选择、可见知识卡片导入目录入口、数据保护、集成与诊断选项。
- `src/i18n/index.ts`: Lightweight Chinese/English dictionary and translation helper for app shell and settings UI.
- `src/i18n/index.ts`: 轻量中英文词典与翻译 helper，用于应用壳与设置界面。
- `src/store/useSettingsStore.ts`: Persisted Zustand settings store for language, theme, startup view, reminders, active data directory, density, and diagnostics.
- `src/store/useSettingsStore.ts`: 持久化 Zustand 设置状态，管理语言、主题、启动视图、提醒、当前数据目录、密度和诊断开关。
- `src/components/icons.tsx`: Custom minimalist line SVG icon collection (TaskIcon, PomodoroIcon, SrsIcon).
- `src/components/icons.tsx`: 纯手工绘制的 React 极简线条 SVG 图标库。
- `src/components/CalendarGrid.tsx`: Day/week time block grid, retrospective month review view, outline-level daily review recommendations, daily-rule promotion controls, task pool filtering, pure overlap-layout integration, and uncontrolled pointer drag behavior.
- `src/components/CalendarGrid.tsx`: 日/周时间块网格、复盘型月视图、大纲级每日复习推荐、每日规则提升控件、任务池过滤、纯函数重叠布局接入与非受控 pointer 拖拽行为。
- `src/components/FocusTimer.tsx`: Pomodoro focus overlay and HTML audio cleanup.
- `src/components/FocusTimer.tsx`: 番茄钟专注浮层与 HTML audio 清理。
- `src/components/WhiteboardCanvas.tsx`: Lazy-loaded ReactFlow learning-plan graph with collapsible branches, subtree dragging, persisted custom edges, side inspector, flashcard drilldown, and extracted graph construction.
- `src/components/WhiteboardCanvas.tsx`: 懒加载的 ReactFlow 学习计划图，支持分支收起/展开、子树跟随拖动、持久化自定义边、右侧详情栏、闪卡下钻和已提取的图谱构建逻辑。
- `src/components/CardReviewSession.tsx`: Three-column FSRS review workspace with queue filtering, lazy full-card loading, active recall canvas, note context, rating stats, and visible sync error status.
- `src/components/CardReviewSession.tsx`: 三栏 FSRS 复习工作台，包含队列筛选、全量卡片延迟加载、主动回忆卡片区、笔记上下文、评分统计和可见同步错误状态。
- `src/store/useChronosStore.ts`: Zustand state for schedules, schedule rules, planning summaries, daily recommendations, full/due flashcards, sync summaries/errors, review selection, whiteboard selection, and persistence actions.
- `src/store/useChronosStore.ts`: Zustand 日程、日程规则、规划摘要、每日推荐、全量/待复习闪卡、同步摘要/错误、复习选择、白板选择和持久化动作状态。
- `src/utils/calendarLayout.ts`: Pure time-block overlap layout calculation for calendar schedule placement.
- `src/utils/calendarLayout.ts`: 日历日程位置使用的纯函数时间块重叠布局计算。
- `src/utils/whiteboardGraph.ts`: Pure ReactFlow graph construction and whiteboard schedule time formatting.
- `src/utils/whiteboardGraph.ts`: 白板 ReactFlow 图谱构建和日程时间格式化纯工具。
- `src/utils/tauriBridge.ts`: Typed Tauri command wrapper for planning APIs, rule materialization, structured sync, full flashcard listing, and enriched whiteboard data.
- `src/utils/tauriBridge.ts`: 类型化 Tauri 命令封装，支持规划 API、规则物化、结构化同步、全量闪卡列表和增强白板数据。
- `src/utils/mockBridge.ts`: Dev-browser fallback persistence and mock command behavior for schedules, tasks, flashcards, rules, and whiteboard positions.
- `src/utils/mockBridge.ts`: 开发浏览器 fallback 持久化与 mock 命令行为，覆盖日程、任务、闪卡、规则和白板位置。
