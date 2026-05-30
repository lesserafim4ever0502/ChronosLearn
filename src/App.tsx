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
    <main className="chronos-shell text-[#17201b]">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 border-r border-[#d9d2c3] bg-[#fbfaf7]/90 px-4 py-5 lg:block">
          <div className="mb-8">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <Brain size={22} />
              ChronosLearn
            </div>
            <p className="mt-2 text-sm leading-5 text-[#647067]">
              本地优先的时间块与主动回忆工作台。
            </p>
          </div>

          <nav className="space-y-1">
            <NavButton
              active={mode === "calendar"}
              icon={<CalendarDays size={18} />}
              label="时间块"
              onClick={() => setMode("calendar")}
            />
            <NavButton
              active={mode === "review"}
              icon={<Focus size={18} />}
              label="复习会话"
              onClick={() => setMode("review")}
            />
            <NavButton
              active={mode === "whiteboard"}
              icon={<Network size={18} />}
              label="概念白板"
              onClick={() => setMode("whiteboard")}
            />
          </nav>

          <div className="mt-8 border-t border-[#d9d2c3] pt-5 text-sm">
            <div className="mb-2 flex items-center gap-2 font-medium">
              <Database size={16} />
              SQLite WAL
            </div>
            <p className="leading-5 text-[#647067]">
              当前使用本地 MVP 数据库，Drag2Note 真实共享库后续接入。
            </p>
            {initError ? (
              <p className="mt-3 rounded-md border border-[#bc5f4d] bg-[#fff2ed] p-2 text-[#8a2c1d]">
                {initError}
              </p>
            ) : null}
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center justify-between gap-3 border-b border-[#d9d2c3] bg-[#fbfaf7]/80 px-4 backdrop-blur md:px-6">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold md:text-xl">
                {mode === "calendar" && "今日排程"}
                {mode === "review" && "主动回忆"}
                {mode === "whiteboard" && "概念白板"}
              </h1>
              <p className="truncate text-xs text-[#647067] md:text-sm">
                {`${schedules.length} 个时间块，${reviewPool.dueCount} 张待复习卡`}
              </p>
            </div>

            <div className="hidden shrink-0 rounded-md border border-[#cfc7b6] bg-[#fffdf9] p-1 sm:flex lg:hidden">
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
          </header>

          {mode === "calendar" ? (
            <CalendarGrid onStartFocus={setFocusScheduleId} />
          ) : null}
          {mode === "review" ? <CardReviewSession /> : null}
          {mode === "whiteboard" ? <WhiteboardCanvas /> : null}
        </section>
      </div>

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
