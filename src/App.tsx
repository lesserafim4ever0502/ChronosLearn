import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Brain, CalendarDays, Database, Focus, Network, Minus, Square, X } from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import {
  getCurrentWindow,
  PhysicalPosition,
  PhysicalSize,
  primaryMonitor,
  type Window as TauriWindow,
} from "@tauri-apps/api/window";
import "./App.css";
import CalendarGrid from "./components/CalendarGrid";
import { TaskIcon, PomodoroIcon } from "./components/icons";
import FocusTimer from "./components/FocusTimer";
import { useChronosStore } from "./store/useChronosStore";
import type { Schedule } from "./utils/tauriBridge";

type ViewMode = "calendar" | "whiteboard" | "review";
const reminderStorageKey = "chronoslearn.notifiedSchedules";
const windowStateStorageKey = "chronoslearn.windowState.v2";
const defaultWindowBounds = {
  width: 1860,
  height: 1000,
};
const minimumWindowBounds = {
  width: 1024,
  height: 700,
};
const CardReviewSession = lazy(() => import("./components/CardReviewSession"));
const WhiteboardCanvas = lazy(() => import("./components/WhiteboardCanvas"));

function App() {
  const [mode, setMode] = useState<ViewMode>("calendar");
  const [focusScheduleId, setFocusScheduleId] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const { schedules, reviewPool, initDatabase, loadDueFlashcards, loadAllFlashcards, syncFlashcards } = useChronosStore();
  const appWindow = useMemo(() => getCurrentWindow(), []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await initDatabase("chronos_data");
        await loadDueFlashcards();
        await loadAllFlashcards();
        // Background incremental scan of default notebook folder
        void syncFlashcards("notebook");
      } catch (error) {
        setInitError(error instanceof Error ? error.message : String(error));
      }
    };

    void bootstrap();
  }, [initDatabase, loadAllFlashcards, loadDueFlashcards, syncFlashcards]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void setupWindowBounds(appWindow).then((nextCleanup) => {
      cleanup = nextCleanup;
    });

    return () => {
      if (cleanup) cleanup();
    };
  }, [appWindow]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    const setupEventListener = async () => {
      try {
        const unsub = await listen<string>("trigger-focus", (event) => {
          setFocusScheduleId(event.payload);
        });
        unsubscribe = unsub;
      } catch {
        // Browser preview does not expose the Tauri event bridge.
      }
    };

    void setupEventListener();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    const checkDueSchedules = () => {
      const notified = readNotifiedScheduleIds();
      const now = Date.now();
      let changed = false;

      schedules.forEach((schedule) => {
        const isDue =
          schedule.status === "pending" &&
          schedule.start_time <= now &&
          schedule.end_time > now;
        if (!isDue || notified.has(schedule.id)) return;

        notified.add(schedule.id);
        changed = true;
        void showScheduleReminder(schedule);
      });

      if (changed) {
        writeNotifiedScheduleIds(notified);
      }
    };

    checkDueSchedules();
    const intervalId = window.setInterval(checkDueSchedules, 15_000);
    return () => window.clearInterval(intervalId);
  }, [schedules]);

  const selectedSchedule = useMemo(
    () => schedules.find((schedule) => schedule.id === focusScheduleId) ?? null,
    [focusScheduleId, schedules],
  );

  return (
    <main className="chronos-shell text-[#17201b] h-screen overflow-hidden flex flex-col rounded-xl border border-[#d9d2c3] shadow-2xl bg-[#fffdf9]">
      {/* 顶部高端水平导航栏 / 自定义标题栏 */}
      <header
        data-tauri-drag-region
        className="relative flex h-14 shrink-0 items-center justify-between border-b border-[#d9d2c3] bg-[#fbfaf7]/95 px-4 shadow-sm z-30 backdrop-blur select-none"
      >
        {/* 左侧：品牌 Logo 及定位说明 */}
        <div data-tauri-drag-region className="flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-[#23352d] text-white shadow-md shadow-[#23352d]/10 pointer-events-none">
            <Brain size={18} />
          </div>
          <div data-tauri-drag-region>
            <div data-tauri-drag-region className="text-sm font-black tracking-tight text-[#23352d] flex items-center gap-1.5 leading-none">
              ChronosLearn
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#2f6f73]/10 text-[#2f6f73] select-none pointer-events-none">MVP</span>
            </div>
            <p data-tauri-drag-region className="hidden md:block text-[9.5px] font-semibold text-[#647067] mt-1 select-none pointer-events-none">
              本地优先的时间块与主动回忆工作台
            </p>
          </div>
        </div>

        {/* 中间：全站工作空间选项卡 (绝对定位完美居中) */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex rounded-md border border-[#cfc7b6] bg-[#fffdf9] p-0.5 shadow-inner">
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1 text-xs font-bold transition-all duration-200 ${
              mode === "calendar" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]"
            }`}
            onClick={() => setMode("calendar")}
            type="button"
          >
            <CalendarDays size={14} />
            <span>时间块</span>
          </button>
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1 text-xs font-bold transition-all duration-200 ${
              mode === "review" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]"
            }`}
            onClick={() => setMode("review")}
            type="button"
          >
            <Focus size={14} />
            <span>复习会话</span>
          </button>
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
              mode === "whiteboard" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]"
            }`}
            onClick={() => setMode("whiteboard")}
            type="button"
          >
            <Network size={14} />
            <span>概念白板</span>
          </button>
        </div>

        {/* 右侧：仅保留窗口控制按钮，避免窗口缩小时产生碰撞与遮挡 */}
        <div className="flex items-center pl-2 z-30">
          {/* 窗口控制按钮 */}
          <div className="flex items-center gap-1">
            <button
              className="inline-flex items-center justify-center size-9 rounded-md hover:bg-[#eee8dc] text-[#435047] transition-colors"
              onClick={() => appWindow?.minimize()}
              tabIndex={-1}
              type="button"
            >
              <Minus size={16} />
            </button>
            <button
              className="inline-flex items-center justify-center size-9 rounded-md hover:bg-[#eee8dc] text-[#435047] transition-colors"
              onClick={() => appWindow?.toggleMaximize()}
              tabIndex={-1}
              type="button"
            >
              <Square size={14} />
            </button>
            <button
              className="inline-flex items-center justify-center size-9 rounded-md hover:bg-[#bc5f4d] hover:text-white text-[#435047] transition-colors"
              onClick={() => appWindow?.close()}
              tabIndex={-1}
              type="button"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* 各个全站工作空间画布 */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {mode === "calendar" ? (
          <CalendarGrid onStartFocus={setFocusScheduleId} />
        ) : null}

        {mode === "review" ? (
          <div className="flex-1 min-h-0 overflow-hidden bg-[#fffdf9]">
            <div className="h-full w-full animate-fadeIn">
              <Suspense fallback={<WorkspaceLoading label="正在载入复习会话" />}>
                <CardReviewSession />
              </Suspense>
            </div>
          </div>
        ) : null}

        {mode === "whiteboard" ? (
          <div className="relative min-h-0 flex-1 overflow-hidden bg-[#fbfaf7]">
            <Suspense fallback={<WorkspaceLoading label="正在载入概念白板" />}>
              <WhiteboardCanvas />
            </Suspense>
          </div>
        ) : null}
      </div>

      {/* 移动端底部切换条 (与大屏顶部导航对齐) */}
      <div className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 rounded-lg border border-[#cfc7b6] bg-[#fffdf9] p-1 shadow-lg sm:hidden">
        <IconModeButton
          active={mode === "calendar"}
          icon={<CalendarDays size={17} />}
          label="时间块"
          onClick={() => setMode("calendar")}
        />
        <IconModeButton
          active={mode === "review"}
          icon={<Focus size={17} />}
          label="复习"
          onClick={() => setMode("review")}
        />
        <IconModeButton
          active={mode === "whiteboard"}
          icon={<Network size={17} />}
          label="白板"
          onClick={() => setMode("whiteboard")}
        />
      </div>

      {selectedSchedule ? (
        <FocusTimer
          schedule={selectedSchedule}
          onClose={() => setFocusScheduleId(null)}
        />
      ) : null}

      {/* 底部高端低调且无冲突的状态栏 */}
      <footer className="hidden sm:flex h-7 shrink-0 items-center justify-between border-t border-[#d9d2c3] bg-[#fbfaf7]/90 px-4 text-[10px] text-[#647067] font-semibold select-none z-30 backdrop-blur">
        {/* 左侧：数据库健康状态指示徽章 */}
        <div className="flex items-center gap-2">
          <div className="group relative flex items-center gap-1.5 cursor-help select-none text-[#23352d] bg-[#2f6f73]/5 px-2 py-0.5 rounded border border-[#2f6f73]/15">
            <Database size={10} className="text-[#2f6f73]" />
            <span className="text-[9.5px] font-bold">SQLite WAL</span>
            <span className="flex h-1.5 w-1.5 rounded-full bg-green-600 animate-pulse" />

            {/* 数据库浮层悬停 Tooltip (修改为向顶部弹出，防止溢出屏幕) */}
            <div className="absolute left-0 bottom-full mb-2 w-64 p-4 rounded-xl border border-[#d9d2c3] bg-white text-left text-xs font-medium text-[#435047] shadow-2xl opacity-0 scale-95 origin-bottom-left group-hover:opacity-100 group-hover:scale-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-200 z-50">
              <p className="font-bold text-[#23352d] mb-1">SQLite 本地数据库</p>
              <p className="text-[#647067] leading-relaxed font-medium">
                当前运行于 OS 系统应用数据目录下的 SQLite WAL 数据库，支持高频极速写入。后续版本将无缝整合 Drag2Note 真实共享库。
              </p>
              {initError ? (
                <p className="mt-2 text-red-600 border-t border-red-100 pt-1.5 font-bold">
                  连接错误: {initError}
                </p>
              ) : (
                <p className="mt-2 text-green-600 border-t border-green-100 pt-1.5 font-bold flex items-center gap-1">
                  ● 数据库就绪，连接正常
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 右侧：统计徽章 */}
        <div className="flex items-center gap-3">
          <span className="text-[9.5px] px-2 py-0.5 rounded bg-[#2f6f73]/5 border border-[#2f6f73]/10 text-[#2f6f73] select-none pointer-events-none flex items-center gap-1">
            <TaskIcon size={12} className="text-[#2f6f73]" /> {schedules.length} 时间块
          </span>
          <span className="text-[9.5px] px-2 py-0.5 rounded bg-[#bc5f4d]/5 border border-[#bc5f4d]/10 text-[#bc5f4d] select-none pointer-events-none flex items-center gap-1">
            <PomodoroIcon size={12} className="text-[#bc5f4d]" /> {reviewPool.dueCount} 张待复习卡
          </span>
        </div>
      </footer>
    </main>
  );
}

function WorkspaceLoading({ label }: { label: string }) {
  return (
    <div className="grid min-h-[240px] w-full place-items-center text-xs font-bold text-[#647067]">
      <div className="rounded-md border border-[#d9d2c3] bg-[#fbfaf7] px-3 py-2 shadow-sm">
        {label}
      </div>
    </div>
  );
}

/*
function NavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition ${
        active
          ? "bg-[#23352d] text-white"
          : "text-[#435047] hover:bg-[#eee8dc]"
      }`}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}
*/

function IconModeButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={`grid size-9 place-items-center rounded ${
        active ? "bg-[#23352d] text-white" : "text-[#435047]"
      }`}
      onClick={onClick}
      title={label}
      type="button"
    >
      {icon}
    </button>
  );
}

function readNotifiedScheduleIds() {
  const raw = window.localStorage.getItem(reminderStorageKey);
  if (!raw) return new Set<string>();

  try {
    const ids = JSON.parse(raw) as string[];
    return new Set(ids);
  } catch {
    return new Set<string>();
  }
}

function writeNotifiedScheduleIds(ids: Set<string>) {
  window.localStorage.setItem(reminderStorageKey, JSON.stringify([...ids]));
}

type PersistedWindowBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

async function setupWindowBounds(appWindow: TauriWindow) {
  if (!("__TAURI_INTERNALS__" in window)) return;

  try {
    const monitor = await primaryMonitor();
    if (!monitor) return;

    const workArea = {
      x: monitor.workArea.position.x,
      y: monitor.workArea.position.y,
      width: monitor.workArea.size.width,
      height: monitor.workArea.size.height,
    };
    const stored = readWindowBounds();
    const target = stored && isWindowBoundsVisible(stored, workArea)
      ? clampWindowBounds(stored, workArea)
      : centerWindowBounds(defaultWindowBounds, workArea);

    await appWindow.setSize(new PhysicalSize(target.width, target.height));
    await appWindow.setPosition(new PhysicalPosition(target.x, target.y));

    let saveTimer = 0;
    const scheduleSave = () => {
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        void saveWindowBounds(appWindow);
      }, 250);
    };

    const unlistenMove = await appWindow.onMoved(scheduleSave);
    const unlistenResize = await appWindow.onResized(scheduleSave);
    const saveBeforeUnload = () => {
      void saveWindowBounds(appWindow);
    };

    window.addEventListener("beforeunload", saveBeforeUnload);
    return () => {
      window.clearTimeout(saveTimer);
      window.removeEventListener("beforeunload", saveBeforeUnload);
      unlistenMove();
      unlistenResize();
    };
  } catch (error) {
    console.warn("failed to restore window bounds:", error);
  }
}

function readWindowBounds(): PersistedWindowBounds | null {
  const raw = window.localStorage.getItem(windowStateStorageKey);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedWindowBounds>;
    if (
      typeof parsed.x === "number" &&
      typeof parsed.y === "number" &&
      typeof parsed.width === "number" &&
      typeof parsed.height === "number"
    ) {
      return parsed as PersistedWindowBounds;
    }
  } catch {
    return null;
  }

  return null;
}

async function saveWindowBounds(appWindow: TauriWindow) {
  try {
    const [isMaximized, isMinimized, isFullscreen] = await Promise.all([
      appWindow.isMaximized(),
      appWindow.isMinimized(),
      appWindow.isFullscreen(),
    ]);
    if (isMaximized || isMinimized || isFullscreen) return;

    const [position, size] = await Promise.all([
      appWindow.outerPosition(),
      appWindow.outerSize(),
    ]);
    window.localStorage.setItem(
      windowStateStorageKey,
      JSON.stringify({
        x: Math.round(position.x),
        y: Math.round(position.y),
        width: Math.round(size.width),
        height: Math.round(size.height),
      }),
    );
  } catch (error) {
    console.warn("failed to persist window bounds:", error);
  }
}

function centerWindowBounds(
  size: { width: number; height: number },
  workArea: PersistedWindowBounds,
): PersistedWindowBounds {
  const width = Math.min(Math.max(size.width, minimumWindowBounds.width), workArea.width);
  const height = Math.min(Math.max(size.height, minimumWindowBounds.height), workArea.height);

  return {
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + (workArea.height - height) / 2),
    width,
    height,
  };
}

function clampWindowBounds(
  bounds: PersistedWindowBounds,
  workArea: PersistedWindowBounds,
): PersistedWindowBounds {
  const width = Math.min(Math.max(bounds.width, minimumWindowBounds.width), workArea.width);
  const height = Math.min(Math.max(bounds.height, minimumWindowBounds.height), workArea.height);
  const maxX = workArea.x + workArea.width - width;
  const maxY = workArea.y + workArea.height - height;

  return {
    x: Math.round(Math.min(Math.max(bounds.x, workArea.x), maxX)),
    y: Math.round(Math.min(Math.max(bounds.y, workArea.y), maxY)),
    width: Math.round(width),
    height: Math.round(height),
  };
}

function isWindowBoundsVisible(
  bounds: PersistedWindowBounds,
  workArea: PersistedWindowBounds,
) {
  if (
    !Number.isFinite(bounds.x) ||
    !Number.isFinite(bounds.y) ||
    !Number.isFinite(bounds.width) ||
    !Number.isFinite(bounds.height) ||
    Math.abs(bounds.x) > 10_000 ||
    Math.abs(bounds.y) > 10_000
  ) {
    return false;
  }

  const visibleWidth = Math.min(bounds.x + bounds.width, workArea.x + workArea.width) - Math.max(bounds.x, workArea.x);
  const visibleHeight = Math.min(bounds.y + bounds.height, workArea.y + workArea.height) - Math.max(bounds.y, workArea.y);

  return visibleWidth >= 240 && visibleHeight >= 180;
}

async function showScheduleReminder(schedule: Schedule) {
  const body = `${formatReminderTime(schedule.start_time)} ${schedule.title}`;

  if (!("Notification" in window)) {
    globalThis.alert(body);
    return;
  }

  const permission =
    Notification.permission === "default"
      ? await Notification.requestPermission()
      : Notification.permission;

  if (permission === "granted") {
    new Notification("ChronosLearn 日程提醒", { body });
  }
}

function formatReminderTime(timestamp: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp));
}

export default App;
