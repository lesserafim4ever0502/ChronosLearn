# ChronosLearn 个人效能生态系统实施方案

本实施方案旨在对 ChronosLearn 系统（Tauri v2 + React）进行基础脚手架架设，并对已有的 **Drag2Note**（存储层升级为 SQLite WAL）与 **Odin**（通信层升级为异步多路复用长连接）进行高性能重构，消除并发冲突与 UI 同步阻塞死锁。

## User Review Required

> [!IMPORTANT]
> ### ⚠️ 核心架构变动说明
> 1. **数据库迁移**：Drag2Note 将彻底废弃平铺文本式的 `metadata.json`，改用 WAL 模式的单物理文件数据库 `metadata.db` (SQLite 3)。我们会内置自动无损数据迁移器，在程序启动时无感迁移您的旧数据。
> 2. **异步管道通信**：Odin 的 `Drag2NoteCardSearchService.cs` 将彻底异步化，不再在 UI 主线程进行任何 Named Pipe 连接和同步读取，保证搜索框打字 0 卡顿。
> 3. **FSRS 算法集成**：ChronosLearn 会利用 Rust 的原生计算优势，使用 Rust `fsrs-rs` 驱动异步浮点排程运算，完全解放 JS 单线程，防止闪卡数据量大时锁死 UI。

---

## Open Questions

> [!TIP]
> ### ❓ 实施过程开放决策
> 1. **关于多台设备同步需求**：
>    目前本系统设计为 100% 本地优先（LocalStorage + 本地 SQLite + 本地 MD 文件）。您在后续阶段是否考虑将该 SQLite 数据库与 Markdown 笔记目录通过第三方云（如 iCloud, OneDrive, Syncthing）进行多端同步？如果需要，我们将采用更加保守的 SQLite 事务写提交，并在同步冲突时优雅降级。
> 2. **Odin 的管道名称规范**：
>    我们将把 Odin 连接 Drag2Note 的管道重命名为通用的 `\\\\.\\pipe\\drag2note-agent-v1`。新系统 ChronosLearn 的命名管道则为 `\\\\.\\pipe\\chronos-agent-v1`。您对管道的名称定义是否有特定要求？

---

## Proposed Changes

我们将整个系统集成方案分为三个核心组件，依次进行开发与重构：

### 组件 1: Drag2Note 存储层升级 (Node / Electron)

#### [MODIFY] [StorageService.ts](file:///e:/antigravity_projs/Drag2Note/electron/main/services/StorageService.ts)
* 废弃原本的 JSON 覆盖写入，引入 `better-sqlite3`。
* 编写 `migrateJsonToSqlite()` 迁移器。
* 封装事务安全的 `better-sqlite3` 方法，开启 `journal_mode = WAL` 读写并发。

---

### 组件 2: Odin 通信层异步化与防卡死重构 (C# / WPF)

#### [MODIFY] [Drag2NoteCardSearchService.cs](file:///e:/antigravity_projs/Odin/Odin.UI/Services/Drag2NoteCardSearchService.cs)
* 将 Named Pipe 连接和 Line 读取重构为 `ConnectAsync` 和 `ReadLineAsync`。
* 在前端键盘打字搜索触发源中引入 `CancellationToken`，连续输入时瞬时取消上一次未决管道 IO 监听，并集成 `Debounce`。
* 全局维系单一命名管道长连接，利用 JSON-RPC UUID 属性匹配实现内存多路复用结果分发。

---

### 组件 3: ChronosLearn 核心系统搭建 (Rust / Tauri v2 / React)

#### [NEW] [prd.md](file:///C:/Users/ljr13/.gemini/antigravity/brain/ef9778a6-2889-480c-8eb4-7c2121b0a1d3/prd.md)
* 固化并存储完整的 ChronosLearn 产品需求文档。

#### [NEW] [development_plan.md](file:///C:/Users/ljr13/.gemini/antigravity/brain/ef9778a6-2889-480c-8eb4-7c2121b0a1d3/development_plan.md)
* 固化并存储具备极高可操作性的敏捷开发里程碑。

#### [NEW] [Cargo.toml](file:///e:/antigravity_projs/ideas/src-tauri/Cargo.toml)
* 初始化 Tauri v2 Rust 后端依赖包（`tokio`, `rusqlite`, `fsrs`）。

---

## Verification Plan

### Automated Tests & Scripts
1. **并发安全测试脚本 (Node/Rust)**:
   * 编写并发写入压力测试脚本，两个应用进程并发对 `metadata.db` 读写 300 次以上，校验事务排队正确性与 0 数据丢失。
2. **打字延迟检测 (WPF GUI)**:
   * 在 WPF 搜索框中用机械臂事件注入高频输入，打字速度达 40字/秒 且频繁触发 Named Pipe 取消操作，验证主 UI 线程无卡顿，FPS 保持稳定在 60 帧。

### Manual Verification
* 运行性能监视器（Performance Monitor），在概念白板加载 200 个节点并连续缩放平移 50 次后卸载，检查 Tauri webview2 的常驻显存与内存溢出增量小于 2MB。
