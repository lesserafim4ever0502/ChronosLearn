# Changelog

All notable changes to this project will be documented in this file.

本文件记录项目的重要变更。

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed

- EN: Fixed notebook sync observability by storing sync failures in Zustand state and surfacing them in the Review workspace status panel.
- ZH: 修复 notebook 同步失败只进入控制台的问题：同步错误会写入 Zustand 状态，并在复习工作区状态面板中可见。
- EN: Fixed dark mode button hover contrast issue on calendar mode switchers, sidebars, and global active controls; updated `--chronos-hover` and added overrides.
- ZH: 修复了深色模式下日历视图切换按钮、侧边栏选项卡及全局激活按钮的 Hover 与 Active 状态对比度过低的问题；调优了 `--chronos-hover` 色值并补全了相关覆盖样式。
- EN: Fixed Concept Whiteboard card hover layout clipping issue by changing containment settings and enabling visible overflow.
- ZH: 修复了概念白板卡片在 Hover 上移时顶部被容器裁剪显示不全的问题：移除了 `contain: paint` 渲染限制，并设置节点容器为 `overflow: visible`。
- EN: Fixed overlap issue for auto-imported outline cards by grouping outlines under their parent note items and applying a dynamic vertical spacing layout with overlap self-recovery.
- ZH: 修复了自动导入大纲卡片重叠拥挤的问题：通过将大纲按父笔记归组并依排序升序排列，实现相对于父笔记位置的动态垂直间距布局（260px），并内建重叠间距自适应恢复算法。
- EN: Upgraded Concept Whiteboard visual aesthetics (inspired by graphif/project-graph) with glassmorphic nodes, glowing selection outlines, smooth step connection routing, and active flow animation lines.
- ZH: 深度优化了概念白板的视觉与拓扑设计（参考 graphif/project-graph）：重构节点为半透明毛玻璃卡片（14px 圆角、精致柔和阴影与悬停发光特效），定制了交互式端口锚点（Handle），并将所有关系连线升级为带圆角的 Smoothstep 管道，且为未完成的复习/任务添加了动态流动动画效果。
- EN: Fixed cramped layout in Whiteboard by increasing card widths, paddings, and expanding auto-layout spacing factors (horizontally to 300px, vertically to 200px/240px) to prevent card overlapping.
- ZH: 优化了概念白板的卡片紧凑度与布局：增大了卡片宽度和内边距，并将自动生成的节点间距拉开（水平拉开至 300px 层次对齐，垂直拉开至 200px/240px），彻底解决卡片重叠和过于拥挤的问题。
- EN: Adjusted dark mode color variables in App.css to significantly improve contrast ratio and reduce eye strain, while maintaining the signature forest-green aesthetic.
- ZH: 优化了 App.css 中深色模式的各项颜色变量，在保持森林绿设计风格的前提下，显著提升了整体的对比度和文字清晰度，极大减轻了暗光环境下的用眼疲劳。
- EN: Injected an early-apply script inside index.html to read settings from localStorage synchronously before render, resolving the visual flashing of light theme on application startup.
- ZH: 在 index.html 中嵌入同步阻塞脚本，在 React 渲染前提前应用来自 localStorage 的主题和紧凑模式设置，彻底解决了启动时可能出现的短暂亮色闪烁问题。
- EN: Fixed SQLite WAL footer status popover interactive hover gap issue and dark theme text contrast.
- ZH: 修复了底部 SQLite WAL 数据库状态浮窗在鼠标移入时容易消失的间隙问题，并全面适配了其内部字体及按钮在深色模式下的对比度。
- EN: Redesigned the Month Planning View to be extremely modern and premium, fully styled with CSS themes and stats cards icons.
- ZH: 重新设计了日历月度复盘视图，采用精致的卡片式布局、新增关键指标图标，并全面通过 CSS 变量和网格样式适配深色模式。
- EN: Recreated the Settings panel status badges as modern capsule-shaped tags, properly support scopeType variants, and synchronized them with global store preferences.
- ZH: 将设置页面的状态标注重新实现为现代的圆角“小胶囊”药丸样式，支持基于全局、部分、状态等类型的细分配色。
- EN: Fixed incomplete dark mode adaptation in Calendar, Review, and Whiteboard main views.
- ZH: 修复了时间块、复习会话和概念白板三个主要视图中未完全适配深色模式的问题。
- EN: Fixed the schedule reminders scope label in Settings panel, changing it from partial to global.
- ZH: 修正了设置面板中日程提醒的生效范围标记，由“部分生效”改为“全局生效”。
- EN: Fixed active tab bar text visibility contrast in dark mode.
- ZH: 修复了深色模式下顶部活动选项卡文字看不清的对比度问题。
- EN: Fixed background and text color contrast for sidebar buttons and cards in Review session.
- ZH: 修复了复习会话中侧边栏闪卡按钮、主体卡片等元素在深色模式下的背景与白字冲突。
- EN: Fixed month view calendar cells, progress track, and intensity badges for dark mode.
- ZH: 修复了月度统计视图中单元格、进度条底色和三种计数标签在深色模式下的配色适配。
- EN: Fixed Zoom controls overlapping with Legend in Whiteboard, moving it to bottom-right, and hid the React Flow watermark attribution.
- ZH: 解决了概念白板中缩放控件与左下角图例重叠的问题（控件移至右下角），并隐藏了 React Flow 的水印标识。

### Added

- EN: Added `items.contentHash` schema v2 support and incremental notebook mirror sync that skips unchanged Markdown files.
- ZH: 新增 `items.contentHash` schema v2 支持，并为 notebook 镜像同步加入跳过未变化 Markdown 文件的增量同步能力。
- EN: Added pure utility modules for calendar schedule overlap layout, whiteboard graph construction, and dev-browser mock persistence.
- ZH: 新增日历日程重叠布局、白板图谱构建和开发浏览器 mock 持久化的纯工具模块。
- EN: Added 3-level sidebar hierarchy (Notebook -> Outline -> Flashcard) in Review workspace, grouping cards by outline and supporting uncategorized sections.
- ZH: 在复习会话中新增“笔记 -> 大纲 -> 闪卡”三级嵌套侧边栏，支持按大纲层级折叠、分类展示闪卡，并提供未分类闪卡的虚拟大纲折叠组。
- EN: Added double-click outline card navigation in Whiteboard to automatically expand and focus the corresponding notebook/outline in the Review workspace.
- ZH: 新增在概念白板中双击大纲卡片后，自动展开并定位复习会话中对应笔记本与大纲复习队列的功能。
- EN: Added a Settings workspace with persisted language, theme, startup view, reminder, compact mode, data protection, integration, and diagnostic preferences.
- ZH: 新增设置工作区，持久化管理语言、主题、启动视图、提醒、紧凑模式、数据保护、集成和诊断偏好。
- EN: Added a lightweight Chinese/English i18n layer and light/dark/system theme tokens for the app shell, settings workspace, and data protection panel.
- ZH: 新增轻量中英文 i18n 层，并为应用壳、设置工作区和数据保护面板提供浅色、深色、跟随系统主题 token。
- EN: Added planning-system foundations with schedule rules, schedule instances, work sessions, month planning summaries, and daily rule-based recommendations.
- ZH: 新增规划系统基础能力，包含日程规则、日程实例、执行记录、月规划摘要和基于规则的每日推荐。
- EN: Added a calendar month planning view showing daily schedule load, review pressure, completed focus minutes, and actionable daily recommendations.
- ZH: 新增日历月规划视图，按天展示日程负载、复习压力、已完成专注分钟数和可执行每日推荐。
- EN: Added idempotent schedule-rule materialization so enabled daily and weekly rules generate visible schedules for the requested date range.
- ZH: 新增幂等日程规则物化能力，使启用的每日和每周规则可按请求日期范围生成可见日程。
- EN: Added a daily-rule promotion action for recommended review queues, tasks, and subtasks.
- ZH: 新增推荐项提升为每日规则的操作，支持复习队列、任务和子任务。
- EN: Added collapsible learning-plan whiteboard branches with subtree drag behavior.
- ZH: 新增学习计划白板分支收起/展开能力，并支持拖动父节点时带动子树。

### Changed

- EN: Consolidated app icon assets so the dev-used `src/assets/icon.png` is the single source image and Windows bundles reference only the regenerated `src-tauri/icons/icon.ico`.
- ZH: 收敛应用图标资产：以 dev 实际使用的 `src/assets/icon.png` 作为唯一源图，Windows 打包仅引用重新生成的 `src-tauri/icons/icon.ico`。
- EN: Changed app bootstrap to load due flashcards first and defer full flashcard history loading until the Review workspace is mounted.
- ZH: 调整应用启动流程为优先加载到期闪卡，并将全量闪卡历史延迟到复习工作区挂载后加载。
- EN: Changed App, Calendar, Review, and Whiteboard store subscriptions to use focused Zustand selectors instead of broad state destructuring.
- ZH: 调整 App、日历、复习和白板的 Zustand 订阅方式，使用更聚焦的 selector 替代大范围状态解构。
- EN: Changed Review workspace visible cards filter to support outline-level and uncategorized-level filtering.
- ZH: 修改复习会话的主视图闪卡过滤机制，支持精确匹配大纲或未分类闪卡子集。
- EN: Redesigned Review sidebar buttons and elements using CSS variables for robust theme compatibility (dark/light theme).
- ZH: 基于 CSS 变量重构了复习会话侧边栏交互样式，确保深色模式下有绝佳的对比度与视觉一致性。
- EN: Replaced generated application icon assets with transparent-background assets derived from `icon-remove-bg.png`.
- ZH: 使用 `icon-remove-bg.png` 重新生成并替换透明背景应用图标资产。
- EN: Replaced the app header brand icon, frontend favicon, and stale Vite/React template icons with the transparent ChronosLearn icon source.
- ZH: 将应用头部品牌图标、前端 favicon 和旧 Vite/React 模板图标统一替换为透明背景 ChronosLearn 图标源。
- EN: Changed month view from future review pressure planning to retrospective month review metrics.
- ZH: 将月视图从未来复习压力编排改为面向复盘的月度记录指标。
- EN: Changed daily review recommendations from flashcard-level queues to outline-level review blocks.
- ZH: 将每日复习推荐从闪卡级队列改为按大纲聚合的复习块。
- EN: Marked Settings options with global, partial, or pending effect scope so unsupported options no longer look fully wired.
- ZH: 为设置项标注全局生效、部分生效或待接入范围，避免未完全接入的选项看起来已全局可用。
- EN: Changed schedule range queries to use time overlap so cross-day schedules are included in the visible range.
- ZH: 将日程范围查询改为时间段重叠匹配，使跨天日程能进入当前可见范围。
- EN: Changed task completion behavior so parent tasks become completed after all direct subtasks are completed, while scheduled subtasks are hidden from the draggable task pool.
- ZH: 调整任务完成行为：所有直接子任务完成后父任务自动完成，同时已排期子任务会从可拖任务池隐藏。

## [1.0.0] - 2026-06-05

### Added

- EN: Added data protection status, managed backup listing, manual database export, latest-backup restore, legacy data-directory detection, and a status-bar database protection panel.
- ZH: 新增数据保护状态、受管备份列表、手动数据库导出、最新备份恢复、旧数据目录探测和状态栏数据库保护面板。
- EN: Added protected SQLite schema migrations with migration metadata, pre-upgrade backups, WAL checkpoints, integrity checks, and idempotent startup tests.
- ZH: 新增受保护 SQLite schema 迁移机制，包含迁移元数据、升级前备份、WAL checkpoint、完整性检查和幂等启动测试。
- EN: Added subtask creation and completion controls inside the task properties editor, allowing parent task progress to update from child task status.
- ZH: 在任务属性编辑器中新增子任务创建与完成控件，使父任务进度可随子任务状态更新。
- EN: Added task `manual_progress` persistence so leaf tasks can keep an explicit progress percentage while parent tasks remain subtask-driven.
- ZH: 新增任务 `manual_progress` 持久化，使无子任务任务可保留手动百分比，父任务仍由子任务驱动。
- EN: Added SQLite-backed task persistence with parent-child tasks, computed progress, quick completion, and schedule task bindings.
- ZH: 新增基于 SQLite 的任务持久化，支持父子任务、进度计算、快捷完成和日程任务绑定。
- EN: Added Markdown outline extraction so notebook headings become schedulable knowledge nodes and flashcards are linked to their nearest outline parent.
- ZH: 新增 Markdown 大纲提取能力，使笔记标题层级成为可排程知识节点，并将闪卡关联到最近的大纲上级。
- EN: Added task, outline, and schedule relationship data to the learning-plan whiteboard graph.
- ZH: 为学习计划白板新增任务、大纲与日程关系数据。
- EN: Added structured notebook mirror-sync summaries, full flashcard listing, notebook item statistics, and whiteboard item metadata for richer review and planning workflows.
- ZH: 新增结构化 notebook 镜像同步摘要、全量闪卡列表、笔记项统计和白板笔记元数据，用于支撑更完整的复习与学习计划工作流。
- EN: Scaffolded the ChronosLearn Tauri v2 + React + TypeScript MVP application.
- ZH: 初始化 ChronosLearn Tauri v2 + React + TypeScript MVP 应用。
- EN: Added Rust SQLite WAL initialization, schedule persistence commands, Markdown flashcard parsing, FSRS background command, and Named Pipe JSON-RPC placeholder.
- ZH: 新增 Rust SQLite WAL 初始化、日程持久化命令、Markdown 闪卡解析、FSRS 后台命令和 Named Pipe JSON-RPC 预留服务。
- EN: Added calendar workspace, focus timer, active recall session, ReactFlow whiteboard, Zustand store, and Tauri bridge.
- ZH: 新增日历工作台、专注番茄钟、主动回忆会话、ReactFlow 白板、Zustand 状态和 Tauri bridge。
- EN: Added editable task pool items, task creation, grip-only dragging, and draggable ReactFlow whiteboard nodes.
- ZH: 新增可编辑任务池、新建任务、仅通过 grip 拖拽任务，以及可拖动的 ReactFlow 白板节点。
- EN: Added due schedule reminders through the WebView notification API with local duplicate suppression.
- ZH: 新增基于 WebView 通知 API 的到点日程提醒，并使用本地去重避免重复弹窗。

### Changed

- EN: Replaced the bundled Tauri application icons with generated assets derived from the provided `icon.png`.
- ZH: 使用提供的 `icon.png` 重新生成并替换 Tauri 应用图标资产。
- EN: Stopped versioning SQLite WAL/SHM runtime artifacts under the Tauri dev database directory and ignored regenerated sidecar files.
- ZH: 停止跟踪 Tauri 开发数据库目录下的 SQLite WAL/SHM 运行期产物，并忽略后续重新生成的辅助文件。
- EN: Added development-only startup performance measurements for database initialization, initial review data loading, and deferred notebook mirror sync.
- ZH: 新增仅开发环境启用的启动性能计时，覆盖数据库初始化、首屏复习数据加载和延迟 notebook 镜像同步。
- EN: Improved startup and task editing behavior by deferring notebook mirror sync until after initial data load, disabling transparent startup windows, clamping task editor height, and clearing legacy task cache after migration.
- ZH: 优化启动与任务编辑体验：notebook 镜像同步延后到首屏数据加载后执行，关闭透明启动窗口，限制任务编辑器高度，并在迁移后清理旧任务缓存。
- EN: Advanced the next planning phase with sortable subtasks in the task editor and node-kind filters on the learning-plan whiteboard.
- ZH: 推进下一阶段规划体验：任务编辑器支持子任务上移/下移排序，学习计划白板支持按节点类型筛选。
- EN: Enhanced task editing, knowledge outline previews, review context, and whiteboard relationship labels so tasks, outlines, schedules, and flashcards are presented as connected learning-plan units.
- ZH: 增强任务编辑、知识库大纲预览、复习上下文与白板关系标注，使任务、大纲、日程和闪卡以连贯的学习计划单元呈现。
- EN: Redesigned the review detail metrics and sync summary blocks with clearer visual hierarchy, distinct tones, and surfaced sync error details.
- ZH: 重设计复习页右侧当前笔记指标与同步摘要块，增强视觉层级、状态色区分，并展示真实同步错误详情。
- EN: Changed notebook knowledge previews from hover-triggered popovers to right-click previews, preserving left-click outline expansion and drag behavior.
- ZH: 将知识库笔记预览从 hover 弹出改为右键预览，保留左键展开大纲和整块拖拽行为。
- EN: Changed task progress to a mixed model: parent tasks derive progress from subtasks, while leaf tasks can be adjusted manually from the task editor.
- ZH: 将任务进度改为混合模型：父任务按子任务自动计算，无子任务任务可在任务编辑器中手动调整。
- EN: Changed calendar knowledge blocks to use hover previews with delayed intent, whole-block click expansion, and whole-block dragging without a visible drag-handle indicator.
- ZH: 调整日历知识块交互：改为带延迟意图的 hover 预览、整块左键展开/收回、整块可拖拽，并移除可见拖动柄指示。
- EN: Changed review workspace columns and detail cards to shrink responsively so the right context panel remains readable in narrow windows.
- ZH: 调整复习工作台列宽与详情卡片响应式收缩逻辑，使窄窗口下右侧上下文栏仍能完整阅读。
- EN: Increased the default desktop window to 1680x960, raised the minimum window size to 1500x820, centered first launch, and clamped restored window bounds so the full week calendar remains visible.
- ZH: 将桌面端默认窗口提升到 1680x960、最小窗口提升到 1500x820，首次启动居中，并在恢复窗口记忆时限制到可见区域以保证整周日历完整可见。
- EN: Changed the calendar task pool from local-only routine cards to persisted task cards with progress bars and quick complete actions.
- ZH: 将日历任务池从本地临时任务卡改为持久化任务卡，并显示进度条与快捷完成操作。
- EN: Changed notebook knowledge interactions so left click opens details, chevron toggles outline expansion, and hover no longer competes with detail preview.
- ZH: 调整知识库笔记交互：左键打开详情、chevron 展开大纲，hover 不再与详情预览冲突。
- EN: Changed review notebook rows to filter only, removing inline flashcard expansion from notebook blocks.
- ZH: 将复习页笔记行改为只负责筛选，移除笔记块内部展开闪卡的冲突交互。
- EN: Designed and integrated a custom minimalist line SVG icon collection (TaskIcon, PomodoroIcon, SrsIcon) in `src/components/icons.tsx` to replace all visual emoji icons (📅, 🍅, 💡, 📚, 📥, 📝, ⏳).
- ZH: 在 `src/components/icons.tsx` 中设计并整合了自定义极简线条 SVG 图标库（TaskIcon, PomodoroIcon, SrsIcon），用以替代界面上所有 emoji 视觉图标（📅, 🍅, 💡, 📚, 📥, 📝, ⏳）。
- EN: Decoupled whiteboard node logic by passing clean label text and utilizing structured `scheduleType` attributes instead of fragile emoji string prefix parsing.
- ZH: 深度重构概念白板节点逻辑，通过直接传递纯净标题文本并使用结构化 `scheduleType` 数据属性，彻底消除了依赖 emoji 字符串前缀解析的脆弱逻辑。
- EN: Cleaned HTML native select option elements by removing all legacy emojis and symbols, providing a sleek, pure text representation.
- ZH: 彻底净化原生 HTML select option 下拉框的文本选项，移除了所有的历史 emoji 字符，提供极简高端的纯文字展现。

- EN: Tightened the review workspace layout with a smaller flashcard stage, larger supporting typography, full-height queue scrolling, and left-click expandable notebook rows.
- ZH: 优化复习工作台布局，缩小闪卡舞台、放大辅助文字、让队列占满左栏高度，并支持左键展开/收回笔记行。
- EN: Rendered notebook overview previews with lightweight inline Markdown support for bold text, inline code, headings, and simple list markers.
- ZH: 为笔记概述预览增加轻量级行内 Markdown 渲染，支持加粗、行内代码、标题符号和简单列表标记。
- EN: Expanded review and whiteboard workspaces to fill the available app surface instead of being constrained to a centered narrow column.
- ZH: 将复习工作台与白板工作区扩展为铺满可用应用画布，不再受居中窄列约束。
- EN: Changed notebook hover preview from an external side panel to an inline preview that uses the available space inside each notebook block.
- ZH: 将笔记 hover 预览从外置侧浮层改为笔记块内部的内联预览，直接利用笔记块可用空隙。
- EN: Changed the whiteboard detail inspector from a fixed side column to a floating overlay panel above the canvas.
- ZH: 将白板详情检查器从固定右侧栏改为覆盖在画布上的浮动面板。
- EN: Redesigned the review session into a three-column review workspace with note filtering, queue navigation, rating statistics, notebook context, and mirror-sync status.
- ZH: 将复习会话重设计为三栏复习工作台，支持笔记筛选、队列导航、评分统计、笔记上下文和镜像同步状态展示。
- EN: Repositioned the ReactFlow whiteboard as an automatic learning-plan graph that connects notebook notes to scheduled learning blocks and shows note details in a side inspector.
- ZH: 将 ReactFlow 白板重新定位为自动生成的学习计划图，用于连接 notebook 笔记与已排程学习时间块，并在右侧详情栏展示笔记信息。
- EN: Improved the calendar knowledge sidebar with stable scrollbar guttering and hover previews showing notebook learning metadata without exposing file paths.
- ZH: 改进日历知识库侧栏，使用稳定滚动条 gutter，并在 hover 预览中展示笔记学习信息但不暴露文件路径。
- EN: Lazy-loaded the review session and ReactFlow whiteboard workspaces, reducing the production entry JavaScript bundle from about 570 kB to about 284 kB and moving the whiteboard into its own on-demand chunk.
- ZH: 将复习会话与 ReactFlow 概念白板工作区改为懒加载，使生产入口 JavaScript 包从约 570 kB 降至约 284 kB，并将白板拆成按需加载 chunk。
- EN: Removed component-level whiteboard demo data injection so empty real knowledge graphs now render an explicit empty state instead of product-like mock nodes.
- ZH: 移除白板组件层的演示数据注入，真实知识图谱为空时改为展示明确空态，而不是产品态 mock 节点。
- EN: Advanced the whiteboard graph toward persisted knowledge relations by deriving schedule-note links from `item_id`, preserving user-created edges separately from system-generated edges, and avoiding load-time edge rewrites.
- ZH: 将白板图谱推进到持久化知识关系阶段：改为基于 `item_id` 推导日程-笔记关系，将用户创建边与系统生成边分离，并避免加载时误写回全部边。
- EN: Enhanced `FocusTimer` to support stateful memory and SQLite persistence, auto-saving progress every 5 seconds, upon pausing, and upon closing/unmounting, with custom visual breathing green glow effects.
- ZH: 增强 `FocusTimer` 以支持状态记忆和 SQLite 数据库持久化，实现每 5 秒、暂停以及关闭/卸载时自动保存专注进度，并新增了呼吸绿光视觉特效。
- EN: Replaced the default Tauri template UI with the ChronosLearn MVP workspace.
- ZH: 将默认 Tauri 模板界面替换为 ChronosLearn MVP 工作台。
- EN: Moved relative SQLite database directories to the OS app data directory to prevent Tauri dev watcher restart loops.
- ZH: 将相对 SQLite 数据库目录解析到系统应用数据目录，避免 Tauri dev watcher 因 WAL 文件变化反复重启。
- EN: Changed calendar loading to use the visible week range, added top horizontal scrolling, made dropped task duration consistent, and enabled dragging existing schedule blocks.
- ZH: 日历改为加载可见周范围，新增顶部横向滚动，统一拖入任务时长，并支持拖动已有排程块。
- EN: Reworked the calendar into Day, Work Week, and Week modes with mobile-first Day layout, mobile task drawer, drop preview, and resize handles.
- ZH: 将日历重构为 Day、Work Week、Week 三种模式，支持移动端优先 Day 布局、移动任务抽屉、拖拽落点预览和时长调整手柄。
- EN: Increased the default desktop window size so the Work Week calendar fits on first launch.
- ZH: 调整默认桌面窗口尺寸，使首次启动即可完整展示工作日视图。
- EN: Aligned task input and add button sizing in the task pool.
- ZH: 对齐任务池输入框与新增按钮的高度和布局。

### Removed

- EN: Removed leftover `.bak` backup files from the workspace.
- ZH: 移除工作区遗留的 `.bak` 备份文件。
- EN: Removed built-in demo schedules, demo flashcards, demo whiteboard items, and default routine task seeds so validation starts from real notebook data only.
- ZH: 移除内置演示日程、演示闪卡、演示白板项和默认任务池种子，确保验收从真实 notebook 数据开始。
- EN: Excluded the bundled `notebook/computer_network.md` sample from notebook scans and sanitized legacy routine-task cache entries by both id and title.
- ZH: 将仓库自带的 `notebook/computer_network.md` 示例排除出 notebook 扫描，并同时按 id 与标题净化旧任务池缓存。

### Fixed

- EN: Fixed knowledge outline drag previews so cloned cards no longer keep hierarchy indentation or extra wrapper padding that caused left-side blank space.
- ZH: 修复知识库大纲拖拽预览，克隆卡片不再保留层级缩进和额外外层内边距，避免左侧出现空白。
- EN: Cleared stale task bindings from the active schedule view after task deletion so removed tasks cannot continue through dangling UI references.
- ZH: 删除任务后同步清理当前日程视图中的失效任务绑定，避免已删除任务通过悬空 UI 引用继续残留。
- EN: Fixed task editor clipping near the app footer and prevented deleted tasks from being recreated by stale legacy localStorage routine-task data.
- ZH: 修复任务属性配置浮窗靠近底部状态栏时被裁切的问题，并避免旧 localStorage 任务缓存导致已删除任务重新出现。
- EN: Fixed the calendar vertical scrolling boundary by making the calendar workspace a full-height flex container and forcing the time-axis body to keep a visible vertical scrollbar.
- ZH: 修复日历竖向滚动边界：将日历工作区设为完整高度 flex 容器，并强制时间刻度主体保留可见竖向滚动条。
- EN: Fixed the calendar body so horizontal scrollbars are fully disabled, vertical scrolling remains available, and the Now capsule renders from a stable overlay layer.
- ZH: 修复日历主体横向滚动条闪现问题：彻底禁用横向滚动、保留纵向滚动，并将 Now 胶囊移到稳定覆盖层显示。
- EN: Fixed notebook mirror sync on legacy databases by migrating the missing `notebook_outline_nodes.updated_at` column before outline refresh writes.
- ZH: 修复旧数据库执行 notebook 镜像同步失败的问题：写入大纲刷新前会自动迁移缺失的 `notebook_outline_nodes.updated_at` 列。
- EN: Fixed notebook mirror sync path resolution in the desktop app by trying current working directory, parent directory, Tauri manifest directory, and project root before reporting a missing scan root.
- ZH: 修复桌面端 notebook 镜像同步路径解析：报错前会依次尝试当前工作目录、父目录、Tauri manifest 目录和项目根目录。
- EN: Fixed the task properties editor so anchored popovers clamp to the visible app area and keep the action buttons reachable when the task form grows.
- ZH: 修复任务属性配置浮窗的窗口自适应：锚点浮窗会限制在应用可视区域内，任务表单变长时底部操作按钮仍可触达。
- EN: Fixed resize sluggishness in review and whiteboard workspaces by debouncing Tauri window-state synchronization, isolating heavy panels with CSS containment, memoizing whiteboard nodes, and removing continuously animated graph edges.
- ZH: 修复复习会话与概念白板窗口横向拉伸卡顿：对 Tauri 窗口状态同步做去抖、为重面板增加 CSS 隔离、对白板节点 memo 化，并移除持续动画图谱边。
- EN: Fixed compact drawer drag-and-drop visibility by collapsing the drawer when a task or knowledge node starts dragging and removing the blurred backdrop from the drop target.
- ZH: 修复窄窗口抽屉拖拽可见性：任务或知识节点开始拖拽时自动收起抽屉，并移除拖放目标上的模糊遮罩。
- EN: Fixed notebook outline expansion by preventing drag wrappers from capturing clicks on the chevron expand button.
- ZH: 修复知识块大纲展开失效问题：拖拽包装器不再截获展开箭头按钮点击。
- EN: Fixed notebook detail previews in compact drawers by constraining the floating panel to the viewport and enabling wrapped, scrollable content.
- ZH: 修复窄窗口抽屉内知识块详情预览显示不全的问题：浮窗限制在视口内，内容支持换行和滚动。
- EN: Fixed zero-card notebook outline headings appearing as schedulable knowledge nodes by filtering outlines with no assigned flashcards from returned knowledge graph data.
- ZH: 修复没有闪卡的大纲标题被显示为可排程知识节点的问题：返回知识图谱数据时过滤掉未关联闪卡的大纲。
- EN: Fixed review queue notebook rows being expanded by default and made inactive row hover states visually distinct from the background.
- ZH: 修复复习队列笔记块默认展开的问题，并增强未选中笔记块的 hover 状态，使其不再与背景混在一起。
- EN: Fixed window-resize sluggishness by removing persistent top/left/width transitions from schedule blocks during layout reflow.
- ZH: 修复窗口伸缩时日程卡片不跟手的问题：移除布局重排期间日程块常驻的 top/left/width 过渡动画。
- EN: Removed the solid beige background indicator from the window maximize button when maximized, keeping transparent background consistent with minimize/close buttons.
- ZH: 移除了窗口最大化时最大化控制按钮的静态背景指示器（`bg-[#eee8dc]`），使其与其他窗口控制按钮（最小化、关闭）保持一致的默认透明背景风格。
- EN: Prevented hover preview tooltips from popping up when actively dragging cards or schedule blocks by setting the `is-dragging` class on `document.body` and applying CSS rules to override tooltip displays.
- ZH: 修复了拖卡片时发生气泡预览的视觉噪声缺陷：在三种拖拽操作中均动态操作 `document.body` 的 `is-dragging` 类，配合 CSS 在拖拽时强制隐藏一切 `.animate-tooltip` 悬浮气泡。
- EN: Fixed the drag-blocking issue of the mobile/small-screen side drawer where full-screen transparent backdrop buttons captured drop events and blocked element lookup. Set parent wrapper to `pointer-events-none` and deactivated backdrop buttons via CSS pointer events during dragging so `document.elementFromPoint` correctly resolves drop coordinates.
- ZH: 修复了小窗口左侧抽屉卡片无法拖入日历网格的交互缺陷：将抽屉父容器设为 `pointer-events-none` 并在拖拽时将半透明遮罩背景的 `pointer-events` 强制置为 `none`，使得 `document.elementFromPoint` 拖放终点判定算法能完美穿透遮罩并准确捕捉底下的日历网格坐标单元格。
- EN: Fixed the "Task Pool" button alignment by adding `mr-[6px]` so it perfectly aligns with the right border of the calendar grid which is pushed by the vertical scrollbar.
- ZH: 修复了“任务池”按钮对齐缺陷：为按钮添加 `mr-[6px]` 边距，使其与受到垂直滚动条宽度挤压 of 日历网格右侧边界实现像素级对齐。
- EN: Refactored the mobile/small-screen task pool bottom sheet into a premium left-hand slide-out drawer panel (`w-80 h-full bg-[#fbfaf7]`) with low-contrast frosted backdrop (`backdrop-blur-xs`) and smooth slide animation, leaving the calendar grid completely visible for seamless drag-and-drop operations.
- ZH: 重构小窗口下任务池布局：将底部遮挡网格的任务面板重构为精致的左侧滑出式抽屉（`w-80 h-full`），配合极简半透磨砂玻璃遮罩与平滑动画，完美暴露出右侧宽广的日历网格以实现无遮挡卡片拖拽。
- EN: Fixed progress bar overflow in dragged ghost cards by removing all overriding layout styles (padding, font size, border, color) from `ghost.style.cssText` inside `onPointerDown`, ensuring high-fidelity layout replication.
- ZH: 修复拖动任务卡片时进度条从底部漂移溢出的缺陷：精简 `onPointerDown` 中 Ghost 卡片的 cssText 样式重置，移除多余的 padding、字体和边框覆盖，保留卡片原本完美的自适应宽高与内部进度条比例。
- EN: Completely fixed scheduled task duplication and duplicate returns by including `task_id`, `knowledge_ref_type`, and `knowledge_ref_id` inside `persistScheduleTime` to preserve the backend SQLite task binding during all move and resize operations.
- ZH: 彻底解决了日程卡片刷新后在任务池重现以及删除时发生重复退回的缺陷：在 `persistScheduleTime` 提交排程时补全丢失的 `task_id`、`knowledge_ref_type` 和 `knowledge_ref_id` 关联参数，确保拖动与拉伸缩放操作时 Rust SQLite 数据库任务关联完整不丢失，彻底防止误触发新建任务。
- EN: Fixed the responsive logic bug where clicking the "Task Pool" button failed to pop up the floating task drawer on viewport widths between 768px and 1500px, and perfectly aligned the calendar grid body padding with the header navigation bar (unified from 20px to 16px).
- ZH: 修复了窗口缩小到非超宽屏区间（768px 至 1500px）时，点击“任务池”按钮无法拉起悬浮任务池抽屉的逻辑缺陷，并统一了日历主体网格与顶部标题栏的边距对齐（从 20px 统一为 16px）。
- EN: Fixed an issue where task pool cards dragged into the schedule did not disappear from the task pool by filtering out active scheduled tasks from the task pool view memo.
- ZH: 修复了任务池卡片拖入日程后未从任务池中消失的问题：在任务池 useMemo 中过滤掉已排程的任务 ID，实现完美的双向同步与无缝消失/重显体验。
- EN: Fixed the unresizable desktop window issue for the frameless custom titlebar application by adding `resizable: true` to the Tauri window configuration, and reduced the unreasonably large window minimum boundaries from 1680x900 to 1024x700 to restore responsive layout scaling.
- ZH: 修复了无边框窗口无法缩放的缺陷：在 tauri.conf.json 中显式启用 resizable: true，并将原本不合理的 1680x900 窗口最小尺寸限制放宽至 1024x700，从而使页面缩放与响应式自适应布局得得以正常触发。
- EN: Removed the ReactFlow minimap from the learning-plan whiteboard to avoid the secondary viewport indicator moving differently from direct canvas dragging.
- ZH: 移除学习计划白板中的 ReactFlow 小地图，避免缩放指示窗口与直接拖动画布的位移反馈不一致。
- EN: Removed unnecessary notebook-list scrollbars for small item counts and prevented the previous hover preview from appearing as a blank strip beside the sidebar.
- ZH: 移除少量笔记时不必要的笔记列表滚动条，并修复此前 hover 预览在侧栏旁表现为空白长条的问题。
- EN: Fixed the whiteboard height so ReactFlow occupies the full workspace and no longer exposes a second shell background below the canvas.
- ZH: 修复白板高度，使 ReactFlow 占满整个工作区，不再在画布下方露出第二层 shell 背景。
- EN: Changed notebook synchronization from append-only upsert to mirror sync so deleted Markdown files remove their notebook items and flashcards, while schedules are preserved with invalid note bindings cleared.
- ZH: 将 notebook 同步从追加 upsert 改为镜像同步，删除 Markdown 文件后会移除对应笔记项与闪卡，同时保留日程并清空失效笔记绑定。
- EN: Fixed the frontend Tauri bridge command name for notebook synchronization (`scan_and_sync_flashcards`) and prevented desktop dev builds from silently replacing failed Rust IPC calls with mock data.
- ZH: 修复前端 Tauri bridge 的 notebook 同步命令名（`scan_and_sync_flashcards`），并阻止桌面开发版在 Rust IPC 调用失败时静默降级为 mock 数据。
- EN: Fixed notebook sync in Tauri dev mode by resolving relative Markdown scan roots against the project parent when the current working directory is `src-tauri`, and by returning an explicit error for missing scan roots instead of silently loading zero cards.
- ZH: 修复 Tauri 开发模式下 notebook 同步路径解析问题：当当前工作目录为 `src-tauri` 时，相对 Markdown 扫描路径会回退到项目根目录；扫描根目录不存在时返回明确错误，不再静默加载 0 张卡。
- EN: Removed the ineffective Tauri event dynamic import warning path and tightened whiteboard/calendar node typing by eliminating local `any` usage in the touched components.
- ZH: 移除无实际分包收益的 Tauri event 动态导入警告路径，并收紧白板/日历节点类型，消除本轮触及组件中的本地 `any` 用法。
- EN: Hardened named-pipe schedule serialization against invalid timestamps so malformed schedule data no longer panics the request handler.
- ZH: 加固 Named Pipe 日程序列化逻辑，异常时间戳不再导致请求处理线程 panic。
- EN: Updated the bilingual code map to reflect lazy workspace loading, persisted whiteboard edges, `item_id` graph links, and the expanded Named Pipe bridge.
- ZH: 更新双语代码地图，补充工作区懒加载、白板持久化边、`item_id` 图谱关系和扩展后的 Named Pipe 桥接能力。
- EN: Fixed stale dagre whiteboard layout state by rebuilding the graph per layout pass and cloning node positions before layout mutations.
- ZH: 修复白板 dagre 布局复用旧图状态的问题，每次布局重新创建图实例，并在布局写入前克隆节点位置。
- EN: Fixed review-session empty state and rating flow so real zero-due days are no longer masked by component-level demo cards, and scoring a card no longer skips the next due card.
- ZH: 修复复习会话空态与评分流程，真实无待复习卡时不再被组件级演示卡片覆盖，评分后也不会跳过下一张待复习卡。
- EN: Removed development fallback console logging that could trigger Antigravity/Electron `EPIPE` main-process errors.
- ZH: 移除开发 fallback 的控制台日志，避免触发 Antigravity/Electron `EPIPE` 主进程错误。
- EN: Removed header loading-text flicker and moved calendar drag previews to DOM-level updates to reduce drag jank.
- ZH: 移除头部加载文案闪烁，并将日历拖拽预览改为 DOM 级更新以降低拖拽卡顿。
- EN: Prevented task edit confirmation clicks from re-entering edit mode.
- ZH: 修复任务编辑确认按钮点击后高概率重新进入编辑态的问题。
- EN: Removed transform transitions from schedule dragging and throttled pointer transforms with `requestAnimationFrame`.
- ZH: 移除日程拖拽中的 transform 过渡，并使用 `requestAnimationFrame` 节流指针位移更新。
- EN: Fixed schedule visibility flicker by making calendar range loading authoritative and ignoring stale schedule load responses.
- ZH: 修复日程刷新后闪烁或随机消失的问题，日历范围加载成为唯一来源，并忽略过期的日程加载响应。
- EN: Disabled accidental text selection across the interactive workspace while preserving text selection inside editing controls.
- ZH: 全局屏蔽交互工作区的误触文本选中，同时保留编辑控件内的文本选择。
- EN: Fixed vertical calendar grid misalignment by forcing all hour columns grid cells to matching `hourHeight` (72px) inline style.
- ZH: 修复日历网格垂直方向的高度错位，通过在所有日期列的网格单元格中强制注入对应的内联高度（72px）。
- EN: Unified the top and bottom "Now" indicator capsules into a single vertically centered sticky floating capsule that snaps horizontally to the current column, has a narrower visual appearance, and excludes the current time text for maximum adaptability.
- ZH: 将原顶部 and 底部“Now”时间轴吸附胶囊合二为一，优化为在当前时间滚动出视口时，始终在今天那一列的垂直正中位置浮动，宽度更窄，去除了当前具体时间，使窗口自适应效果更加稳健。
- EN: Added global elegant thin webkit scrollbar customization to fade the scrollbars and highlight the visual distinction between the scrollbar and app workspace.
- ZH: 新增了全局极细、低调且优雅的半透明自定义滚动条风格，淡化了底部横向滚动条和右侧竖向滚动条，突出了应用的视觉主体。
- EN: Enhanced week view schedule blocks taller than 30 minutes to dynamically show their time duration underneath the title, matching the day view while preventing text overflow using adaptive line-clamping.
- ZH: 增强了周视图中大于 30 分钟（非半卡片）的日程排程块，使其可以在标题下方动态显示时间段，与单日视图体验保持一致，并根据高度自适应行数截断以防御文字溢出。
- EN: Fixed an issue in the task pool where right-clicking a task card to delete it mistakenly triggered pointerup events and opened the task editor overlay simultaneously.
- ZH: 修复了任务池中右键删除卡片时会错误触发指针抬起事件，导致删除对话框与编辑详情窗体同时弹出的缺陷。
- EN: Fixed horizontal scrollbar jumping in the week view during view switching or tab navigation by replacing the cascading delayed timeouts with a single robust 60ms layout calibration.
- ZH: 修复了切换页面或视图时周视图滚动条产生莫名跳动和二次回跳的缺陷，精简并重构了自适应定位今天列的级联延时机制，仅保留单个极短的 60ms 初始校准。
- EN: Unified all schedule editor entries (both click and double-click) to always open in the elegant side floating panel instead of the centered modal, introducing dynamic screen boundary and orientation detection to guarantee perfect layout fitting under any screen size.
- ZH: 统一了所有日程编辑入口（单击与双击），使其完全以精致侧浮动面板形式呈现，并引入了动态屏幕尺寸监听与水平/垂直防溢出边界检测算法，确保在任何分辨率下浮窗都能完整对齐和展示。
- EN: Enhanced the schedule editor configuration floating window to support complete viewport self-adaptation. Added width clamping and horizontal centering on extremely narrow screens, alongside vertical height boundaries capping at 100vh - 32px and form scrolling to ensure all interactive inputs and buttons remain 100% visible and accessible.
- ZH: 增强了日程属性配置浮窗的全局视口自适应机制，支持在极窄屏幕下限制宽度并自动居中，在矮屏设备下强制限制最大高度并启用内部滚动，确保头部标题与底部交互操作按钮 100% 完整显示且永不溢出。
- EN: Designed a persistent global scrollbar memory mechanism that preserves both horizontal and vertical scrollbar positions across unmounts/remounts and view switching. Implemented synchronous useLayoutEffect scroll restoration before paint, completely bypassing view-mounting transitions to achieve absolute zero jumping and zero white flashes.
- ZH: 设计并实现了持久性全局滚动位置记忆机制，跨页面/视图切换深度保留横向今天列与纵向工作时刻滚动坐标。采用 useLayoutEffect 在 DOM 绘制前同步瞬时恢复位置，彻底停用不透明度淡入动画，实现绝对“零跳动、零白闪”的高端质感体验。
- EN: Implemented a 280ms Hover Intent Delay (mouse enter delay) for the schedule block preview overlays. Added active ref timeout clearing to completely filter out accidental cursor sweeps across the grid, ensuring overlays only pop up when intentionally hovered.
- ZH: 为日程排程块气泡浮窗设计并引入了 280ms 的“悬停意图延迟”（Hover Intent Delay）过滤机制。通过组件级 Ref 定时器动态拦截，彻底过滤了用户鼠标无意划过网格时的触发噪声，仅在停留意图明确时才平滑显现，收放自如。
- EN: Fixed the unresponsive custom title bar where window controls (minimize, maximize, close) had no effect and the window was undraggable. Explicitly granted `core:window:allow-minimize`, `core:window:allow-toggle-maximize`, `core:window:allow-close`, and `core:window:allow-start-dragging` permissions under Tauri v2 capabilities settings.
- ZH: 修复了无原生标题栏模式下，自定义标题栏窗口拖拽区与窗口操作控制按钮（最小化、最大化、关闭）点击无响应的缺陷。在 Tauri v2 的 Capabilities 安全权限配置文件中，显式授权了 `core:window` 的最小化、切换最大化、关闭以及开启窗口拖拽等指令访问权限。
- EN: Relocated all global statistics and SQLite database badges from the top title bar to a new low-profile, sleek bottom status bar, completely eliminating layout collisions and overlapping when shrinking the window.
- ZH: 将原本放置在顶部标题栏的全局时间块统计、待复习卡统计和数据库状态徽章迁移到了底部的低调精致状态栏中，彻底消除了窄窗口时标题栏与工作区模式切换选项卡碰撞与遮挡的缺陷。
- EN: Completely eliminated window resize layout shaking and jittering (especially during vertical resizes) by removing the state-bound `viewportHeight` property and its heavy `ResizeObserver` hook. Replaced with highly efficient, zero-cost dynamic clientHeight resolution on the fly.
- ZH: 彻底消除了缩放窗口（尤其是竖向缩放）时主网格出现的抖动和卡顿，精简并移除了与 React 响应式 State 绑定的 `viewportHeight` 状态及其高频执行的 `ResizeObserver` 钩子，全面改为高性能、零开销的按需 DOM 动态宽高检索逻辑。
- EN: Fixed the layout race condition where horizontal scrollbar memory and auto-focus failed to scroll to the far right (like Friday or Saturday) due to browser layout clamping. Implemented a robust multi-stage clamping-safe scroll resolution system (Immediate Sync -> requestAnimationFrame -> 60ms Timeout) with dynamic offset evaluation.
- ZH: 修复了视图切换或挂载时，由于浏览器尚未撑开 scrollWidth 导致横向滚动条记忆与自动聚焦“今天”被截断（Clamping）、进而无法顺利滚到最右侧（如周五、周六列）的渲染时序竞争缺陷。设计并升级为包含“同步瞬时直达 -> requestAnimationFrame 帧前对齐 -> 60ms 最终兜底锁定”的多阶段防夹取定位算法，并在每一阶段执行动态 DOM 偏移量重捕获。
