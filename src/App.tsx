import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CalendarDays, Copy, Database, Download, Focus, Network, Minus, RotateCcw, Settings, Square, X } from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./App.css";
import appIcon from "./assets/icon.png";
import CalendarGrid from "./components/CalendarGrid";
import { TaskIcon, PomodoroIcon } from "./components/icons";
import FocusTimer from "./components/FocusTimer";
import SettingsPanel from "./components/SettingsPanel";
import { useChronosStore } from "./store/useChronosStore";
import { useSettingsStore, normalizeDataRoot, resolveThemeMode } from "./store/useSettingsStore";
import { translate } from "./i18n";
import {
  createDataExport,
  getDataProtectionStatus,
  restoreDataBackup,
  type DataProtectionStatus,
  type Schedule,
} from "./utils/tauriBridge";

const reminderStorageKey = "chronoslearn.notifiedSchedules";
const CardReviewSession = lazy(() => import("./components/CardReviewSession"));
const WhiteboardCanvas = lazy(() => import("./components/WhiteboardCanvas"));

function App() {
  const language = useSettingsStore((state) => state.language);
  const theme = useSettingsStore((state) => state.theme);
  const defaultView = useSettingsStore((state) => state.defaultView);
  const dataRoot = useSettingsStore((state) => state.dataRoot);
  const mode = useSettingsStore((state) => state.currentViewMode);
  const setMode = useSettingsStore((state) => state.setCurrentViewMode);
  const scheduleReminders = useSettingsStore((state) => state.scheduleReminders);
  const compactMode = useSettingsStore((state) => state.compactMode);
  const performanceDiagnostics = useSettingsStore((state) => state.performanceDiagnostics);
  const t = (key: string) => translate(language, key);
  const [resolvedTheme, setResolvedTheme] = useState(() => resolveThemeMode(theme));
  const [focusScheduleId, setFocusScheduleId] = useState<string | null>(null);

  useEffect(() => {
    if (defaultView) {
      setMode(defaultView as any);
    }
  }, [defaultView, setMode]);
  const [initError, setInitError] = useState<string | null>(null);
  const [isWindowMaximized, setIsWindowMaximized] = useState(false);
  const [dataStatus, setDataStatus] = useState<DataProtectionStatus | null>(null);
  const [dataActionMessage, setDataActionMessage] = useState<string | null>(null);
  const [dataActionBusy, setDataActionBusy] = useState<"export" | "restore" | null>(null);
  const schedules = useChronosStore((state) => state.schedules);
  const reviewPool = useChronosStore((state) => state.reviewPool);
  const initDatabase = useChronosStore((state) => state.initDatabase);
  const loadDueFlashcards = useChronosStore((state) => state.loadDueFlashcards);
  const syncFlashcards = useChronosStore((state) => state.syncFlashcards);
  const appWindow = useMemo(() => getCurrentWindow(), []);

  useEffect(() => {
    const applyTheme = () => {
      const nextTheme = resolveThemeMode(theme);
      setResolvedTheme(nextTheme);
      document.documentElement.dataset.theme = nextTheme;
      document.documentElement.lang = language;
      document.documentElement.dataset.compact = compactMode ? "true" : "false";
    };

    applyTheme();
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener("change", applyTheme);
    return () => media?.removeEventListener("change", applyTheme);
  }, [compactMode, language, theme]);

  useEffect(() => {
    let syncTimer: number | undefined;
    let disposed = false;
    const bootstrap = async () => {
      try {
        if (performanceDiagnostics) markChronosPerf("bootstrap:start");
        if (performanceDiagnostics) markChronosPerf("database:init:start");
        await initDatabase(normalizeDataRoot(dataRoot));
        if (performanceDiagnostics) markChronosPerf("database:init:end");
        if (performanceDiagnostics) measureChronosPerf("database:init", "database:init:start", "database:init:end");

        if (performanceDiagnostics) markChronosPerf("review:data:start");
        await loadDueFlashcards();
        if (performanceDiagnostics) markChronosPerf("review:data:end");
        if (performanceDiagnostics) measureChronosPerf("review:data", "review:data:start", "review:data:end");
        if (performanceDiagnostics) markChronosPerf("bootstrap:end");
        if (performanceDiagnostics) measureChronosPerf("bootstrap:initial", "bootstrap:start", "bootstrap:end");
        void refreshDataProtectionStatus(setDataStatus);

        syncTimer = window.setTimeout(() => {
          if (!disposed) {
            if (performanceDiagnostics) markChronosPerf("notebook:sync:start");
            void syncFlashcards("notebook").finally(() => {
              if (performanceDiagnostics) markChronosPerf("notebook:sync:end");
              if (performanceDiagnostics) measureChronosPerf("notebook:sync", "notebook:sync:start", "notebook:sync:end");
            });
          }
        }, 900);
      } catch (error) {
        if (!disposed) {
          setInitError(error instanceof Error ? error.message : String(error));
        }
      }
    };

    void bootstrap();
    return () => {
      disposed = true;
      if (syncTimer) {
        window.clearTimeout(syncTimer);
      }
    };
  }, [dataRoot, initDatabase, loadDueFlashcards, performanceDiagnostics, syncFlashcards]);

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
    let unlistenResize: (() => void) | undefined;
    let resizeTimer: number | undefined;
    let disposed = false;

    const syncMaximizedState = async () => {
      try {
        const next = await appWindow.isMaximized();
        if (!disposed) {
          setIsWindowMaximized((current) => (current === next ? current : next));
        }
      } catch {
        if (!disposed) {
          setIsWindowMaximized((current) => (current === false ? current : false));
        }
      }
    };

    const scheduleMaximizedStateSync = () => {
      if (resizeTimer) {
        window.clearTimeout(resizeTimer);
      }
      resizeTimer = window.setTimeout(() => {
        void syncMaximizedState();
      }, 180);
    };

    void syncMaximizedState();
    void appWindow.onResized(scheduleMaximizedStateSync).then((unlisten) => {
      unlistenResize = unlisten;
    });

    return () => {
      disposed = true;
      if (resizeTimer) {
        window.clearTimeout(resizeTimer);
      }
      if (unlistenResize) unlistenResize();
    };
  }, [appWindow]);

  useEffect(() => {
    const checkDueSchedules = () => {
      if (!scheduleReminders) return;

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
        void showScheduleReminder(schedule, t("notification.scheduleTitle"));
      });

      if (changed) {
        writeNotifiedScheduleIds(notified);
      }
    };

    checkDueSchedules();
    const intervalId = window.setInterval(checkDueSchedules, 15_000);
    return () => window.clearInterval(intervalId);
  }, [language, scheduleReminders, schedules]);

  const selectedSchedule = useMemo(
    () => schedules.find((schedule) => schedule.id === focusScheduleId) ?? null,
    [focusScheduleId, schedules],
  );

  const handleCreateDataExport = async () => {
    setDataActionBusy("export");
    setDataActionMessage(null);
    try {
      const result = await createDataExport();
      setDataActionMessage(`${t("db.exported")}: ${compactPath(result.export_path)}`);
      await refreshDataProtectionStatus(setDataStatus);
    } catch (error) {
      setDataActionMessage(`${t("db.exportFailed")}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setDataActionBusy(null);
    }
  };

  const handleRestoreLatestBackup = async () => {
    const latestBackup = dataStatus?.latest_backup;
    if (!latestBackup) return;

    const confirmed = window.confirm(t("db.restoreConfirm"));
    if (!confirmed) return;

    setDataActionBusy("restore");
    setDataActionMessage(null);
    try {
      const safetyBackup = await restoreDataBackup(latestBackup.path);
      setDataActionMessage(`${t("db.restored")}: ${compactPath(safetyBackup)}`);
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      setDataActionMessage(`${t("db.restoreFailed")}: ${error instanceof Error ? error.message : String(error)}`);
      setDataActionBusy(null);
    }
  };

  return (
    <main className={`chronos-shell app-shell h-screen overflow-hidden flex flex-col rounded-xl border shadow-2xl ${resolvedTheme === "dark" ? "theme-dark" : ""}`}>
      {/* 顶部高端水平导航栏 / 自定义标题栏 */}
      <header
        data-tauri-drag-region
        className="app-header relative flex h-14 shrink-0 items-center justify-between border-b px-4 shadow-sm z-30 backdrop-blur select-none"
      >
        {/* 左侧：品牌 Logo 及定位说明 */}
        <div data-tauri-drag-region className="flex items-center gap-3">
          <img
            alt="ChronosLearn"
            className="size-9 rounded-lg object-contain shadow-md shadow-[#23352d]/10 pointer-events-none"
            data-tauri-drag-region
            src={appIcon}
          />
          <div data-tauri-drag-region>
            <div data-tauri-drag-region className="text-sm font-black tracking-tight text-[var(--chronos-strong)] flex items-center gap-1.5 leading-none">
              ChronosLearn
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#2f6f73]/10 text-[#2f6f73] select-none pointer-events-none">MVP</span>
            </div>
            <p data-tauri-drag-region className="hidden md:block text-[9.5px] font-semibold text-[var(--chronos-muted)] mt-1 select-none pointer-events-none">
              {t("app.subtitle")}
            </p>
          </div>
        </div>

        {/* 中间：全站工作空间选项卡 (绝对定位完美居中) */}
        <div className="app-tabs absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex rounded-md border p-0.5 shadow-inner">
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1 text-xs font-bold transition-all duration-200 ${
              mode === "calendar" ? "bg-[var(--chronos-strong)] text-[var(--chronos-surface)] shadow-sm" : "text-[var(--chronos-text-soft)] hover:bg-[var(--chronos-hover)]"
            }`}
            onClick={() => setMode("calendar")}
            type="button"
          >
            <CalendarDays size={14} />
            <span>{t("nav.calendar")}</span>
          </button>
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1 text-xs font-bold transition-all duration-200 ${
              mode === "review" ? "bg-[var(--chronos-strong)] text-[var(--chronos-surface)] shadow-sm" : "text-[var(--chronos-text-soft)] hover:bg-[var(--chronos-hover)]"
            }`}
            onClick={() => setMode("review")}
            type="button"
          >
            <Focus size={14} />
            <span>{t("nav.review")}</span>
          </button>
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
              mode === "whiteboard" ? "bg-[var(--chronos-strong)] text-[var(--chronos-surface)] shadow-sm" : "text-[var(--chronos-text-soft)] hover:bg-[var(--chronos-hover)]"
            }`}
            onClick={() => setMode("whiteboard")}
            type="button"
          >
            <Network size={14} />
            <span>{t("nav.whiteboard")}</span>
          </button>
          <button
            className={`inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
              mode === "settings" ? "bg-[var(--chronos-strong)] text-[var(--chronos-surface)] shadow-sm" : "text-[var(--chronos-text-soft)] hover:bg-[var(--chronos-hover)]"
            }`}
            onClick={() => setMode("settings")}
            type="button"
          >
            <Settings size={14} />
            <span>{t("nav.settings")}</span>
          </button>
        </div>

        {/* 右侧：仅保留窗口控制按钮，避免窗口缩小时产生碰撞与遮挡 */}
        <div className="flex items-center pl-2 z-30">
          {/* 窗口控制按钮 */}
          <div className="flex items-center gap-1">
            <button
              className="inline-flex items-center justify-center size-9 rounded-md hover:bg-[var(--chronos-hover)] text-[var(--chronos-text-soft)] transition-colors"
              onClick={() => appWindow?.minimize()}
              tabIndex={-1}
              type="button"
            >
              <Minus size={16} />
            </button>
            <button
              className="inline-flex items-center justify-center size-9 rounded-md text-[var(--chronos-text-soft)] hover:bg-[var(--chronos-hover)] transition-colors"
              onClick={async () => {
                await appWindow?.toggleMaximize();
                try {
                  setIsWindowMaximized(await appWindow.isMaximized());
                } catch {
                  setIsWindowMaximized(false);
                }
              }}
              tabIndex={-1}
              title={isWindowMaximized ? t("window.restore") : t("window.maximize")}
              type="button"
            >
              {isWindowMaximized ? <Copy size={14} /> : <Square size={14} />}
            </button>
            <button
              className="inline-flex items-center justify-center size-9 rounded-md hover:bg-[#bc5f4d] hover:text-white text-[var(--chronos-text-soft)] transition-colors"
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
      <div className="workspace-root flex-1 flex min-h-0 overflow-hidden relative">
        {mode === "calendar" ? (
          <div className="workspace-view workspace-view-calendar">
            <CalendarGrid onStartFocus={setFocusScheduleId} />
          </div>
        ) : null}

        {mode === "review" ? (
          <div className="workspace-view workspace-view-review bg-[#fffdf9]">
            <div className="h-full w-full">
              <Suspense fallback={<WorkspaceLoading label={t("loading.review")} />}>
                <CardReviewSession />
              </Suspense>
            </div>
          </div>
        ) : null}

        {mode === "whiteboard" ? (
          <div className="workspace-view workspace-view-whiteboard relative bg-[#fbfaf7]">
            <Suspense fallback={<WorkspaceLoading label={t("loading.whiteboard")} />}>
              <WhiteboardCanvas />
            </Suspense>
          </div>
        ) : null}

        {mode === "settings" ? (
          <div className="workspace-view workspace-view-settings">
            <SettingsPanel
              dataStatus={dataStatus}
              dataActionBusy={dataActionBusy}
              dataActionMessage={dataActionMessage}
              onCreateDataExport={handleCreateDataExport}
              onRestoreLatestBackup={handleRestoreLatestBackup}
            />
          </div>
        ) : null}
      </div>

      {/* 移动端底部切换条 (与大屏顶部导航对齐) */}
      <div className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 rounded-lg border border-[#cfc7b6] bg-[#fffdf9] p-1 shadow-lg sm:hidden">
        <IconModeButton
          active={mode === "calendar"}
          icon={<CalendarDays size={17} />}
          label={t("nav.calendar")}
          onClick={() => setMode("calendar")}
        />
        <IconModeButton
          active={mode === "review"}
          icon={<Focus size={17} />}
          label={t("nav.review.short")}
          onClick={() => setMode("review")}
        />
        <IconModeButton
          active={mode === "whiteboard"}
          icon={<Network size={17} />}
          label={t("nav.whiteboard.short")}
          onClick={() => setMode("whiteboard")}
        />
        <IconModeButton
          active={mode === "settings"}
          icon={<Settings size={17} />}
          label={t("nav.settings")}
          onClick={() => setMode("settings")}
        />
      </div>

      {selectedSchedule ? (
        <FocusTimer
          schedule={selectedSchedule}
          onClose={() => setFocusScheduleId(null)}
        />
      ) : null}

      {/* 底部高端低调且无冲突的状态栏 */}
      <footer className="app-footer hidden sm:flex h-7 shrink-0 items-center justify-between border-t px-4 text-[10px] font-semibold select-none z-30 backdrop-blur">
        {/* 左侧：数据库健康状态指示徽章 */}
        <div className="flex items-center gap-2">
          <div className="group relative flex items-center gap-1.5 cursor-help select-none text-[var(--chronos-strong)] bg-[#2f6f73]/5 px-2 py-0.5 rounded border border-[#2f6f73]/15">
            <Database size={10} className="text-[#2f6f73]" />
            <span className="text-[9.5px] font-bold">SQLite WAL</span>
            <span className="flex h-1.5 w-1.5 rounded-full bg-green-600 animate-pulse" />

            {/* 数据库浮层悬停 Tooltip (修改为向顶部弹出，防止溢出屏幕) */}
            <div className="data-popover absolute left-0 bottom-full mb-2 w-[360px] p-4 rounded-xl border text-left text-xs font-medium shadow-2xl opacity-0 scale-95 origin-bottom-left group-hover:opacity-100 group-hover:scale-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-200 z-50 after:absolute after:top-full after:h-2.5 after:left-0 after:right-0 after:content-['']">
              <p className="font-bold text-[var(--chronos-strong)] mb-1">{t("db.title")}</p>
              <p className="text-[var(--chronos-muted)] leading-relaxed font-medium">
                {t("db.description")}
              </p>
              {initError ? (
                <p className="mt-2 text-[var(--chronos-warn)] border-t border-[var(--chronos-border)] pt-1.5 font-bold">
                  {t("db.error")}: {initError}
                </p>
              ) : (
                <p className="mt-2 text-green-600 dark:text-green-400 border-t border-[var(--chronos-border)] pt-1.5 font-bold flex items-center gap-1">
                  ● {t("db.ready")}
                </p>
              )}
              <div className="mt-3 grid gap-1.5 border-t border-[var(--chronos-border)] pt-2 text-[11px] text-[var(--chronos-muted)]">
                <DataStatusLine label={t("db.schema")} value={dataStatus ? `${dataStatus.schema_version}/${dataStatus.latest_schema_version}` : t("db.loading")} />
                <DataStatusLine label={t("db.integrity")} value={dataStatus ? (dataStatus.integrity_ok ? t("db.integrity.ok") : t("db.integrity.bad")) : t("db.loading")} tone={dataStatus?.integrity_ok === false ? "danger" : "normal"} />
                <DataStatusLine label={t("db.backups")} value={dataStatus ? `${dataStatus.backup_count}${t("db.countSuffix")}` : t("db.loading")} />
                <DataStatusLine label={t("db.path")} value={dataStatus ? compactPath(dataStatus.db_path) : t("db.loading")} />
                {dataStatus?.latest_backup ? (
                  <DataStatusLine label={t("db.latestBackup")} value={compactPath(dataStatus.latest_backup.path)} />
                ) : null}
                {dataStatus?.legacy_candidates.length ? (
                  <DataStatusLine label={t("db.legacyCandidates")} value={`${dataStatus.legacy_candidates.length}${t("db.countSuffix")}`} tone="warn" />
                ) : null}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  className="inline-flex items-center gap-1 rounded border border-[var(--chronos-accent)]/25 bg-[var(--chronos-accent-soft)] px-2 py-1 text-[11px] font-black text-[var(--chronos-accent)] hover:bg-[var(--chronos-accent)]/20 disabled:opacity-60 transition-colors"
                  disabled={dataActionBusy !== null}
                  onClick={handleCreateDataExport}
                  type="button"
                >
                  <Download size={12} />
                  {dataActionBusy === "export" ? t("db.exporting") : t("db.export")}
                </button>
                <button
                  className="inline-flex items-center gap-1 rounded border border-[var(--chronos-warn)]/25 bg-[color-mix(in_srgb,var(--chronos-warn)_10%,transparent)] px-2 py-1 text-[11px] font-black text-[var(--chronos-warn)] hover:bg-[color-mix(in_srgb,var(--chronos-warn)_20%,transparent)] disabled:opacity-50 transition-colors"
                  disabled={dataActionBusy !== null || !dataStatus?.latest_backup}
                  onClick={handleRestoreLatestBackup}
                  type="button"
                >
                  <RotateCcw size={12} />
                  {dataActionBusy === "restore" ? t("db.restoring") : t("db.restoreLatest")}
                </button>
              </div>
              {dataActionMessage ? (
                <p className="mt-2 break-words border-t border-[var(--chronos-border)] pt-2 text-[11px] font-bold text-[var(--chronos-text-soft)]">
                  {dataActionMessage}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {/* 右侧：统计徽章 */}
        <div className="flex items-center gap-3">
          <span className="text-[9.5px] px-2 py-0.5 rounded bg-[#2f6f73]/5 border border-[#2f6f73]/10 text-[#2f6f73] select-none pointer-events-none flex items-center gap-1">
            <TaskIcon size={12} className="text-[#2f6f73]" /> {schedules.length} {t("status.blocks")}
          </span>
          <span className="text-[9.5px] px-2 py-0.5 rounded bg-[#bc5f4d]/5 border border-[#bc5f4d]/10 text-[#bc5f4d] select-none pointer-events-none flex items-center gap-1">
            <PomodoroIcon size={12} className="text-[#bc5f4d]" /> {reviewPool.dueCount} {t("status.dueCards")}
          </span>
        </div>
      </footer>
    </main>
  );
}

function markChronosPerf(name: string) {
  if (!import.meta.env.DEV || typeof performance === "undefined") return;
  performance.mark(`chronos:${name}`);
}

function measureChronosPerf(label: string, start: string, end: string) {
  if (!import.meta.env.DEV || typeof performance === "undefined") return;

  const startMark = `chronos:${start}`;
  const endMark = `chronos:${end}`;
  const measureName = `chronos:${label}`;

  try {
    performance.measure(measureName, startMark, endMark);
    const [entry] = performance.getEntriesByName(measureName).slice(-1);
    if (entry) {
      console.debug(`[ChronosPerf] ${label}: ${entry.duration.toFixed(1)}ms`);
    }
    performance.clearMarks(startMark);
    performance.clearMarks(endMark);
    performance.clearMeasures(measureName);
  } catch {
    // Performance marks are dev-only diagnostics; missing marks should not affect app startup.
  }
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

async function refreshDataProtectionStatus(setDataStatus: (status: DataProtectionStatus | null) => void) {
  try {
    setDataStatus(await getDataProtectionStatus());
  } catch {
    setDataStatus(null);
  }
}

function compactPath(path: string) {
  const normalized = path.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length <= 3) return normalized;
  return `.../${parts.slice(-3).join("/")}`;
}

function DataStatusLine({
  label,
  value,
  tone = "normal",
}: {
  label: string;
  value: string;
  tone?: "normal" | "warn" | "danger";
}) {
  const toneClass =
    tone === "danger"
      ? "text-red-600 dark:text-red-400"
      : tone === "warn"
        ? "text-[var(--chronos-warn)]"
        : "text-[var(--chronos-text-soft)]";
  return (
    <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-2">
      <span className="font-black text-[var(--chronos-muted)]">{label}</span>
      <span className={`truncate font-bold ${toneClass}`} title={value}>{value}</span>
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

async function showScheduleReminder(schedule: Schedule, title: string) {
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
    new Notification(title, { body });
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
