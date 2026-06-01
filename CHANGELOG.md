# Changelog

All notable changes to this project will be documented in this file.

本文件记录项目的重要变更。

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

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

- EN: Removed built-in demo schedules, demo flashcards, demo whiteboard items, and default routine task seeds so validation starts from real notebook data only.
- ZH: 移除内置演示日程、演示闪卡、演示白板项和默认任务池种子，确保验收从真实 notebook 数据开始。
- EN: Excluded the bundled `notebook/computer_network.md` sample from notebook scans and sanitized legacy routine-task cache entries by both id and title.
- ZH: 将仓库自带的 `notebook/computer_network.md` 示例排除出 notebook 扫描，并同时按 id 与标题净化旧任务池缓存。

### Fixed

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
