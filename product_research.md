# 个人日程任务管理与高效学习系统集成产品调研与脑暴方案

基于您的反馈，我们已经完成了第一阶段的调研与需求探索。我们正式确定了新系统（暂定名：**ChronosLearn**）的顶层设计理念、核心技术选型以及与 **Drag2Note**、**Odin** 的三驾马车集成方案。

---

## 1. 顶层设计决策点（Finalized Decisions）

### 决策 1：技术选型 —— 采用 Tauri + React + TS + Tailwind 架构
* **核心痛点**：既需要 Electron 级的富文本编辑器、时间块日历和视觉化概念白板，又极度看重**“轻量级与性能表现”**。
* **解决之道**：**Tauri v2**！
  * Tauri 使用 Rust 作为后台驱动，前端复用系统原生的 Webview2（Windows 下为微软 Edge 极速内核），避开了 Electron 携带 Chromium 导致的 100MB+ 内存底噪。
  * **打包大小**：仅约 **10MB ~ 15MB**（Electron 约 80MB~120MB）。
  * **内存占用**：闲置时仅 **30MB ~ 50MB**（与 Odin 的后台指标完美匹配）。
  * **开发效率**：前端依然是您最熟悉的 **React + TypeScript + Tailwind CSS**，完美复用 Web 端的极致视觉动效与开源组件生态（如 Canvas 画布、重度拖拽组件等），实现“轻量与功能”的终极平衡。

### 决策 2：日程与复习的弹性融合（Smart Scheduled Pool）
* **规则**：**自动排程，自由支配**。
* **设计方案**：
  * **智能计算队列**：系统底层的 **FSRS (Free Spaced Repetition Scheduler)** 遗忘算法会自动计算今天需要复习的卡片数量（例如：45张）。
  * **任务池展示**：在日历界面的侧边栏，会显示一个 **“今日复习任务卡”**。
  * **两种排程交互**：
    1. *自动推荐（无感排程）*：系统会根据您当天的日程空闲时间，自动在日历上推荐一个“建议复习时间块”（如 15:00 - 15:30）。
    2. *自由拖放（时间块调度）*：您可以像拖拽普通 Todo 一样，随时将这个“复习任务”拖动到日历上的任意时段、随意拉长或缩短，甚至将其拆分为两个时间块复习。

### 决策 3：Markdown 物理共享与上下文制卡（Card in Context）
* **规则**：**采用“方式二”——直接在原始 Markdown 笔记中通过语法标识制卡**。
* **设计方案**：
  * **数据归档**：ChronosLearn 可以与 Drag2Note 共享笔记文件夹，或者通过管道直接拉取 Drag2Note 的卡片内容。
  * **卡片语法解析**：新应用将集成 AST 语法树解析，自动扫描 `.md` 文件中的以下两种语法：
    * **问答卡 (Q&A Card)**：
      ```markdown
      计算机网络的五层协议体系结构是什么？ :: 物理层、数据链路层、网络层、运输层、应用层。
      ```
    * **挖空卡 (Cloze Card)**：
      ```markdown
      主动回忆（Active Recall）要求我们在复习时==主动检索==大脑中的知识，而不是被动地重读笔记。
      ```
  * **优势**：您在 Drag2Note 中整理或快速记录的碎片化信息，一旦被标记上 `::` 或 `==挖空==`，在 ChronosLearn 中就会**瞬间自动生成闪卡复习计划**，数据源 100% 统一，绝无冗余！

### 决策 4：MVP 阶段功能范围（双线并进）
* **定位**：同时打通“时间块日程”与“间隔重复复习”，将两者紧密咬合。
* **Drag2Note 定位**：作为新系统的**“前置信息收集哨所”**。用户在日常零碎时间使用 Drag2Note 快速拖拽和整理网络信息、灵感；在进入深度学习和系统规划时，使用 ChronosLearn 将这些笔记升级为“时间块日程”或“FSRS 学习卡片”进行深度内化。

---

## 2. 融合系统功能架构图 (System Architecture)

```mermaid
graph TD
    subgraph Capture [1. 收集端 (Drag2Note)]
        D2NDrop[拖拽捕获] --> D2NFiles[(本地 .md 文件库)]
        D2NQuick[快速便签] --> D2NFiles
    end

    subgraph CoreApp [2. 核心调度与学习端 (ChronosLearn - Tauri)]
        D2NFiles --> MDParser[Markdown 语法解析器]
        MDParser -->|自动识别 :: 和 ==挖空==| FSRS[FSRS 算法排程引擎]
        FSRS --> ReviewPool[今日待复习任务池]
        
        ReviewPool -->|弹性拖拽排程| Calendar[时间块日历周视图]
        TodoItems[普通 Todo 列表] -->|拖拽排程| Calendar
        
        Calendar -->|启动番茄钟| Focus[沉浸聚焦复习模式]
        
        D2NFiles --> Whiteboard[视觉化白板画布]
    end

    subgraph Launcher [3. 检索与唤醒端 (Odin - C# WPF)]
        OdinSearch[全局搜索框] -->|注册 Provider| OdinBridge[本地 API / Named Pipe]
        OdinBridge -->|极速调取与高亮| Calendar
        OdinBridge -->|一键唤醒复习| Focus
    end
```

---

## 3. 下一步动作：PRD 与开发计划撰写

随着脑暴与需求探索阶段的圆满结束，我们已经具备了撰写正式 PRD 和开发计划的全部条件。

### 📄 后续文档产出规划

1. **[NEW] [prd.md](file:///C:/Users/ljr13/.gemini/antigravity/brain/ef9778a6-2889-480c-8eb4-7c2121b0a1d3/prd.md)**
   * **内容**：全面定义新系统的具体产品需求。包括：Tauri 窗口规范、FSRS 算法集成协议、Markdown 问答/挖空卡解析规范、时间块日历拖拽与番茄钟交互细节，以及与 Drag2Note 接口及 Odin 命名管道的互联通信规范。
2. **[NEW] [development_plan.md](file:///C:/Users/ljr13/.gemini/antigravity/brain/ef9778a6-2889-480c-8eb4-7c2121b0a1d3/development_plan.md)**
   * **内容**：定义分阶段的 MVP 开发路线图。包含：Tauri 初始化、SQLite/Markdown 管道解析、FSRS 排程内核开发、日历与白板组件选型（如 FullCalendar/ReactFlow），以及端到端测试方案。

---

> [!TIP]
> ### 🏁 启动确认
> 您对上述 **Tauri v2 + 弹性排程 + Markdown 上下文制卡** 的最终脑暴共识是否满意？
> 如果您确认无误，请回复“开始撰写 PRD”，我将立刻为您生成最专业、最详细的 **PRD (prd.md)** 和 **开发计划书 (development_plan.md)**！
