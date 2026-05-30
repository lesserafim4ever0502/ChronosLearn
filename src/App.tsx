import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Brain, CalendarDays, Database, Focus, Network } from "lucide-react";
import "./App.css";
import CalendarGrid from "./components/CalendarGrid";
import CardReviewSession from "./components/CardReviewSession";
import FocusTimer from "./components/FocusTimer";
import WhiteboardCanvas from "./components/WhiteboardCanvas";
import { useChronosStore } from "./store/useChronosStore";
import type { Schedule } from "./utils/tauriBridge";

type ViewMode = "calendar" | "whiteboard" | "review";
const reminderStorageKey = "chronoslearn.notifiedSchedules";

function App() {
  const [mode, setMode] = useState<ViewMode>("calendar");
  const [focusScheduleId, setFocusScheduleId] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const { schedules, reviewPool, initDatabase, loadDueFlashcards, syncFlashcards } = useChronosStore();

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await initDatabase("chronos_data");
        await loadDueFlashcards();
        // Background incremental scan of default notebook folder
        void syncFlashcards("notebook");
      } catch (error) {
        setInitError(error instanceof Error ? error.message : String(error));
      }
    };

    void bootstrap();
  }, [initDatabase, loadDueFlashcards, syncFlashcards]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    const setupEventListener = async () => {
      try {
        const { listen } = await import("@tauri-apps/api/event");
        const unsub = await listen<string>("trigger-focus", (event) => {
          setFocusScheduleId(event.payload);
        });
        unsubscribe = unsub;
      } catch (e) {
        console.log("Tauri event listener bypassed (running in web browser).");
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
    <main className="chronos-shell text-[#17201b] h-screen overflow-hidden flex flex-col">
      {/* 顶部高端水平导航栏 */}
      <header className="relative flex h-16 shrink-0 items-center justify-between border-b border-[#d9d2c3] bg-[#fbfaf7]/95 px-6 shadow-sm z-30 backdrop-blur">
        {/* 左侧：品牌 Logo 及定位说明 */}
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-[#23352d] text-white shadow-md shadow-[#23352d]/10">
            <Brain size={20} />
          </div>
          <div>
            <div className="text-sm font-black tracking-tight text-[#23352d] flex items-center gap-1.5 leading-none">
              ChronosLearn
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#2f6f73]/10 text-[#2f6f73] select-none">MVP</span>
            </div>
            <p className="hidden md:block text-[9.5px] font-semibold text-[#647067] mt-1 select-none">
              本地优先的时间块与主动回忆工作台
            </p>
          </div>
        </div>

        {/* 中间：全站工作空间选项卡 (绝对定位完美居中) */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex rounded-md border border-[#cfc7b6] bg-[#fffdf9] p-0.5 shadow-inner">
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
              mode === "calendar" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]"
            }`}
            onClick={() => setMode("calendar")}
          >
            <CalendarDays size={14} />
            <span>时间块</span>
          </button>
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
              mode === "review" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]"
            }`}
            onClick={() => setMode("review")}
          >
            <Focus size={14} />
            <span>复习会话</span>
          </button>
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
              mode === "whiteboard" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]"
            }`}
            onClick={() => setMode("whiteboard")}
          >
            <Network size={14} />
            <span>概念白板</span>
          </button>
        </div>

        {/* 右侧：统计微章与 SQLite 数据库悬停信息 */}
        <div className="flex items-center gap-4 text-xs font-bold">
          <div className="hidden sm:flex items-center gap-3">
            <span className="px-2.5 py-1 rounded bg-[#2f6f73]/5 border border-[#2f6f73]/15 text-[#2f6f73] text-[10px] tracking-wide select-none">
              📅 {schedules.length} 时间块
            </span>
            <span className="px-2.5 py-1 rounded bg-[#bc5f4d]/5 border border-[#bc5f4d]/15 text-[#bc5f4d] text-[10px] tracking-wide select-none">
              🍅 {reviewPool.dueCount} 张待复习卡
            </span>
          </div>

          {/* SQLite WAL 健康状态指示徽章 */}
          <div className="group relative flex items-center gap-1.5 px-2.5 py-1 rounded bg-green-50 border border-green-200/50 text-green-700 text-[10px] cursor-help select-none">
            <Database size={12} />
            <span>SQLite WAL</span>
            <span className="flex h-1.5 w-1.5 rounded-full bg-green-600 animate-pulse" />
            
            {/* 数据库浮层悬停 Tooltip */}
            <div className="absolute right-0 top-full mt-2 w-64 p-4 rounded-xl border border-[#d9d2c3] bg-white text-left text-xs font-medium text-[#435047] shadow-2xl opacity-0 scale-95 origin-top-right group-hover:opacity-100 group-hover:scale-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-200 z-50">
              <p className="font-bold text-[#23352d] mb-1">SQLite 本地数据库</p>
              <p className="text-[#647067] leading-relaxed">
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
      </header>

      {/* 各个全站工作空间画布 */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {mode === "calendar" ? (
          <CalendarGrid onStartFocus={setFocusScheduleId} />
        ) : null}
        
        {mode === "review" ? (
          <div className="flex-1 overflow-y-auto min-h-0 p-6 md:p-8 flex justify-center bg-[#fffdf9]">
            <div className="w-full max-w-4xl animate-fadeIn">
              <CardReviewSession />
            </div>
          </div>
        ) : null}
        
        {mode === "whiteboard" ? (
          <div className="flex-1 overflow-hidden min-h-0 relative">
            <WhiteboardCanvas />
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
    </main>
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
