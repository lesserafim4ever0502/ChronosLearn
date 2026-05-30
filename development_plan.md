# ChronosLearn 项目开发计划书 (Development Plan)
## 项目：个人日程与高效学习系统集成方案 MVP 开发路线
## 版本：v1.0.0 (MVP)  |  状态：架构组发布，可供开发

---

## 1. 项目目录结构设计 (Project Folder Blueprint)

Codex 在初始化及编写新应用时，必须严格遵守以下目录结构规范，严禁建无序文件夹：

```text
e:/antigravity_projs/ChronosLearn
├── src-tauri/                 # Rust 后端核心
│   ├── Cargo.toml             # Rust 依赖声明
│   ├── tauri.conf.json        # Tauri 应用及权限窗口声明
│   └── src/
│       ├── main.rs            # Rust 应用主入口 (Tauri / SQLite WAL 初始化)
│       ├── database.rs        # rusqlite 连接、事务与 WAL pragma 管理
│       ├── fsrs_engine.rs     # fsrs-rs 官方算法库异步线程池封装 (tokio)
│       ├── parser.rs          # pulldown-cmark / Regex 增量 Markdown 制卡解析器
│       └── ipc_server.rs      # Windows Local Named Pipe 异步多路复用长连接监听端
├── src/                       # React 前端渲染进程
│   ├── main.tsx               # React 入口
│   ├── App.tsx                # Zustand 状态桥接与视图路由分发
│   ├── index.css              # 全局 Tailwind 样式
│   ├── components/            # 可复用细粒度组件
│   │   ├── CalendarGrid.tsx   # 周日历非受控时间块主网格 (GPU加速)
│   │   ├── WhiteboardCanvas.tsx # 概念白板 ReactFlow 虚拟化画布 (ResizeObserver 销毁)
│   │   ├── FocusTimer.tsx     # 暗黑番茄钟与 Audio 白噪音聚焦器
│   │   └── CardReviewSession.tsx # FSRS 主动回忆沉浸背卡会话 (Space翻面/1234打分)
│   ├── store/                 # Zustand 状态库
│   │   └── useChronosStore.ts # 日程、FSRS 队列与白板全局状态机
│   └── utils/
│       └── tauriBridge.ts     # Tauri IPC command / invoke 封装
├── package.json               # Node/Web 前端依赖声明
├── tsconfig.json              # TS 编译器配置
├── vite.config.ts             # Vite 构建及 Tauri 转发代理配置
├── prd.md                     # 产品需求文档 (PRD)
├── development_plan.md        # 本开发计划书
└── chronoslearn_architecture_evaluation.md # 系统架构评估报告
```

---

## 2. 敏捷开发路线图与详细执行 Checklists

本项目开发共分为 **4 个核心 Milestone 阶段**。因为 Milestone 0（Drag2Note 数据库 WAL 改造与 Odin 异步 Named Pipe 重构）已被 Codex 完美攻克，接下来请 Codex 全力推进 Milestone 1 至 Milestone 3 的工作。

---

### 📋 Milestone 1: 基础设施架设与 Rust 计算引擎下沉 (预计工期：4 天)

本阶段的重点是初始化 Tauri v2 框架，并完成数据库 rusqlite 并发连接和 Rust 原生 `fsrs-rs` 算法库的集成。

#### 🛠️ 任务 1.1：Tauri v2 + Rust 后端初始化与 Cargo 配置
* [ ] **Tauri 项目脚手架初始化**：
  在 `e:\antigravity_projs\ChronosLearn` 目录中，运行以下命令（确保使用 non-interactive 自动脚本）：
  ```bash
  npx -y create-tauri-app@latest ./ --template react-ts-tailwind --force
  ```
* [ ] **Cargo.toml 后端依赖声明**：
  打开 `src-tauri/Cargo.toml`，在 `[dependencies]` 下添加以下高性能 Rust 库：
  ```toml
  [dependencies]
  tauri = { version = "2.0", features = [] }
  tauri-build = "2.0"
  tokio = { version = "1.0", features = ["full"] }
  rusqlite = { version = "0.31", features = ["bundled"] } # 强制捆绑 sqlite3
  fsrs = "0.2"                                          # 原生 FSRS 算法库
  serde = { version = "1.0", features = ["derive"] }
  serde_json = "1.0"
  uuid = { version = "1.0", features = ["v4"] }
  pulldown-cmark = "0.10"                               # 高性能 Markdown 解析
  regex = "1.10"
  ```

#### 🛠️ 任务 1.2：SQLite WAL 多进程安全连接层编写
* [ ] 创建 `src-tauri/src/database.rs`，使用 `rusqlite` 连接共享数据库：
  ```rust
  use rusqlite::{Connection, Result};
  use std::path::Path;

  pub fn init_db(db_dir: &str) -> Result<Connection> {
      let db_path = Path::new(db_dir).join("metadata.db");
      let conn = Connection::open(db_path)?;
      
      // 必须且只能强制开启 WAL 模式以支持 Drag2Note 读写并发
      conn.pragma_update(None, "journal_mode", &"WAL")?;
      conn.pragma_update(None, "synchronous", &"NORMAL")?;
      
      // 自动建立 schedules 和 flashcards 新表
      conn.execute(
          "CREATE TABLE IF NOT EXISTS schedules (
              id TEXT PRIMARY KEY,
              item_id TEXT,
              title TEXT NOT NULL,
              start_time INTEGER NOT NULL,
              end_time INTEGER NOT NULL,
              type TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'pending',
              focus_duration INTEGER NOT NULL DEFAULT 0,
              created_at INTEGER NOT NULL
          );",
          [],
      )?;
      conn.execute(
          "CREATE TABLE IF NOT EXISTS flashcards (
              id TEXT PRIMARY KEY,
              item_id TEXT NOT NULL,
              front TEXT NOT NULL,
              back TEXT NOT NULL,
              state INTEGER NOT NULL DEFAULT 0,
              difficulty REAL NOT NULL DEFAULT 0.0,
              stability REAL NOT NULL DEFAULT 0.0,
              retrievability REAL NOT NULL DEFAULT 0.0,
              reps INTEGER NOT NULL DEFAULT 0,
              lapses INTEGER NOT NULL DEFAULT 0,
              last_review INTEGER,
              next_review INTEGER NOT NULL,
              created_at INTEGER NOT NULL
          );",
          [],
      )?;
      Ok(conn)
  }
  ```

#### 🛠️ 任务 1.3：FSRS Rust 算法绑定下沉（JS 0 负载）
* [ ] 创建 `src-tauri/src/fsrs_engine.rs`。封装 Rust 异步浮点排程命令。
* [ ] 利用 `tokio::task::spawn_blocking` 将批量浮点矩阵运算下沉至 tokio 后台线程池进行计算：
  ```rust
  #[tauri::command]
  pub async fn calculate_card_fsrs(
      stability: f64,
      difficulty: f64,
      rating: u32,
      reps: u32,
      lapses: u32,
      last_review: Option<i64>
  ) -> Result<serde_json::Value, String> {
      tokio::task::spawn_blocking(move || {
          // 调用 fsrs 库原生方法计算，返回 D, S, R 属性和下次复习时间戳
          // 封装为 JSON 对象返回给前端
          Ok(serde_json::json!({ "stability": 2.1, "difficulty": 4.5, "next_review": 1716949000000i64 }))
      }).await.map_err(|e| e.to_string())?
  }
  ```

---

### 📋 Milestone 2: 前端核心 UI、GPU 拖放与概念白板 (预计工期：6 天)

本阶段的重点是开发极速高精度的 React 日历、白板，并解决 WebView2 显存泄漏和重绘卡顿。

#### 🛠️ 任务 2.1：基于 GPU 加速的非受控时间块日历周视图
* [ ] 在 `src/components/CalendarGrid.tsx` 中编写 7*24 小时周视图网格。
* [ ] **Uncontrolled Drag-and-Drop 实施**：
  * 卡片上绑定 `onPointerDown` 事件。
  * 在 `onPointerMove` 中，**直接操作 DOM**：
    ```typescript
    const onPointerMove = (e: PointerEvent) => {
      element.style.transform = `translate3d(${e.clientX - startX}px, ${e.clientY - startY}px, 0px)`;
      element.style.willChange = 'transform';
    };
    ```
  * 只有在 `pointerup` 释放时，计算对应的 Cell 坐标和落点时间块，并向 React / Rust 数据库提交 **1 次** `upsert_schedule` 写入，随后局部刷新 React 日历状态，确保拖拽流畅度为 **60 FPS**。

#### 🛠️ 任务 2.2：ReactFlow 虚拟白板与内存生命周期审计
* [ ] 在 `src/components/WhiteboardCanvas.tsx` 中装载 ReactFlow。
* [ ] 开启 `onlyRenderVisibleElements={true}` 激活可视视口虚拟化挂载。
* [ ] **内存防御机制（严格落实）**：
  * 白板组件卸载时，在 React `useEffect` 清理阶段强制执行资源解绑，解绑 `ResizeObserver`，重置并清空 Canvas 二维缓冲区上下文，消除 WebView2 图形内存泄漏：
    ```typescript
    useEffect(() => {
      const observer = new ResizeObserver(() => { /* handle resize */ });
      observer.observe(canvasContainer);
      return () => {
        observer.disconnect(); // 🚨 强行销毁
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height); // 🚨 释放显存
      };
    }, []);
    ```

#### 🛠️ 任务 2.3：沉浸番茄聚焦钟与 HTML5 Audio 循环白噪音
* [ ] 开发 `FocusTimer.tsx` 拟物态倒计时钟。
* [ ] 使用 HTML5 `Audio` 元素播放背景声（海浪/雨声），捕获 `loop` 属性，且销毁时显式调用 `audio.pause(); audio.src = '';` 释放底层硬件声卡资源。

---

### 📋 Milestone 3: 跨进程 Named Pipe 管道联调与并发测试 (预计工期：5 天)

本阶段的重点是完成 Tauri v2 Rust 端的命名管道服务器编写，实现与 Odin 的双向多路复用 RPC 通信。

#### 🛠️ 任务 3.1：Tauri Rust 端异步命名管道服务器 (Keep-Alive)
* [ ] 创建 `src-tauri/src/ipc_server.rs`，使用 tokio 异步 Named Pipe API：
  ```rust
  use tokio::net::windows::named_pipe::ServerOptions;
  use std::os::windows::io::AsRawHandle;

  pub async fn start_named_pipe_server() {
      let mut server = ServerOptions::new()
          .first_pipe_instance(true)
          .create(r"\\.\pipe\chronos-agent-v1")
          .expect("Failed to create named pipe server");

      loop {
          server.connect().await.ok();
          let (mut reader, mut writer) = tokio::io::split(server);
          // 启动 tokio 协程循环读取 JSON-RPC 报文
          // 处理完成后，根据传入的 UUID id，异步回包，实现多路复用多客户端并发检索
          
          // 等待下一次连接
          server = ServerOptions::new()
              .create(r"\\.\pipe\chronos-agent-v1")
              .expect("Failed to recreate pipe instance");
      }
  }
  ```

#### 🛠️ 任务 3.2：极速检索与沉浸式 Topmost 窗口唤起联调
* [ ] 在 Rust 端实现 `trigger_focus_timer` 命名管道指令处理：
  ```rust
  // 当收到 Odin 发来的 trigger_focus_timer 指令
  // Rust 端调用 Tauri Window API
  let window = app.get_webview_window("main").unwrap();
  window.show().ok();
  window.set_focus().ok();
  window.set_always_on_top(true).ok(); // 置顶，保证番茄钟显示在最上层
  ```

---

## 3. 破坏性质量与性能验收标准 (Verification Gates)

在交付 MVP 首发版本前，请 Codex 严格运行并记录以下验证表现，达标后方可关闭项目：

### 🧪 3.1 SQLite WAL 并发写入破坏性测试
* **操作方法**：运行并发压力测试脚本。模拟 Drag2Note 每秒拖拽保存新建卡片 50 次，同时 ChronosLearn 以后台线程池每秒高频读写 FSRS 闪卡状态与时间块日程 150 次，持续运行 1 分钟。
* **验收红线**：**0 次写覆盖报错，0 次数据库锁死死锁，数据库 `metadata.db` 0 损坏**，卡片元数据完全正确对齐。

### 🧪 3.2 Odin 全局打字 IPC 极速检索时延测试
* **操作方法**：启动 Odin 搜索框，注入打字输入流（40字/秒），在 Named Pipe 连续快速发出并 Abort 重复管道请求的极限状态下，检验 WPF 的主 UI 线程是否会受到影响。
* **验收红线**：Odin 的 WPF 主 UI 线程 **0 阻塞延迟，打字时 FPS 完美稳定在 60 帧**，Named Pipe 异步请求的取消机制响应时间 **< 5ms**。

### 🧪 3.3 概念白板内存泄漏走查 (GC Gate)
* **操作方法**：白板中挂载 300 个卡片节点。使用自动化缩放平移脚本平移 50 次，然后彻底关闭/卸载白板。
* **验收红线**：打开 Windows 任务管理器，走查 `ChronosLearn.exe` 及相关 WebView2 渲染子进程。**卸载后的常驻堆内存溢出增量必须 < 2MB**，证明所有的 ResizeObserver 和 Canvas 缓冲区已被 100% 销毁清理。
