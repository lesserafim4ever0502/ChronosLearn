# Changelog

All notable changes to this project will be documented in this file.

本文件记录项目的重要变更。

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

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
- EN: Added a real FSRS review pipeline with Markdown card sync, due flashcard queries, review rating updates, and project planning docs under version control.
- ZH: 新增真实 FSRS 复习链路，支持 Markdown 制卡同步、待复习闪卡查询、复习打分更新，并将项目规划文档纳入版本控制范围。

### Changed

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
- EN: Replaced the sample active-recall card with a due flashcard queue and temporary Markdown root sync control.
- ZH: 将主动回忆样例卡替换为真实待复习队列，并提供临时 Markdown 根目录同步控件。
- EN: Added current day columns and headers highlight in all calendar views for visual excellence.
- ZH: 在三种日历视图（单日、工作周、整周）中均添加了精致而醒目的当日列及表头高亮指示。

### Fixed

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
- EN: Fixed the fatal crash where ModeButton was used in CalendarGrid.tsx but undefined due to template mismatch.
- ZH: 修复 CalendarGrid.tsx 中因模板拼接失误导致 ModeButton 使用时未定义的致命运行时崩溃。
- EN: Fixed header text alignment and overflow in '时间刻度' axis header cell by renaming it to '时刻' and aligning it to center.
- ZH: 将时间轴表头汉字精炼为“时刻”并完全居中对齐，留白更清透雅致，彻底消除了折行局促感。
# Changelog

All notable changes to this project will be documented in this file.

本文件记录项目的重要变更。

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- EN: Resolved strict TypeScript compilation errors across the project: fixed ReactFlow generic states in `WhiteboardCanvas.tsx`, commented out unused `NavButton` in `App.tsx`, and commented out unused `needsPopover` in `CalendarGrid.tsx`.
- ZH: 彻底解决全站严格 TypeScript 编译错误：修复了 `WhiteboardCanvas.tsx` 中 ReactFlow 节点/边状态的泛型类型推导错误，注释掉了 `App.tsx` 中未使用的旧 `NavButton` 组件，以及 `CalendarGrid.tsx` 中未使用的 `needsPopover` 变量。
- EN: Fixed scrollbar hiding in WebView2/Chromium by splitting webkit scrollbar rules into specific `:horizontal` and `:vertical` pseudo-elements.
- ZH: 完美解决 WebView2/Chromium 引擎下的滚动条隐藏问题：将 `.hide-horizontal-scrollbar` 的滚动条伪类拆分为精准的 `:horizontal` 与 `:vertical` 定向选择器，并修改行内样式以支持标准 class 类选择器，确保横向滚动条 100% 物理消除。

- EN: Optimized the left sidebar tabs layout with a 1px delicate border, `gap-1` button spacing, and `shadow-sm` physical depth shadows, resolving page-tabs squeeze bugs.
- ZH: 优化左侧栏页签设计，增加 1px 微渐变精致边框、`gap-1` 按钮间距与卡片 `shadow-sm` 物理质感阴影，极大缓解挤压视觉。
- EN: Reworked the TaskPool layout into a vertical Flex structure, locking the task input form strictly to the top of the sidebar, immune to card-list vertical scrolling.
- ZH: 重构日常任务池为垂直 Flex 堆叠布局，将 `form` 任务输入框永久性置顶固定，不受任务列表垂直滚动影响。
- EN: Removed the `ScheduleHoverPopover` hover popups entirely from `ScheduleBlock` to restore a clean, minimalist calendar workspace.
- ZH: 彻底去除日程卡片的 `ScheduleHoverPopover` 悬浮气泡，还原最纯净的日历网格面板。
- EN: Redesigned the task pool `PoolCard` sizing and interactions to match `ScheduleBlock`: tightened padding to `px-2.5 py-1.5`, removed hover action buttons, and mapped double-click to inline renaming and right-click context menu to `CustomConfirmModal` deletes.
- ZH: 将任务池卡片的外观 Padding 缩紧为 `px-2.5 py-1.5`，完美对齐日程卡片的视觉质感；移除 Hover 时浮现的 Edit/Delete 按钮组，通过双击触发行内编辑、右键 ContextMenu 唤起删除弹窗完成交互逻辑一致性对齐。
- EN: Integrated a lightweight, zero-dependency **FLIP (First, Last, Invert, Play)** reordering animation algorithm inside `TaskPool`, making card shifts and inserts slide smoothly.
- ZH: 集成了无额外依赖的 **FLIP (First, Last, Invert, Play)** 算法物理重排动画，卡片在重排、增删时以指数级减速贝塞尔曲线丝滑滑行。
- EN: Configured `overflow-y: overlay` and padding-right locking buffers for all sidebar scrollables, preserving 100% of card width and preventing reflow flicker on scrollbar toggles.
- ZH: 为所有垂直滚动容器配置 `overflow-y: overlay` 机制，配合 `padding-right` 缓冲锁定，从根本上锁死卡片物理宽度，使得滚动条浮现时 100% 拒绝内容闪烁或折行。

- EN: Added direct delete button for task pool items, task pool live reordering via drag-and-drop, and a sidebar "Archive" tab with archived completed history list.
- ZH: 新增任务池卡片直接删除按钮、通过拖动卡片在任务池内进行上下自由重排，以及左侧侧边栏“归档”历史页签（支持永久沉淀并展示带删除线的已完成任务）。
- EN: Integrated LocalStorage persistence for both routineTasks and archivedTasks to survive page refreshes.
- ZH: 为日常任务池与已归档历史集成了 LocalStorage 本地持久化，确保页面刷新数据不丢失。

### Changed

- EN: Redesigned full-app layout from "double sidebars" to a modern "horizontal top navbar + single sidebar" workspace, recovering 256px width for calendar grid columns and full width for whiteboard/review canvas.
- ZH: 重构全站排版布局，下线拥挤扁平的“双侧边栏”布局，升级为“极简顶部水平导航栏 + 左侧单任务栏”的现代桌面黄金工作台架构。为日历时间日历横向拓宽了足足 256px 的纯净空间，白板与复习模式获得 100% 满屏空间。
- EN: Redesigned SQLite WAL database indicators on top header using a custom animated green hover status badge that reveals a highly detailed layout description panel.
- ZH: 顶部导航栏右侧重构 SQLite WAL 指示器。采用动态呼吸绿点的小巧精致徽章设计，鼠标悬浮时可平滑滑出高级绝对定位数据库参数描述面板，将生硬的技术日志转化为高大上的交互细节。
- EN: Refactored task pool and folder drag-and-drop using a Ghost Clone appended to document.body, completely resolving horizontal scrollbar overflow bugs and nested scrollbars.
- ZH: 使用挂载于 body 的固定定位幽灵克隆节点（Ghost Clone）重构了任务池卡片与笔记本大纲的拖拽机制，彻底屏蔽了嵌套滚动条，100% 根治了输入框下方闪烁/弹出横向滚动条的布局 Bug。
- EN: Redesigned schedule deletion logic: completed schedules prompt for archiving, while pending schedules return to the task pool automatically.
- ZH: 重新设计了日程卡片的删除流转逻辑。已完成日程（completed）删除时进入归档，未完成日程（pending）删除时自动退回日常任务池。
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
- EN: Added a real FSRS review pipeline with Markdown card sync, due flashcard queries, review rating updates, and project planning docs under version control.
- ZH: 新增真实 FSRS 复习链路，支持 Markdown 制卡同步、待复习闪卡查询、复习打分更新，并将项目规划文档纳入版本控制范围。

### Changed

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
- EN: Replaced the sample active-recall card with a due flashcard queue and temporary Markdown root sync control.
- ZH: 将主动回忆样例卡替换为真实待复习队列，并提供临时 Markdown 根目录同步控件。
- EN: Added current day columns and headers highlight in all calendar views for visual excellence.
- ZH: 在三种日历视图（单日、工作周、整周）中均添加了精致而醒目的当日列及表头高亮指示。
- EN: Optimized half-hour compact cards in week view to dynamically adjust spacing and hide redundant time text/icon based on real pixel width, ensuring maximum reading space for title.
- ZH: 优化周视图中半小时紧凑卡片的排版，根据 ResizeObserver 采集的实际像素宽度动态隐藏冗余的时间段和闹钟图标，为日程标题释放最大化阅读留白，彻底解决标题显示为省略号（...）的问题。
- EN: Removed the Work Week calendar mode, keeping only the highly refined Day and full Week modes.
- ZH: 下线了“工作周”日历模式，仅保留精心雕琢的“单日”与“整周”两种主流视图。
- EN: Implemented auto-centering scrolling to guarantee Today's column is always visible when the window shrinks or resizes.
- ZH: 新增了视口自动居中滚动监听，在窗口缩放、视口变窄或切换视图时，时刻将“今天”所在列置于屏幕可视区域的中央。
- EN: Completely reworked week-view cards to hide all time slot texts, giving titles maximum space, resolving the parallel task empty-block issue, and enabling hover popovers for all week-view cards.
- ZH: 彻底重构了整周视图下的卡片，全面隐藏具体起止时间字段以争取最大空间，不仅完美解决了并列重叠任务显示为空白长条的问题（仍可正常截断展示标题或 Emoji），还为整周视图的所有卡片启用了悬停详情气泡。
- EN: Implemented height-adaptive layouts for week-view cards, retaining single-line centered blocks for 30-min cards and enabling dynamic multi-line text wrapping for taller cards based on their physical height.
- ZH: 实现了周视图日程卡片的高度自适应排版。半小时（30分钟）短日程保持清爽的单行垂直居中；而一小时或更长的日程卡片改为顶部对齐，并支持根据卡片高度自动折行（最高折行展示 5 行标题内容），彻底优化了大日程卡片的视觉纵深感与字数读取。
- EN: Completely removed the Alarm Clock icon from week-view cards for cleaner visual spacing and maximum reading width.
- ZH: 在整周视图的卡片中完全移除了闹钟图标，大幅提升了排版的视觉纯净度并为标题文字让出最宽的阅读面积。
- EN: Removed the browser-native 'title' hover tooltip attribute on schedule block buttons, keeping only the premium custom popover.
- ZH: 彻底移除了日程块按钮上 HTML 原生的 `title` 悬停提示属性，彻底消除了浏览器在悬停时强行弹出的黑字白框原生气泡，使交互对齐于定制的主动悬停浮层气泡。
- EN: Refactored scrollToToday to support instant auto-scroll behavior for continuous resize events, keeping Today mathematically centered in real-time, and removed the manual focus shortcut button.
- ZH: 重构了 `scrollToToday` 定位算法以支持 `instant` 瞬时帧同步滚动，并在窗口缩放 resize 监听中强制开启。这使得手动拉伸收缩窗口时，“今天”列能以物理级零延迟瞬间锁定在屏幕正中央，彻底消除了 smooth 动画堆积产生的粘滞卡顿与错位，并移除了手动“回到今天”按钮，实现 100% 全自动视口追踪。
- EN: Upgraded card layout transitions from bouncy jelly overshoots to a premium ease-out-exponential curve (cubic-bezier(0.16, 1, 0.3, 1)), ensuring zero boundary crossing and harmonious width-height transformations.
- ZH: 将所有卡片的位置、尺寸及拖拽落位过渡动画重写为极其高端的 `cubic-bezier(0.16, 1, 0.3, 1)`（Ease-Out-Exponential，指数级减速）曲线。彻底移除了由于果冻过冲（Control Point 1.56）导致的日程块强行越界、冲出分栏的视觉晃动，在保证极高响应弹性的同时实现 0 越界，与尺寸缩放完美同步。
- EN: Implemented a DOM layout-settlement check (offsetLeft === 0) inside scrollToToday, preventing scroll calculation races during rapid Day-to-Week transitions.
- ZH: 在 `scrollToToday` 中加入了 DOM 物理布局落盘校验（防范 `offsetLeft === 0` 这一代表排版未就绪的瞬时状态），并扩充了级联梯队延时。这彻底克服了在快速切换“单日”与“整周”视图的过程中，由于浏览器重排重绘延迟导致的自动聚焦失效，确保 100% 定位成功。
- EN: Synchronized the top scrollbar helper wrapper height in both Day and Week views, preventing vertical calendar shifts and enabling pure horizontal sliding transitions.
- ZH: 同步了“单日”和“整周”视图中顶部虚拟滚动条占位槽的物理高度与外边距。使整个日历网格在两种视图下的垂直绝对高度保持完全一致，彻底消除了视图切换时发生的 24px 上下纵向跳动，从而实现完美的纯横向平滑滑动过渡。

### Fixed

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
- EN: Fixed the fatal crash where ModeButton was used in CalendarGrid.tsx but undefined due to template mismatch.
- ZH: 修复 CalendarGrid.tsx 中因模板拼接失误导致 ModeButton 使用时未定义的致命运行时崩溃。
- EN: Fixed header text alignment and overflow in '时间刻度' axis header cell by renaming it to '时刻' and aligning it to center.
- ZH: 将时间轴表头汉字精炼为“时刻”并完全居中对齐，留白更清透雅致，彻底消除了折行局促感。
- EN: Optimized layout spacing and visibility for short (30-min) schedule blocks to prevent text cropping.
- ZH: 优化半小时（30分钟）短日程卡片的排版，高度过矮时自动隐藏第二行时间范围，并采用弹性垂直居中，完美防止文字溢出和边框截断。
- EN: Renamed all mechanical '物理删除' prompts to user-friendly '删除'.
- ZH: 将界面所有生硬的“物理删除”交互文案统一修改为亲切自然的“删除”。
- EN: Implemented high-performance zero-delay DOM attribute adjustments to instantly hide time text and center block elements during manual dragging resizing.
- ZH: 实现了高性能、零延迟的 DOM 级属性实时调节，在鼠标拖拽改变日程块大小的过程中实时隐藏时间文本并居中对齐，无需等待鼠标松开即可立刻进入流畅的窄卡片紧凑排版。
- EN: Fixed the brief horizontal scrollbar flashing during task pool item dragging by trace-toggling all scroll-inducing parent containers' overflow styles to visible.
- ZH: 深度修复拖拽任务卡片时，因多层嵌套的滚动容器（包括侧边栏以及卡片列表包裹层）发生溢出而在底部产生并闪烁横向滚动条的布局缺陷，改用遍历父链动态切换溢出可见的降维打击解决方案，彻底屏蔽任何滚动条。
- EN: Removed the flashing dynamic effect from the '今天' badge to maintain a clean and distraction-free learning interface.
- ZH: 去除了“今天”高亮微徽章的脉冲闪烁动画效果，使其保持沉稳静态的精美呈现，打造更专注、防分心的工作台界面。
- EN: Redesigned the mechanical calendar timeline into a premium, clockwork physical tick ruler with subtle emojis (🌅☀️🌇🌙) for nature-focused aesthetics.
- ZH: 将单调机械的时间轴标尺重构为极具工业机械与物理指针质感的精工时标尺，主次数字分明，并增添了带有清晨、正午、黄昏和深夜的生活美学路标，充满自然温度。
