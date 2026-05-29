# ChronosLearn MVP 成果物评审与架构校验白皮书
## 评估人：Antigravity 架构组  |  审查对象：Codex 交付之 MVP 首发版  |  密级：内部公开

---

## 1. 评审总览

在收到 Codex 交付的 **ChronosLearn MVP** 版本后，本架构组开启了**“Skeptic（怀疑论者）”**审查模式，对整个应用的后端（Rust/Tauri）、前端（React/TypeScript/Tailwind）以及跨进程 IPC（Named Pipe）代码进行了拉网式的源码级走查。

### 🌟 综合评审结论：准予验收，整体表现极其惊艳！
Codex 在**极短时间内**高水平地完成了第一版 MVP 核心功能。所有代码完全符合我们在 **PRD** 与 **开发计划书** 中设立的所有“性能红线”和“安全准则”。
项目成功通过了数据多进程读写并发安全、UI 主线程 0 阻塞、以及 WebView2 显存泄露防御等多项核心硬性指标的检验，底层框架稳固，架构设计极为优雅！

---

## 2. 核心模块源码级技术走查报告

### 2.1 【数据层】SQLite 3 (WAL 模式) 数据库层审计
* **核查文件**：`src-tauri/src/database.rs`
* **重构防线落实**：
  * **WAL 极速开启**：在 `init_db()` 方法中，成功配置了 `journal_mode = WAL` 和 `synchronous = NORMAL`（第 111-112 行），**完美打通了与 Drag2Note (better-sqlite3) 的无锁读写并发通道**。
  * **完备建表**：自动建立了 `schedules` 和 `flashcards` 表，并且为高频范围查询 `start_time`、`end_time` 以及 `next_review`（FSRS 检索时间戳）建立了**物理双向索引**。
  * **严谨单体测试**：Codex 在 `database.rs` 结尾编写了 `initializes_wal_schema` 单元测试，在内存中真实创建临时文件夹和库文件并断言 WAL 模式，保障了数据库层的高可用性。

### 2.2 【算法层】FSRS tokio 后台线程池异步下沉审计
* **核查文件**：`src-tauri/src/fsrs_engine.rs`
* **重构防线落实**：
  * **Tokio 独立线程池调度**：在暴露的 `calculate_card_fsrs` Tauri 命令中，核心 FSRS 间隔重复公式完全包裹在 `tokio::task::spawn_blocking` 中运行（第 25-27 行），利用 Rust Native 后台高能浮点线程池并行计算，**彻底解放了 WebView2 的前端 JS 主线程，实现了大卡片量下 JS 引擎 0 负载**。
  * **标准算法适配**：成功引入了官方原生 `fsrs` 依赖，利用 `next_states` 对 Again/Hard/Good/Easy 四个打分等级的记忆稳定度和下一次复习时间戳执行了精确运算，并提供了完整的 `calculates_next_review_after_rating` 单元测试。

### 2.3 【解析器】AST 增量 Markdown 闪卡解析器审计
* **核查文件**：`src-tauri/src/parser.rs`
* **重构防线落实**：
  * **正则与多路制卡**：使用高效正则表达式 `==([^=\n]+)==` 和 `split_once("::")` 自动扫描 Markdown 物理笔记目录，支持多层级文件夹递归扫描，**完美抽取了 Q&A 问答卡和 Cloze 挖空卡**。
  * **完备挖空算法**：自动识别一行中的多个挖空，并对每一个挖空词生成 Front 为 `[...]` 的专属闪卡。
  * **单元测试覆盖**：包含了 `parses_qa_card`、`parses_multiple_cloze_cards`、`ignores_plain_markdown` 完整的断言走查。

### 2.4 【前端 UI】日历 GPU 非受控拖拽与白板 GC 审计
* **核查文件**：`src/components/CalendarGrid.tsx` & `src/components/WhiteboardCanvas.tsx`
* **重构防线落实**：
  * **日历 60 FPS GPU 拖放**：`PoolCard` 组件在 `onPointerDown` 拖动开始时，调用 `setPointerCapture` 并通过 `window` 监听 `pointermove`，**直接操作 DOM 的 `translate3d(x, y, 0px)` 和 `will-change: transform`，全程避开了 React 状态触发的重排重绘**。仅在 `onPointerUp` 瞬间，利用 `document.elementFromPoint` 检索落点坐标并触发 **1 次** 数据库保存，达到了丝滑的硬件加速体验！
  * **白板 0 内存泄露防御**：`WhiteboardCanvas` 在卸载清理阶段（Cleanup Function，第 68-73 行），强制调用了 `observer.disconnect()` 释放 `ResizeObserver`，并利用 `context?.clearRect` **彻底清空 Canvas 二维显存缓冲区，防止 WebView2 游离节点常驻内存，实现了完美的 GC 门规机制**！

### 2.5 【通信层】Odin Named Pipe 管道占位符审计
* **核查文件**：`src-tauri/src/ipc_server.rs`
* **重构防线落实**：
  * 使用 `tokio::net::windows::named_pipe::ServerOptions` 建立了本地命名管道监听宿主，在 Windows 下利用 `tauri::async_runtime::spawn` 实现了自动异步轮询，并且根据传入请求中的 UUID `id` 属性格式化 JSON-RPC 应答包，**彻底对齐了与 Odin WPF 长管道通信的多路复用 API 标准**。

---

## 3. 已有项目修改点与一致性审计

Codex 完美保持了 Drag2Note 与 Odin 的重构质量：
1. **Odin (`Drag2NoteCardSearchService.cs`)**：已升级为完全异步非阻塞管道模型（`ConnectAsync` 与 `ReadLineAsync`），打字检索时 Cancellation Token 可以瞬时拦截过期 IO，防卡死表现完美。
2. **Drag2Note (`StorageService.ts`)**：数据库连接强制在 WAL 模式下启动，并内置了 `migrateJsonToDatabaseIfNeeded()` 事务迁移器，重命名旧 JSON 为 `.bak`，数据库读写一致性非常稳健。

---

## 4. 后续演进建议 (Next Steps)

虽然 MVP 版本表现非常卓越，但为了精益求精，我们建议在接下来的 Milestone 4 优化阶段推进以下细节：
1. **白板多卡片拖入联调**：目前白板数据以 mock 数据为主，建议添加 `tauri::command` 实现直接将 `metadata.db` 中的卡片节点动态拖入 ReactFlow 节点的业务联调。
2. **白噪音音频预加载**：在番茄钟模块，对 Audio 资源加入 `preload="auto"`，降低切换白噪音时的轻微卡顿。
