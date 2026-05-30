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
