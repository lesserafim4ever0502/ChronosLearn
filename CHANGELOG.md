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

### Changed

- EN: Replaced the default Tauri template UI with the ChronosLearn MVP workspace.
- ZH: 将默认 Tauri 模板界面替换为 ChronosLearn MVP 工作台。
- EN: Moved relative SQLite database directories to the OS app data directory to prevent Tauri dev watcher restart loops.
- ZH: 将相对 SQLite 数据库目录解析到系统应用数据目录，避免 Tauri dev watcher 因 WAL 文件变化反复重启。
