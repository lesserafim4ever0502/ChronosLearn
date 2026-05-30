# ChronosLearn 产品需求文档 (PRD)
## 项目：个人日程时间块管理与高效学习系统集成应用
## 版本：v1.0.0 (MVP 阶段)  |  状态：架构组发布，可供开发

---

## 1. 产品愿景与定位

**ChronosLearn** 是一款面向极客、学生 and 知识工作者的**极致轻量、超低延时、数据绝对安全**的可视化日程管理与主动回忆学习系统。

作为“三驾马车”集成生态的核心纽带，它与已完成 SQLite WAL 升级的 **Drag2Note**（轻量拖拽捕获哨所）和已完成异步长连接改造的 **Odin**（全局极速检索中枢）无缝桥接，形成“拖拽捕获 -> 调度内化 -> 全局检索”的高效效能闭环。

---

## 2. 系统集成架构与数据拓扑

本系统为无中心的本地优先架构，数据存储与进程间通信完全在本地进行：

```mermaid
graph TD
    subgraph D2N [1. Drag2Note 收集哨所]
        D2NDrop[鼠标拖拽/截图/灵感捕获] -->|Better-SQLite3 事务| DB[(metadata.db WAL模式)]
        D2NDrop -->|写入物理磁盘| MDDir[(Markdown 笔记文件夹)]
    end

    subgraph CL [2. ChronosLearn 深度大脑 - Tauri v2]
        MDDir -->|Rust Native AST 扫描| ASTParser[AST 语法解析器]
        ASTParser -->|提取 :: & ==挖空==| FSRSEngine[Rust Native FSRS 引擎]
        DB -->|rusqlite 共享连接| FSRSEngine
        
        FSRSEngine -->|计算复习时间| ReviewPool[今日复习池]
        ReviewPool -->|GPU 硬件加速非受控拖放| Calendar[时间块日历周/日视图]
        
        Calendar -->|双击激活时间块| FocusTimer[沉浸式番茄钟/学习会话]
        MDDir -->|可视虚拟化| Whiteboard[概念白板关系网]
    end

    subgraph Od [3. Odin 极速中枢 - WPF C#]
        OdinUI[全局快捷搜索框] -->|Named Pipe 多路复用长连接| PipeServer[Tauri Named Pipe Host]
        PipeServer -->|秒级查询回显| OdinUI
        OdinUI -->|一键回车唤醒| FocusTimer
    end

    style CL fill:#f9f,stroke:#333,stroke-width:4px
```

---

## 3. 技术架构与选型指标

### 3.1 核心技术栈
* **应用外壳**：**Tauri v2**（使用 Rust 替代 Chromium，调用 Windows 10/11 的 WebView2 运行时）。
* **前端框架**：**React 18 + TypeScript + Tailwind CSS + Vite**。
* **状态管理**：**Zustand**（轻量级、无 React Context 重新渲染负担）。
* **持久化元数据**：共享本地单文件 **SQLite 3 (WAL 模式)**，使用 Rust 的 `rusqlite` 与 Drag2Note 的 `better-sqlite3` 并发安全访问。
* **算法引擎**：官方原生 Rust **`fsrs-rs`** 算法库。
* **白板引擎**：**ReactFlow**（带虚拟化渲染）或轻量级 **Canvas/WebGL（tldraw）** 二级降级备用内核。

### 3.2 性能硬性指标 (NFRs)
* **冷启动速度**：双击启动至 UI 首屏渲染完成：**< 150ms**（利用 Tauri v2 预热加载与 Rust 静态编译优势）。
* **闲置内存占用**：常驻后台闲置状态：**< 40MB RAM**。
* **高负载内存**：白板 200+ 卡片缩放平移时：**< 80MB RAM**。
* **打字检索 IPC 时延**：Odin WPF 发起命名管道请求到 ChronosLearn Rust 回包：**< 2ms**。

---

## 4. 共享 SQLite 数据库表结构规范

新系统与 Drag2Note 共同读写同一个 `metadata.db`，表结构必须严格符合以下定义：

### 4.1 核心卡片元数据表 `items`
此表与 Drag2Note 保持完全一致：
```sql
CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,               -- UUID v4
    type TEXT NOT NULL,                 -- 'note' 或 'todo'
    customTitle TEXT,                  -- 卡片标题
    previewText TEXT,                  -- 预览文本
    filePath TEXT UNIQUE,              -- 物理 Markdown 文件相对存储根目录的路径
    tags TEXT,                         -- 以 JSON 字符串数组格式存储，例如 '["tag1", "tag2"]'
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending' 或 'completed'
    createdAt INTEGER NOT NULL,        -- 创建毫秒时间戳
    updatedAt INTEGER NOT NULL,        -- 更新时间戳
    orderIndex INTEGER NOT NULL DEFAULT 0 -- 拖拽排序索引
);
CREATE INDEX IF NOT EXISTS idx_items_type ON items(type);
CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
```

### 4.2 日程日程表 `schedules` (新应用引入)
存储所有的日历日程、Todo 排程和时间块信息：
```sql
CREATE TABLE IF NOT EXISTS schedules (
    id TEXT PRIMARY KEY,               -- UUID v4
    item_id TEXT REFERENCES items(id) ON DELETE SET NULL, -- 关联的卡片 ID，允许为空
    title TEXT NOT NULL,               -- 日程名称
    start_time INTEGER NOT NULL,       -- 日程开始毫秒时间戳
    end_time INTEGER NOT NULL,         -- 日程结束毫秒时间戳
    type TEXT NOT NULL,                 -- 'normal' (普通 Todo 时间块), 'srs_review' (智能复习时间块)
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'completed'
    focus_duration INTEGER NOT NULL DEFAULT 0, -- 累计番茄专注秒数
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_schedules_time ON schedules(start_time, end_time);
```

### 4.3 闪卡复习状态表 `flashcards` (新应用引入)
存储基于 FSRS 算法的单张复习卡片状态，卡片由解析 Markdown 正文中的制卡标记自动生成：
```sql
CREATE TABLE IF NOT EXISTS flashcards (
    id TEXT PRIMARY KEY,               -- 唯一标识，格式：'item_id#card_index'
    item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, -- 关联的原始卡片 ID
    front TEXT NOT NULL,               -- 正面问题/挖空前段
    back TEXT NOT NULL,                -- 背面答案/挖空答案
    state INTEGER NOT NULL DEFAULT 0,  -- FSRS状态：0-New, 1-Learning, 2-Review, 3-Relearning
    difficulty REAL NOT NULL DEFAULT 0.0, -- 难度参数 (D)
    stability REAL NOT NULL DEFAULT 0.0,  -- 稳定参数 (S)
    retrievability REAL NOT NULL DEFAULT 0.0, -- 检索率参数 (R)
    reps INTEGER NOT NULL DEFAULT 0,   -- 历史复习次数
    lapses INTEGER NOT NULL DEFAULT 0, -- 遗忘次数
    last_review INTEGER,               -- 上次复习毫秒时间戳
    next_review INTEGER NOT NULL,      -- 下次复习时间戳（FSRS 计算结果）
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_flashcards_next ON flashcards(next_review);
```

---

## 5. 核心模块需求与交互规范

### 5.1 时间块日程管理模块 (Schedule Module)

#### 5.1.1 硬件加速非受控日历拖拽
* **场景**：用户从左侧“待办池/复习池”中把卡片拖到日历周视图上划定具体时段。
* **性能要求**：拖拽过程必须达到 60 FPS，绝对禁止出现由 VDOM 重绘引起的拖拽延迟。
* **开发规约**：
  * 前端通过原生 `pointerdown` 事件在内存中捕捉目标节点。
  * `pointermove` 监听中，**仅**更新目标元素的 `style.transform = translate3d(...)` 和 `style.will-change = transform`。
  * 只有在指针释放的 `pointerup` 瞬间，计算落点所属的时间单元格，更新 Zustand 状态源，并异步写入共享数据库（只触发 **1 次** React 重绘）。
  * 伸缩时间块手柄同样遵循此 uncontrolled 拖动规约。

#### 5.1.2 弹性 FSRS 复习任务池 (Flexible FSRS Pool)
* **规则**：**自动计算复习，自由支配排程**。
* **交互流程**：
  1. 每天凌晨，Rust 端的 FSRS 算法扫描 `flashcards` 表，将 `next_review <= 当前时间` 且状态不为 0 的卡片统计出来（如 40 张卡片），在日历左侧展现为 **“FSRS 今日复习任务 (40)”** 的卡片。
  2. 用户可直接在日历上划定时间块，或将此复习卡片直接拖入日历周网格，系统会自动将其转为 `srs_review` 类型的日程块。
  3. 用户也可以双击复习卡片一键开启快速复习，无需强行排程。

#### 3.1.3 沉浸番茄聚焦模式 (Focus Session)
* **需求**：双击日历日程块，进入沉浸聚焦模式。
* **交互细节**：
  * 背景全暗显示（暗黑拟物态），正中央展现 25分钟 经典番茄倒计时。
  * 倒计时结束时，触发 Tauri 原生 Windows 通知，同时数据库中该日程的 `status` 变更为 `completed`，并累计其 `focus_duration`。
  * 聚焦中支持一键选择海浪、雨声、森林白噪音（使用 HTML5 Audio 循环流播放，内存占用 < 10MB）。

---

### 5.2 高效主动回忆学习模块 (Active Recall Learning)

#### 5.2.1 Rust 原生 Markdown AST 语法制卡解析器
新系统启动或监听本地 Markdown 文件夹变更时，使用 Rust 原生处理库（如 `pulldown-cmark` 或自建多线程正则）秒级全量扫描并增量处理卡片文件：
* **问答卡解析（双冒号语法 `::`）**：
  ```markdown
  # 计算机网络
  TCP 和 UDP 的核心区别是什么？ :: TCP是面向连接的可靠传输，UDP是无连接的尽力而为传输。
  ```
  * 解析为：Front = `TCP 和 UDP 的核心区别是什么？`，Back = `TCP是面向连接的可靠传输，UDP是无连接的尽力而为传输。`
* **挖空卡解析（双等号 `==` 语法）**：
  ```markdown
  在计算机网络中，==三次握手==用于建立TCP连接，而==四次挥手==用于断开连接。
  ```
  * 解析为两张闪卡：
    * 卡 1: Front = `在计算机网络中，[...] 用于建立TCP连接，而四次挥手用于断开连接。`，Back = `三次握手`
    * 卡 2: Front = `在计算机网络中，三次握手用于建立TCP连接，而 [...] 用于断开连接。`，Back = `四次挥手`
* **同步机制**：
  * 提取出的闪卡自动入库至 `flashcards` 表。如果原 `.md` 文件在 Drag2Note 中被修改，ChronosLearn 会对比 `flashcards` 与 MD 文件的关联，增量更新 `front` 和 `back`。
  * 写入文件时对比 `mtime`（修改时间戳），冲突时优先拉取最新磁盘数据进行 Diff 合并，保障数据绝不丢失。

#### 5.2.2 Rust Native FSRS 遗忘排程引擎
* **核心规约**：绝对禁止将大批量卡片排程放在 WebView JS 单线程内进行。
* **实现方案**：
  * 在 Rust 端引入官方原生 `fsrs-rs` 算法库：
    ```rust
    use fsrs::{FSRS, Card, ReviewLog, Rating};
    ```
  * 编写 Tauri Rust 命令：`command_calculate_fsrs_schedule(cards: Vec<DbCard>)`。
  * 计算核心完全包裹在 `tokio::task::spawn_blocking` 后台浮点线程池中运行。
  * 前端通过 JS 向后端发起 RPC，收到计算结果后局部刷新卡片队列，保证 JS 前端事件循环 0 延迟。

#### 5.2.3 视觉化概念白板 (Concept Whiteboard)
* **需求**：提供 Heptabase 级别的无限平移缩放白板，辅助梳理复杂知识网络。
* **核心规约**：
  * 前端采用 ReactFlow，并开启 `onlyRenderVisibleElements` 虚拟化挂载配置。
  * 节点删除或白板注销（`ComponentWillUnmount`）时，**必须强制执行清理函数**：
    ```typescript
    useEffect(() => {
      return () => {
        resizeObserver.disconnect();
        canvasContext.clearRect(0, 0, width, height);
        // 释放闭包引用
        nodeRefs.current = null;
      };
    }, []);
    ```
  * 当节点和连线总数超过 300 个时，界面自动弹出“轻量级 Canvas 模式”的降级提示，切换为无状态的轻量 Canvas 图形学快速绘制渲染（可直接集成 tldraw 纯 Canvas 渲染内核），彻底防止 WebView2 显存泄漏挂起。

---

## 6. Odin IPC 双向多路复用命名管道协议

Odin（WPF C#）与 ChronosLearn（Tauri Rust）建立的 IPC 大通道采用 Windows 高速局域命名管道。管道名称为：`\\\\.\\pipe\\chronos-agent-v1`。

### 6.1 通信链路多路复用规约
* **链路特点**：单管道、Keep-Alive 长连接、异步双向消息收发。
* **消息报文格式**（JSON-RPC 2.0 规范，包含随机 UUID 唯一标识 `id`）：
  * **Odin 请求 ChronosLearn 搜索今日日程**：
    ```json
    {
      "jsonrpc": "2.0",
      "id": "a90fbe22-b9cf-4a1e-84ef-ebcd892db632",
      "method": "search_today_schedules",
      "params": {
        "query": "计算机网络",
        "limit": 5
      }
    }
    ```
  * **ChronosLearn 异步回包**：
    ```json
    {
      "jsonrpc": "2.0",
      "id": "a90fbe22-b9cf-4a1e-84ef-ebcd892db632",
      "result": {
        "schedules": [
          {
            "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            "title": "💡 复习：计算机网络三次握手",
            "time": "15:00 - 15:30",
            "status": "pending"
          }
        ]
      }
    }
    ```

### 6.2 核心指令表
1. **`search_today_schedules` (Odin 发起)**：检索今日时间块日程和 FSRS 复习任务。
2. **`trigger_focus_timer` (Odin 发起)**：
   * *参数*：`{ "schedule_id": "UUID" }`
   * *作用*：一键强行拉起 ChronosLearn 窗口并以最顶层（Topmost）无边框状态进入沉浸番茄钟倒计时。
3. **`chronos_sync_db_event` (双向通知)**：当任何一端修改了 SQLite 数据库，向管道广播此事件，通知另一端刷新数据视图。

---

## 7. 极致轻量化与包打包发布规范

* **Windows 安装包**：使用 Tauri 官方集成的 **NSIS 安装器**。
* **运行时预装检测**：NSIS 脚本中配置静默静默检测 WebView2 引导安装程序，如果宿主 Windows 缺失 WebView2，自动以静默方式下载并预装，保障 100% 成功 boot。
* **防抖动加载窗口**：Tauri 启动时，主窗口预设为 `show: false`。待前端 React 彻底渲染加载完 `Zustand` 状态且首屏准备就绪后，通过 `tauri::Window::show()` 优雅渐入弹出，彻底消灭白屏闪烁（White Flash Window）。
