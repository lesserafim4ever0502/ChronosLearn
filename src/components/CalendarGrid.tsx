import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlarmClock,
  CalendarDays,
  Check,
  GripVertical,
  PanelLeftOpen,
  Plus,
  BookOpen,
  Trash2,
  ChevronDown,
  ChevronRight,
  Settings,
  FolderHeart,
  X,
  Sparkles,
} from "lucide-react";
import { useChronosStore } from "../store/useChronosStore";
import { Schedule, ScheduleStatus, ScheduleType, Flashcard } from "../utils/tauriBridge";

type CalendarMode = "day" | "week";

interface DropSlot {
  dayIndex: number;
  minutes: number;
}

interface RoutineItem {
  id: string;
  title: string;
  type: ScheduleType;
  count: number;
  accent: string;
}

const weekdayLabels = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const hours = Array.from({ length: 24 }, (_, index) => index);
const hourHeight = 72;
const timeAxisWidth = 64;
const snapMinutes = 30;
const defaultDurationMinutes = 30;
const minDurationMinutes = 30;

const MorningIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2v3M4.93 4.93l2.12 2.12M2 12h3M19.07 4.93l-2.12 2.12M22 12h-3" stroke="#b45309" />
    <path d="M2 20h20M4 16c0-4.4 3.6-8 8-8s8 3.6 8 8" fill="#fef3c7" stroke="#b45309" />
  </svg>
);

const NoonIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" fill="#ffedd5" stroke="#ea580c" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5.64 5.64l2.12 2.12M16.24 16.24l2.12 2.12M5.64 18.36l2.12-2.12M16.24 7.76l2.12-2.12" stroke="#ea580c" />
  </svg>
);

const SunsetIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 18h20M2 21h20" stroke="#a21caf" />
    <path d="M5 14c0-3.9 3.1-7 7-7s7 3.1 7 7" fill="#fce7f3" stroke="#a21caf" />
    <path d="M12 2v2M5.64 5.64l1.41 1.41M18.36 5.64l-1.41 1.41" stroke="#a21caf" />
  </svg>
);

const NightIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="#dbeafe" stroke="#1e3a8a" />
    <path d="M19 3v2M18 4h2" stroke="#60a5fa" strokeWidth="1" />
  </svg>
);

export default function CalendarGrid({
  onStartFocus,
}: {
  onStartFocus: (scheduleId: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const topScrollRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  
  const [mode, setMode] = useState<CalendarMode>(() =>
    window.innerWidth < 900 ? "day" : "week",
  );
  
  const [isPoolOpen, setIsPoolOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"routine" | "knowledge" | "archive">("routine");

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      setScrollTop(container.scrollTop);
    };

    setScrollTop(container.scrollTop);
    setViewportHeight(container.clientHeight);
    container.addEventListener("scroll", handleScroll);

    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setViewportHeight(entry.contentRect.height);
      }
    });
    resizeObserver.observe(container);

    return () => {
      container.removeEventListener("scroll", handleScroll);
      resizeObserver.disconnect();
    };
  }, []);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const [lastSwappedId, setLastSwappedId] = useState<string | null>(null);

  useEffect(() => {
    if (lastSwappedId) {
      const timer = setTimeout(() => {
        setLastSwappedId(null);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [lastSwappedId]);
  
  const {
    schedules = [],
    items: dbItems = [],
    loadSchedulesBetween,
    saveSchedule,
    removeSchedule,
    getFlashcardsByItem,
  } = useChronosStore();

  const today = useMemo(() => startOfDay(new Date()), []);
  const weekStart = useMemo(() => getWeekStart(today), [today]);
  const visibleDates = useMemo(
    () => getVisibleDates(mode, today, weekStart),
    [mode, today, weekStart],
  );

  const isTodayVisible = useMemo(() => {
    const todayStr = startOfDay(now).getTime();
    return visibleDates.some((date) => startOfDay(date).getTime() === todayStr);
  }, [visibleDates, now]);

  const visibleStartTime = visibleDates[0].getTime();
  const visibleEndTime = addDays(visibleDates[visibleDates.length - 1], 1).getTime();
  // week: 7天×140px+64px轴=1044px
  const colMinWidth = mode === "day" ? 240 : 140;
  const calendarMinWidth = mode === "week"
    ? timeAxisWidth + 7 * 140
    : 0;
  const gridTemplateColumns = `${timeAxisWidth}px repeat(${visibleDates.length}, minmax(${colMinWidth}px, 1fr))`;

  // 混合日常待办任务预置与 LocalStorage 同步
  const [routineTasks, setRoutineTasks] = useState<RoutineItem[]>(() => {
    const stored = window.localStorage.getItem("chronoslearn.routineTasks");
    if (stored) {
      try {
        return JSON.parse(stored) as RoutineItem[];
      } catch (e) {
        console.error("加载日常任务池失败:", e);
      }
    }
    return [
      { id: "routine-1", title: "🛒 个人：超市采购蔬菜与日常物资", type: "normal", count: 1, accent: "bg-[#2f6f73]" },
      { id: "routine-2", title: "🏋️ 健康：健身房有氧训练 30 分钟", type: "normal", count: 1, accent: "bg-[#2f6f73]" },
      { id: "routine-3", title: "📧 工作：处理并回复未读紧急邮件", type: "normal", count: 1, accent: "bg-[#2f6f73]" },
      { id: "routine-4", title: "💼 事业：产品开发线项目周会", type: "normal", count: 1, accent: "bg-[#2f6f73]" },
      { id: "routine-5", title: "🧹 整理：办公桌物理归类与断舍离", type: "normal", count: 1, accent: "bg-[#2f6f73]" },
    ];
  });

  const [archivedTasks, setArchivedTasks] = useState<{ id: string; title: string; archivedAt: number }[]>(() => {
    const stored = window.localStorage.getItem("chronoslearn.archivedTasks");
    if (stored) {
      try {
        return JSON.parse(stored) as { id: string; title: string; archivedAt: number }[];
      } catch (e) {
        console.error("加载归档历史失败:", e);
      }
    }
    return [];
  });

  useEffect(() => {
    window.localStorage.setItem("chronoslearn.routineTasks", JSON.stringify(routineTasks));
  }, [routineTasks]);

  useEffect(() => {
    window.localStorage.setItem("chronoslearn.archivedTasks", JSON.stringify(archivedTasks));
  }, [archivedTasks]);

  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  useEffect(() => {
    void loadSchedulesBetween(visibleStartTime, visibleEndTime);
  }, [loadSchedulesBetween, visibleEndTime, visibleStartTime]);

  // 当切换到整周视图、数据变动或窗口缩放时，自适应滚动视口，确保“今天”列时刻处于可见区域中央
  const scrollToToday = (instant = false) => {
    const body = scrollRef.current;
    if (!body || mode !== "week") return;

    // 直接查询今天列所在的 DOM 表头元素，精确读取其 offsetLeft，防范 fr 分栏表头伸缩偏差
    const todayEl = body.querySelector('[data-today-header-column="true"]');
    
    // 如果今天元素还没渲染出来，或者位置还是 0（表明浏览器 layout 还没算出来），我们退出并等待后续的 cascade timeout 触发
    if (!todayEl || (todayEl as HTMLElement).offsetLeft === 0) {
      return;
    }

    const colLeft = (todayEl as HTMLElement).offsetLeft;
    const colWidth = (todayEl as HTMLElement).offsetWidth;
    const containerWidth = body.clientWidth;
    
    // 如果整个日历宽度小于滚动视口宽度，代表整周已完全容纳在屏幕内，无需也无法滚动
    if (body.scrollWidth <= containerWidth) return;

    const targetScrollLeft = colLeft - (containerWidth - colWidth) / 2;

    body.scrollTo({
      left: Math.max(0, targetScrollLeft),
      behavior: instant ? "auto" : "smooth",
    });
  };

  useEffect(() => {
    if (mode === "week") {
      scrollToToday(true);
      // 五级梯队级联延时，确保在任何硬件性能下都能精准捕捉到 DOM 重新排版落盘的瞬间
      const t1 = setTimeout(() => scrollToToday(true), 50);
      const t2 = setTimeout(() => scrollToToday(true), 150);
      const t3 = setTimeout(() => scrollToToday(true), 400);
      const t4 = setTimeout(() => scrollToToday(true), 800);

      // 手动缩放窗口时，必须采用 instant (auto) 模式，以物理帧同步的速度瞬间锁定“今天”，消除一切滞后与防抖冲突
      const handleResize = () => {
        scrollToToday(true);
      };

      window.addEventListener("resize", handleResize);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
        clearTimeout(t4);
        window.removeEventListener("resize", handleResize);
      };
    }
  }, [mode, visibleDates]);

  // 双向滚动条物理总宽度动态精确对齐，彻底排除 fr 弹性分栏产生的缩放阻尼偏差
  useEffect(() => {
    const body = scrollRef.current;
    const top = topScrollRef.current;
    if (!body || !top || mode !== "week") return;

    const syncWidth = () => {
      const innerDiv = top.firstElementChild as HTMLElement;
      if (innerDiv) {
        innerDiv.style.width = `${body.scrollWidth}px`;
      }
    };

    syncWidth();
    window.addEventListener("resize", syncWidth);

    const observer = new MutationObserver(syncWidth);
    observer.observe(body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("resize", syncWidth);
      observer.disconnect();
    };
  }, [mode]);

  // ==================== 联通分量分栏并列核心布局算法 ====================
  const schedulePositions = useMemo(() => {
    const positions: Record<string, { height: number; left: number; top: number; width: number }> = {};
    
    visibleDates.forEach((date, dayIndex) => {
      const startOfDayTime = startOfDay(date).getTime();
      const endOfDayTime = addDays(startOfDay(date), 1).getTime();
      
      const daySchedules = schedules.filter((s) => {
        const sStart = s.start_time;
        return sStart >= startOfDayTime && sStart < endOfDayTime;
      });
      
      if (daySchedules.length === 0) return;
      
      daySchedules.sort((a, b) => {
        if (a.start_time !== b.start_time) {
          return a.start_time - b.start_time;
        }
        return b.end_time - a.end_time;
      });
      
      const n = daySchedules.length;
      const adj: number[][] = Array.from({ length: n }, () => []);
      
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const s1 = daySchedules[i];
          const s2 = daySchedules[j];
          if (s1.start_time < s2.end_time && s2.start_time < s1.end_time) {
            adj[i].push(j);
            adj[j].push(i);
          }
        }
      }
      
      const visited = new Set<number>();
      const groups: number[][] = [];
      
      for (let i = 0; i < n; i++) {
        if (!visited.has(i)) {
          const group: number[] = [];
          const queue = [i];
          visited.add(i);
          
          while (queue.length > 0) {
            const curr = queue.shift()!;
            group.push(curr);
            
            adj[curr].forEach((neighbor) => {
              if (!visited.has(neighbor)) {
                visited.add(neighbor);
                queue.push(neighbor);
              }
            });
          }
          groups.push(group);
        }
      }
      
      groups.forEach((group) => {
        group.sort((a, b) => daySchedules[a].start_time - daySchedules[b].start_time);
        
        const columns: number[][] = [];
        const colMap: Record<number, number> = {};
        
        group.forEach((idx) => {
          const schedule = daySchedules[idx];
          let assignedCol = -1;
          for (let c = 0; c < columns.length; c++) {
            const hasConflict = columns[c].some((placedIdx) => {
              const placed = daySchedules[placedIdx];
              return schedule.start_time < placed.end_time && placed.start_time < schedule.end_time;
            });
            if (!hasConflict) {
              assignedCol = c;
              break;
            }
          }
          
          if (assignedCol === -1) {
            columns.push([idx]);
            assignedCol = columns.length - 1;
          } else {
            columns[assignedCol].push(idx);
          }
          colMap[idx] = assignedCol;
        });
        
        const totalCols = columns.length;
        
        group.forEach((idx) => {
          const s = daySchedules[idx];
          const start = new Date(s.start_time);
          const end = new Date(s.end_time);
          
          const minutes = start.getHours() * 60 + start.getMinutes();
          const duration = Math.max(15, (end.getTime() - start.getTime()) / 60_000);
          
          const height = (duration / 60) * hourHeight;
          const top = (minutes / 60) * hourHeight;
          
          const singleDayWidthPct = 100 / visibleDates.length;
          const colWidthPct = singleDayWidthPct / totalCols;
          const colIndex = colMap[idx];
          
          const left = (dayIndex / visibleDates.length * 100) + colIndex * colWidthPct;
          const width = colWidthPct;
          
          positions[s.id] = {
            height,
            left,
            top,
            width
          };
        });
      });
    });
    
    return positions;
  }, [schedules, visibleDates]);

  const handleReorderTasks = (draggedId: string, hoveredId: string) => {
    setRoutineTasks((prev) => {
      const list = [...prev];
      const dIdx = list.findIndex(t => t.id === draggedId);
      const hIdx = list.findIndex(t => t.id === hoveredId);
      if (dIdx === -1 || hIdx === -1 || dIdx === hIdx) return prev;
      const [dragged] = list.splice(dIdx, 1);
      list.splice(hIdx, 0, dragged);
      return list;
    });
  };

  const deleteTask = (id: string) => {
    setRoutineTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const createSchedule = async (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId: string | null = null,
    cardId?: string,
  ) => {
    const start = dateAtMinutes(visibleDates[slot.dayIndex], slot.minutes);
    const end = new Date(start.getTime() + defaultDurationMinutes * 60_000);

    await saveSchedule({
      title,
      type,
      start_time: start.getTime(),
      end_time: end.getTime(),
      item_id: itemId,
    });

    if (cardId) {
      setRoutineTasks((prev) => prev.filter((t) => t.id !== cardId));
    }
  };

  const moveSchedule = async (schedule: Schedule, slot: DropSlot) => {
    const duration = Math.max(
      minDurationMinutes * 60_000,
      schedule.end_time - schedule.start_time,
    );
    const start = dateAtMinutes(visibleDates[slot.dayIndex], slot.minutes);
    const end = new Date(start.getTime() + duration);
    await persistScheduleTime(schedule, start, end, saveSchedule);
  };

  const resizeSchedule = async (schedule: Schedule, durationMinutes: number) => {
    const start = new Date(schedule.start_time);
    const end = new Date(
      start.getTime() + Math.max(minDurationMinutes, durationMinutes) * 60_000,
    );
    await persistScheduleTime(schedule, start, end, saveSchedule);
  };

  const syncHorizontalScroll = (source: "top" | "body") => {
    const top = topScrollRef.current;
    const body = scrollRef.current;
    if (!top || !body) return;

    if (source === "top") {
      body.scrollLeft = top.scrollLeft;
    } else {
      top.scrollLeft = body.scrollLeft;
    }
  };

  const updateDropPreview = (slot: DropSlot | null) => {
    const preview = previewRef.current;
    if (!preview) return;

    if (!slot) {
      preview.hidden = true;
      return;
    }

    preview.hidden = false;
    preview.style.height = `${(defaultDurationMinutes / 60) * hourHeight}px`;
    preview.style.left = `${(slot.dayIndex / visibleDates.length) * 100}%`;
    preview.style.top = `${(slot.minutes / 60) * hourHeight}px`;
    preview.style.width = `${100 / visibleDates.length}%`;
  };

  const updateTaskTitle = (id: string, title: string) => {
    setRoutineTasks((items) =>
      items.map((item) => (item.id === id ? { ...item, title } : item)),
    );
  };

  const addTask = (title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setRoutineTasks((items) => [
      ...items,
      {
        id: crypto.randomUUID(),
        title: trimmed,
        type: "normal",
        count: 1,
        accent: "bg-[#2f6f73]",
      },
    ]);
  };

  const confirmDeleteTask = (id: string, title: string) => {
    setConfirmState({
      title: "删除任务",
      message: `确定要从任务池中删除 [${title}] 吗？此操作不可逆。`,
      onConfirm: () => {
        deleteTask(id);
      },
    });
  };

  const handleOpenEditor = (schedule: Schedule) => {
    setEditingSchedule(schedule);
    setIsEditorOpen(true);
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* 物理实时响应超窄日程卡片拖动的样式控制 */}
      <style dangerouslySetInnerHTML={{ __html: `
        .schedule-block-btn[data-short="true"] .time-row {
          display: none !important;
        }
        .schedule-block-btn[data-short="true"] {
          padding-top: 4px !important;
          padding-bottom: 4px !important;
          display: flex !important;
          flex-direction: column !important;
          justify-content: center !important;
        }
        aside, .overflow-y-auto {
          overflow-x: hidden !important;
        }
        .overflow-y-auto {
          overflow-y: auto !important;
          overflow-y: overlay !important;
          padding-right: 8px !important;
        }
        .overflow-y-auto::-webkit-scrollbar {
          width: 6px !important;
        }
        .overflow-y-auto::-webkit-scrollbar-track {
          background: transparent !important;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb {
          background-color: rgba(35, 53, 45, 0.15) !important;
          border-radius: 9999px !important;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover {
          background-color: rgba(35, 53, 45, 0.3) !important;
        }
        .hide-horizontal-scrollbar::-webkit-scrollbar:horizontal {
          display: none !important;
          height: 0 !important;
          width: 0 !important;
        }
      `}} />
      {/* 左侧任务池 */}
      <aside className="hidden w-80 shrink-0 border-r border-[#d9d2c3] bg-[#fbfaf7]/85 p-4 md:flex flex-col min-h-0 overflow-hidden">
        <div className="flex rounded-lg border border-[#cfc7b6]/70 bg-[#fffdf9] p-1 gap-1 mb-4 shrink-0 shadow-sm mr-2">
          <button
            className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
              activeTab === "routine" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
            }`}
            onClick={() => setActiveTab("routine")}
          >
            📅 任务池
          </button>
          <button
            className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
              activeTab === "knowledge" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
            }`}
            onClick={() => setActiveTab("knowledge")}
          >
            📚 知识库
          </button>
          <button
            className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
              activeTab === "archive" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
            }`}
            onClick={() => setActiveTab("archive")}
          >
            📥 归档
          </button>
        </div>

        {activeTab === "routine" ? (
          <TaskPool
            items={routineTasks.map(t => ({ ...t, itemId: null }))}
            onAddTask={addTask}
            onDropToCalendar={createSchedule}
            onUpdateTitle={updateTaskTitle}
            updateDropPreview={updateDropPreview}
            onDeleteTask={deleteTask}
            onReorderTasks={handleReorderTasks}
            lastSwappedId={lastSwappedId}
            onConfirmDeleteTask={confirmDeleteTask}
          />
        ) : (
          <div className="flex-1 overflow-y-auto min-h-0 pr-1.5">
            {activeTab === "knowledge" ? (
              <KnowledgePool
                items={dbItems}
                onDropToCalendar={createSchedule}
                getFlashcardsByItem={getFlashcardsByItem}
                updateDropPreview={updateDropPreview}
              />
            ) : (
              <ArchivePool
                items={archivedTasks}
                onClearAll={() => {
                  setConfirmState({
                    title: "清空归档历史",
                    message: "确定要清空所有的已归档日程历史吗？此操作不可逆。",
                    onConfirm: () => {
                      setArchivedTasks([]);
                    },
                  });
                }}
              />
            )}
          </div>
        )}
      </aside>

      {/* 日历主体 */}
      <section className="flex min-w-0 flex-1 flex-col p-4 md:p-5 bg-[#fffdf9]">
        <div className="mb-3 grid grid-cols-1 gap-2 sm:flex sm:items-center sm:justify-between shrink-0">
          <div className="flex rounded-md border border-[#cfc7b6] bg-[#fffdf9] p-1 shadow-sm">
            <ModeButton
              active={mode === "day"}
              icon={<CalendarDays size={15} />}
              label="单日"
              onClick={() => setMode("day")}
            />
            <ModeButton
              active={mode === "week"}
              icon={<CalendarDays size={15} />}
              label="整周"
              onClick={() => setMode("week")}
            />
          </div>

          <button
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#cfc7b6] bg-[#fffdf9] px-3 py-2 text-sm text-[#435047] sm:w-auto md:hidden"
            onClick={() => setIsPoolOpen(true)}
            type="button"
          >
            <PanelLeftOpen size={16} />
            任务池
          </button>
        </div>

        <div
          className="mb-2 h-4 overflow-x-auto overflow-y-hidden shrink-0"
          onScroll={() => syncHorizontalScroll("top")}
          ref={topScrollRef}
          style={{ visibility: mode === "week" ? "visible" : "hidden" }}
        >
          <div style={{ height: 1, width: calendarMinWidth || "100%" }} />
        </div>

        <div
          className="min-h-0 flex-1 overflow-auto hide-horizontal-scrollbar"
          data-calendar-body-scroll="true"
          onScroll={() => syncHorizontalScroll("body")}
          ref={scrollRef}
        >
          <div
            className="rounded-lg border border-[#d9d2c3] bg-[#fffdf9] shadow-sm"
            style={{ minWidth: calendarMinWidth || "100%" }}
          >
            <div
              className="grid border-b border-[#d9d2c3] bg-[#f8f5ee] sticky top-0 z-20 shadow-xs rounded-t-lg"
              style={{ gridTemplateColumns }}
            >
              <div className="border-r border-[#d9d2c3] py-3 text-xs text-[#647067] font-bold text-center whitespace-nowrap overflow-hidden text-ellipsis flex items-center justify-center bg-[#f8f5ee]">
                时刻
              </div>
              {visibleDates.map((date) => {
                const isToday = startOfDay(date).getTime() === today.getTime();
                return (
                  <div
                    className={`border-r border-[#d9d2c3] px-3 py-3 last:border-r-0 transition-all ${
                      isToday ? "bg-[#23352d]/5 border-b-2 border-b-[#23352d]" : ""
                    }`}
                    key={date.toISOString()}
                    data-today-header-column={isToday ? "true" : undefined}
                  >
                    <div className="flex items-center gap-1.5">
                      <div className="text-sm font-bold text-[#23352d]">
                        {weekdayLabels[date.getDay()]}
                      </div>
                      {isToday && (
                        <span className="px-1.5 py-0.5 rounded bg-[#23352d] text-white text-[9px] font-bold tracking-wider leading-none shadow-sm">
                          今天
                        </span>
                      )}
                    </div>
                    <div className={`text-xs font-medium mt-0.5 ${isToday ? "text-[#23352d]" : "text-[#647067]"}`}>
                      {formatDate(date)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="relative grid"
              data-calendar-days-count={visibleDates.length}
              data-calendar-grid
              style={{ gridTemplateColumns }}
            >
              <div className="bg-[#fffdf9]/20">
                {hours.map((hour) => {
                  const aes = getHourAesthetic(hour);
                  const hourStr = hour.toString().padStart(2, "0");
                  return (
                    <div
                      className="relative calendar-hour border-r border-[#d9d2c3] pr-2.5 text-right flex flex-col justify-start items-end select-none"
                      key={hour}
                      style={{ height: hourHeight }}
                    >
                      {/* 整点内容区：线画SVG生活路标 + 双位数等宽小时标 */}
                      <div className="flex items-center justify-end gap-1 pt-1 min-w-0 w-full pointer-events-none">
                        {aes && (
                          <div
                            className="flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity pointer-events-auto cursor-help mr-1.5"
                            title={`${aes.label}时光`}
                          >
                            {aes.icon}
                            <span className="hidden sm:inline text-[8px] scale-90 origin-left text-[#647067] font-medium leading-none">
                              {aes.label}
                            </span>
                          </div>
                        )}
                        <span className="text-[13px] font-semibold text-[#23352d] tracking-tight tabular-nums">
                          {hourStr}
                        </span>
                        <span className="text-[9px] text-[#8a938c] font-normal ml-0.5 select-none">
                          :00
                        </span>
                      </div>

                      {/* 物理刻度指针：整点长指针 */}
                      <span className="absolute right-0 top-0 h-px w-2.5 bg-[#cfc7b6]" />

                      {/* 物理刻度指针：半点短指针 (30分钟处) */}
                      <span className="absolute right-0 top-[36px] h-px w-1.5 bg-[#cfc7b6]/50" />
                    </div>
                  );
                })}

                {/* 实时悬浮当前时间气泡 */}
                {isTodayVisible && (
                  <div
                    className="absolute left-0 w-16 -translate-y-1/2 flex items-center justify-end pr-1 pointer-events-none"
                    style={{
                      top: ((now.getHours() * 60 + now.getMinutes()) / 60) * hourHeight,
                      zIndex: 10,
                    }}
                  >
                    <span className="text-[9.5px] font-bold text-[#b45309] bg-[#fffdfa] px-1.5 py-0.5 rounded border border-[#d97706]/35 shadow-[0_1px_3px_rgba(217,119,6,0.1)] tabular-nums select-none">
                      {now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })}
                    </span>
                  </div>
                )}
              </div>

              {visibleDates.map((date) => {
                const isToday = startOfDay(date).getTime() === today.getTime();
                return (
                  <div
                    className={`relative border-r border-[#e5ded1] last:border-r-0 transition-all ${
                      isToday ? "bg-[#23352d]/[0.02]" : ""
                    }`}
                    key={date.toISOString()}
                  >
                    {hours.map((hour) => (
                      <div
                        className="calendar-hour border-b border-[#eee8dc]"
                        key={`${date.toISOString()}-${hour}`}
                      />
                    ))}
                  </div>
                );
              })}

              <div className="pointer-events-none absolute inset-y-0 left-16 right-0">
                {/* 实时贯穿激光进度线与视口吸附指示器 */}
                {isTodayVisible && (() => {
                  const todayIndex = visibleDates.findIndex(
                    (d) => startOfDay(d).getTime() === startOfDay(now).getTime()
                  );
                  if (todayIndex < 0) return null;

                  const colWidth = 100 / visibleDates.length;
                  const colLeft = todayIndex * colWidth;

                  // 计算当前时间的垂直像素偏移 (每个小时 hourHeight 像素)
                  const topOffset = ((now.getHours() * 60 + now.getMinutes()) / 60) * hourHeight;
                  
                  // 顶部吸顶日期表头的高度 (大概是 48px)
                  const headerHeight = 48;
                  const isAbove = topOffset < scrollTop + headerHeight;
                  const isBelow = topOffset > scrollTop + viewportHeight;

                  const scrollToNow = (event: React.MouseEvent) => {
                    event.preventDefault();
                    event.stopPropagation();
                    const container = scrollRef.current;
                    if (!container) return;
                    container.scrollTo({
                      top: topOffset - viewportHeight / 2,
                      behavior: "smooth",
                    });
                  };

                  return (
                    <>
                      {/* 1. 当前时间横向进度线：只有在视口范围内才显示，防止在视口外显示导致视觉混乱 */}
                      {!isAbove && !isBelow && (
                        <div
                          className="absolute left-0 right-0 h-[2px] bg-[#d97706]/75 pointer-events-none shadow-[0_1px_3px_rgba(217,119,6,0.15)]"
                          style={{
                            top: topOffset,
                            zIndex: 9,
                          }}
                        >
                          <div className="absolute -left-1 -top-[3.5px] w-2.5 h-2.5 rounded-full bg-[#d97706] shadow-[0_0_8px_#d97706] animate-ping" />
                          <div className="absolute -left-1 -top-[3.5px] w-2.5 h-2.5 rounded-full bg-[#d97706] shadow-[0_0_4px_#d97706] z-10" />
                        </div>
                      )}

                      {/* 2. 顶部吸附指示器：当前时间在视口上方时显示，点击平滑滚动居中定位 */}
                      {isAbove && (
                        <div
                          className="sticky z-20 flex justify-center pointer-events-auto"
                          style={{
                            top: `${headerHeight + 10}px`,
                            left: `${colLeft}%`,
                            width: `${colWidth}%`,
                            height: 0,
                          }}
                        >
                          <button
                            onClick={scrollToNow}
                            type="button"
                            className="flex items-center gap-2 px-[18px] py-[9px] text-[12.5px] font-black tracking-wide text-white bg-[#d97706] hover:bg-[#b45309] rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer transform hover:scale-105 active:scale-95 leading-none shrink-0 border border-white/25 select-none"
                          >
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                            </span>
                            <span>▲ Now</span>
                            <span className="opacity-95 font-bold">{`${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`}</span>
                          </button>
                        </div>
                      )}

                      {/* 3. 底部吸附指示器：当前时间在视口下方时显示，点击平滑滚动居中定位 */}
                      {isBelow && (
                        <div
                          className="sticky z-20 flex justify-center pointer-events-auto"
                          style={{
                            top: `${viewportHeight - 46}px`,
                            left: `${colLeft}%`,
                            width: `${colWidth}%`,
                            height: 0,
                          }}
                        >
                          <button
                            onClick={scrollToNow}
                            type="button"
                            className="flex items-center gap-2 px-[18px] py-[9px] text-[12.5px] font-black tracking-wide text-white bg-[#d97706] hover:bg-[#b45309] rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer transform hover:scale-105 active:scale-95 leading-none shrink-0 border border-white/25 select-none"
                          >
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                            </span>
                            <span>▼ Now</span>
                            <span className="opacity-95 font-bold">{`${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`}</span>
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()}

                <div
                  className="absolute rounded-md border border-[#23352d] bg-[#23352d]/10"
                  hidden
                  ref={previewRef}
                />
                {schedules.map((schedule) => (
                  <ScheduleBlock
                    key={schedule.id}
                    onMoveSchedule={moveSchedule}
                    onResizeSchedule={resizeSchedule}
                    onOpenEditor={handleOpenEditor}
                    onConfirmDelete={(id, title) => {
                      const sched = schedules.find((s) => s.id === id);
                      if (!sched) return;

                      if (sched.status === "completed") {
                        setConfirmState({
                          title: "归档已完成任务",
                          message: `确定要将已完成日程 [${title}] 归档吗？归档后可在左侧“归档”页签中查看。`,
                          onConfirm: async () => {
                            setArchivedTasks((prev) => [
                              {
                                id: crypto.randomUUID(),
                                title: sched.title,
                                archivedAt: Date.now(),
                              },
                              ...prev,
                            ]);
                            await removeSchedule(id);
                          },
                        });
                      } else {
                        setConfirmState({
                          title: "退回日程至任务池",
                          message: `确定要删除未完成日程 [${title}] 吗？删除后该任务将退回到日常任务池。`,
                          onConfirm: async () => {
                            setRoutineTasks((prev) => [
                              {
                                id: crypto.randomUUID(),
                                title: sched.title,
                                type: sched.type,
                                count: 1,
                                accent: "bg-[#2f6f73]",
                              },
                              ...prev,
                            ]);
                            await removeSchedule(id);
                          },
                        });
                      }
                    }}
                    schedule={schedule}
                    position={schedulePositions[schedule.id] ?? null}
                    updateDropPreview={updateDropPreview}
                    mode={mode}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 移动端任务池 */}
      {isPoolOpen ? (
        <div className="fixed inset-0 z-50 bg-black/20 md:hidden flex flex-col justify-end">
          <button
            aria-label="关闭任务池"
            className="absolute inset-0 h-full w-full bg-black/30"
            onClick={() => setIsPoolOpen(false)}
            type="button"
          />
          <aside className="relative rounded-t-lg border border-[#d9d2c3] bg-[#fbfaf7] p-4 shadow-xl max-h-[70vh] overflow-y-auto">
            <div className="flex rounded-md border border-[#cfc7b6] bg-[#fffdf9] p-0.5 mb-4">
              <button
                className={`flex-1 text-center py-1.5 text-xs font-bold rounded transition ${
                  activeTab === "routine" ? "bg-[#23352d] text-white" : "text-[#435047]"
                }`}
                onClick={() => setActiveTab("routine")}
              >
                📅 任务池
              </button>
              <button
                className={`flex-1 text-center py-1.5 text-xs font-bold rounded transition ${
                  activeTab === "knowledge" ? "bg-[#23352d] text-white" : "text-[#435047]"
                }`}
                onClick={() => setActiveTab("knowledge")}
              >
                📚 知识库
              </button>
              <button
                className={`flex-1 text-center py-1.5 text-xs font-bold rounded transition ${
                  activeTab === "archive" ? "bg-[#23352d] text-white" : "text-[#435047]"
                }`}
                onClick={() => setActiveTab("archive")}
              >
                📥 归档
              </button>
            </div>
            
            {activeTab === "routine" ? (
              <TaskPool
                items={routineTasks.map(t => ({ ...t, itemId: null }))}
                onAddTask={addTask}
                onDropToCalendar={async (title, type, slot, itemId, cardId) => {
                  await createSchedule(title, type, slot, itemId, cardId);
                  setIsPoolOpen(false);
                }}
                onUpdateTitle={updateTaskTitle}
                updateDropPreview={updateDropPreview}
                onDeleteTask={deleteTask}
                onReorderTasks={handleReorderTasks}
                lastSwappedId={lastSwappedId}
                onConfirmDeleteTask={confirmDeleteTask}
              />
            ) : activeTab === "knowledge" ? (
              <KnowledgePool
                items={dbItems}
                onDropToCalendar={async (title, type, slot, itemId) => {
                  await createSchedule(title, type, slot, itemId);
                  setIsPoolOpen(false);
                }}
                getFlashcardsByItem={getFlashcardsByItem}
                updateDropPreview={updateDropPreview}
              />
            ) : (
              <ArchivePool
                items={archivedTasks}
                onClearAll={() => {
                  setConfirmState({
                    title: "清空归档历史",
                    message: "确定要清空所有的已归档日程历史吗？此操作不可逆。",
                    onConfirm: () => {
                      setArchivedTasks([]);
                    },
                  });
                }}
              />
            )}
          </aside>
        </div>
      ) : null}

      {/* 日程深度配置编辑器 Modal */}
      {isEditorOpen && editingSchedule ? (
        <ScheduleEditorModal
          schedule={editingSchedule}
          dbItems={dbItems}
          onClose={() => {
            setIsEditorOpen(false);
            setEditingSchedule(null);
          }}
          onSave={async (updatedFields) => {
            await saveSchedule({
              id: editingSchedule.id,
              ...updatedFields,
            });
            setIsEditorOpen(false);
            setEditingSchedule(null);
          }}
          onDelete={async () => {
            const schedule = editingSchedule;
            if (!schedule) return;

            if (schedule.status === "completed") {
              setConfirmState({
                title: "归档已完成任务",
                message: `确定要将已完成日程 [${schedule.title}] 归档吗？归档后可在左侧“归档”页签中查看。`,
                onConfirm: async () => {
                  setArchivedTasks((prev) => [
                    {
                      id: crypto.randomUUID(),
                      title: schedule.title,
                      archivedAt: Date.now(),
                    },
                    ...prev,
                  ]);
                  await removeSchedule(schedule.id);
                  setIsEditorOpen(false);
                  setEditingSchedule(null);
                },
              });
            } else {
              setConfirmState({
                title: "退回日程至任务池",
                message: `确定要删除未完成日程 [${schedule.title}] 吗？删除后该任务将退回到日常任务池。`,
                onConfirm: async () => {
                  setRoutineTasks((prev) => [
                    {
                      id: crypto.randomUUID(),
                      title: schedule.title,
                      type: schedule.type,
                      count: 1,
                      accent: "bg-[#2f6f73]",
                    },
                    ...prev,
                  ]);
                  await removeSchedule(schedule.id);
                  setIsEditorOpen(false);
                  setEditingSchedule(null);
                },
              });
            }
          }}
          onStartFocus={(id) => {
            setIsEditorOpen(false);
            setEditingSchedule(null);
            onStartFocus(id);
          }}
        />
      ) : null}

      <CustomConfirmModal
        isOpen={confirmState !== null}
        title={confirmState?.title ?? ""}
        message={confirmState?.message ?? ""}
        onConfirm={() => {
          confirmState?.onConfirm();
          setConfirmState(null);
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

// ==================== 1. 日常任务池子组件 ====================
function TaskPool({
  items,
  onAddTask,
  onDropToCalendar,
  onUpdateTitle,
  updateDropPreview,
  onDeleteTask,
  onReorderTasks,
  lastSwappedId,
  onConfirmDeleteTask,
}: {
  items: Array<RoutineItem & { itemId?: string | null }>;
  onAddTask: (title: string) => void;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId?: string | null,
    cardId?: string,
  ) => Promise<void>;
  onUpdateTitle: (id: string, title: string) => void;
  updateDropPreview: (slot: DropSlot | null) => void;
  onDeleteTask: (id: string) => void;
  onReorderTasks: (draggedId: string, hoveredId: string) => void;
  lastSwappedId: string | null;
  onConfirmDeleteTask: (id: string, title: string) => void;
}) {
  const [newTitle, setNewTitle] = useState("");
  const domMapRef = useRef<Map<string, HTMLElement>>(new Map());
  const prevPositionsRef = useRef<Map<string, number>>(new Map());

  // 物理 FLIP 动画核心实现（稳健版）
  // 关键修复：先清空所有 transform 再测量，避免"动画中途读脏位置"引发的回跳
  useLayoutEffect(() => {
    const prevPositions = prevPositionsRef.current;
    const domMap = domMapRef.current;

    // === First: 在 DOM 更新后立即（同步）清空上轮残留 transform，然后读取真实布局位置 ===
    // 这一步必须同步执行，确保 getBoundingClientRect 永远拿到布局坐标，而非动画中间帧坐标
    items.forEach((item) => {
      const domEl = domMap.get(item.id);
      if (!domEl) return;
      // 先强制清空 transform，保证 getBoundingClientRect 返回真实布局坐标
      domEl.style.transition = "none";
      domEl.style.transform = "";
    });

    // === Last: 读取当前（新顺序）的真实布局位置 ===
    const currentPositions = new Map<string, number>();
    items.forEach((item) => {
      const domEl = domMap.get(item.id);
      if (domEl) {
        currentPositions.set(item.id, domEl.getBoundingClientRect().top);
      }
    });

    // === Invert: 计算位移并立即反向偏移到"旧位置"，让用户看不出卡片移动了 ===
    const toAnimate: Array<{ el: HTMLElement; deltaY: number }> = [];
    items.forEach((item) => {
      const domEl = domMap.get(item.id);
      if (!domEl) return;
      const prevTop = prevPositions.get(item.id);
      const currTop = currentPositions.get(item.id);
      if (prevTop !== undefined && currTop !== undefined && prevTop !== currTop) {
        const deltaY = prevTop - currTop;
        domEl.style.transition = "none";
        domEl.style.transform = `translate3d(0, ${deltaY}px, 0)`;
        toAnimate.push({ el: domEl, deltaY });
      }
    });

    // 持久化新位置，供下一轮 FLIP 使用
    prevPositionsRef.current = currentPositions;

    if (toAnimate.length === 0) return;

    // === Play: 双 rAF 确保浏览器完整提交布局后再开始动画，彻底消除回跳 ===
    // 单 rAF 有时会在同一帧内执行（尤其在高刷新率屏幕），双 rAF 保证跨帧执行
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        toAnimate.forEach(({ el }) => {
          el.style.transition = "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)";
          el.style.transform = "";
        });
      });
    });
  }, [items]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="shrink-0 mb-3 pr-2">
        <h2 className="mb-1.5 text-[11px] font-bold text-[#647067] uppercase tracking-wider select-none">日常任务池 (按住拖入日程)</h2>
        <form
          className="flex items-stretch gap-2 shrink-0"
          onSubmit={(event) => {
            event.preventDefault();
            onAddTask(newTitle);
            setNewTitle("");
          }}
        >
          <input
            className="h-10 min-w-0 flex-1 rounded-md border border-[#cfc7b6] bg-white px-3 text-xs font-medium outline-none focus:border-[#23352d] placeholder:text-[#8a938c]"
            onChange={(event) => setNewTitle(event.currentTarget.value)}
            placeholder="添加日常任务..."
            value={newTitle}
          />
          <button
            aria-label="新增任务"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-[#23352d] text-white hover:bg-[#1a2922] transition-colors"
            type="submit"
          >
            <Plus size={15} />
          </button>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 pr-1.5 space-y-2">
        {items.map((item) => (
          <PoolCard
            item={item}
            key={item.id}
            innerRef={(el) => {
              if (el) {
                domMapRef.current.set(item.id, el);
              } else {
                domMapRef.current.delete(item.id);
              }
            }}
            onDropToCalendar={onDropToCalendar}
            onUpdateTitle={onUpdateTitle}
            updateDropPreview={updateDropPreview}
            onDeleteTask={onDeleteTask}
            onReorderTasks={onReorderTasks}
            isSwapping={lastSwappedId === item.id}
            onConfirmDelete={onConfirmDeleteTask}
          />
        ))}
      </div>
    </div>
  );
}

// ==================== 1.5. 已归档任务历史子组件 ====================
function ArchivePool({
  items,
  onClearAll,
}: {
  items: Array<{ id: string; title: string; archivedAt: number }>;
  onClearAll: () => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-[11px] font-bold text-[#647067] uppercase tracking-wider">已归档日程 ({items.length})</h2>
        {items.length > 0 && (
          <button
            onClick={onClearAll}
            className="text-[10px] text-red-500 hover:text-red-700 font-bold hover:underline transition-colors pointer-events-auto cursor-pointer"
          >
            清空历史
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="text-xs text-[#8a938c] text-center py-8 bg-[#fffdf9]/50 border border-dashed border-[#cfc7b6] rounded-md">
          暂无已归档的历史日程
        </div>
      ) : (
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2 rounded-lg border border-[#e5ded1] bg-white/75 p-2.5 shadow-sm select-none"
            >
              <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-green-50 text-green-600 border border-green-200">
                <Check size={11} strokeWidth={3} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#647067] line-through decoration-[#8a938c]/60 truncate leading-relaxed">
                  {item.title}
                </p>
                <p className="text-[9px] text-[#8a938c] mt-0.5 tabular-nums">
                  ✓ 归档于 {new Date(item.archivedAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ==================== 2. 知识库折叠树大纲子组件 ====================
function KnowledgePool({
  items = [],
  onDropToCalendar,
  getFlashcardsByItem,
  updateDropPreview,
}: {
  items: Array<{ id: string; title: string | null; type: string }>;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId?: string | null,
    cardId?: string,
  ) => Promise<void>;
  getFlashcardsByItem: (itemId: string) => Promise<Flashcard[]>;
  updateDropPreview: (slot: DropSlot | null) => void;
}) {
  const safeItems = items || [];
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [itemFlashcards, setItemFlashcards] = useState<Record<string, Flashcard[]>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});

  const toggleExpand = async (itemId: string) => {
    const isExpanded = !!expandedItems[itemId];
    setExpandedItems((prev) => ({ ...prev, [itemId]: !isExpanded }));

    if (!isExpanded && !itemFlashcards[itemId]) {
      setLoadingMap((prev) => ({ ...prev, [itemId]: true }));
      try {
        const cards = await getFlashcardsByItem(itemId);
        setItemFlashcards((prev) => ({ ...prev, [itemId]: cards }));
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingMap((prev) => ({ ...prev, [itemId]: false }));
      }
    }
  };

  return (
    <div className="space-y-2">
      <h2 className="mb-1 text-[11px] font-bold text-[#647067] uppercase tracking-wider flex items-center gap-1">
        <Sparkles size={12} className="text-[#bc5f4d]" /> 笔记本大纲 (按住拖入日程)
      </h2>
      
      {safeItems.length === 0 ? (
        <div className="text-xs text-[#8a938c] text-center py-4 bg-[#fffdf9]/50 border border-dashed border-[#cfc7b6] rounded-md">
          大纲暂空，请先在笔记本中建立卡片
        </div>
      ) : (
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
          {safeItems.map((item) => {
            const isExpanded = !!expandedItems[item.id];
            const isLoading = !!loadingMap[item.id];
            const cards = itemFlashcards[item.id] || [];

            return (
              <div key={item.id} className="rounded-lg border border-[#e5ded1] bg-white p-2">
                {/* 大纲整行支持拖拽 */}
                <WholeRowDraggableWrapper
                  title={item.title || "未命名笔记本"}
                  type="normal"
                  itemId={item.id}
                  onDropToCalendar={onDropToCalendar}
                  updateDropPreview={updateDropPreview}
                >
                  <div className="flex items-center justify-between w-full group/row">
                    <button
                      className="flex items-center gap-1.5 flex-1 text-left min-w-0 pointer-events-auto"
                      onClick={(e) => {
                        e.stopPropagation(); // 阻止拖拽冒泡
                        void toggleExpand(item.id);
                      }}
                      type="button"
                    >
                      {isExpanded ? <ChevronDown size={14} className="text-[#647067]" /> : <ChevronRight size={14} className="text-[#647067]" />}
                      <BookOpen size={14} className="text-[#2f6f73]" />
                      <span className="text-xs font-bold truncate text-[#23352d]">
                        {item.title || "未命名笔记本"}
                      </span>
                    </button>
                    <GripVertical size={13} className="text-[#8a938c]/40 group-hover/row:text-[#8a938c] transition-colors shrink-0 mr-1" />
                  </div>
                </WholeRowDraggableWrapper>

                {/* 内部树下闪卡，整行均可拖动 */}
                {isExpanded && !isLoading && (
                  <div className="mt-2 pl-3 border-l border-dashed border-[#d9d2c3] space-y-1.5 animate-fadeIn">
                    {cards.length === 0 ? (
                      <div className="text-[10px] text-[#8a938c] py-1 pl-1">
                        无可用闪卡
                      </div>
                    ) : (
                      cards.map((card) => (
                        <WholeRowDraggableWrapper
                          key={card.id}
                          title={`💡 复习: ${card.front}`}
                          type="srs_review"
                          itemId={item.id}
                          onDropToCalendar={onDropToCalendar}
                          updateDropPreview={updateDropPreview}
                        >
                          <div className="flex items-center justify-between w-full bg-[#fffaf5] border border-[#f5ebe1] rounded p-1.5 group/card cursor-grab active:cursor-grabbing hover:border-[#bc5f4d]/30 transition-all">
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold truncate text-[#bc5f4d]">
                                💡 {card.front}
                              </p>
                            </div>
                            <GripVertical size={12} className="text-[#8a938c]/30 group-hover/card:text-[#8a938c] transition-colors shrink-0" />
                          </div>
                        </WholeRowDraggableWrapper>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// 供折叠树使用的整行包装拖拽容器
function WholeRowDraggableWrapper({
  title,
  type,
  itemId,
  onDropToCalendar,
  updateDropPreview,
  children,
}: {
  title: string;
  type: ScheduleType;
  itemId: string;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId?: string | null,
    cardId?: string,
  ) => Promise<void>;
  updateDropPreview: (slot: DropSlot | null) => void;
  children: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    // 允许内部的 button 本身正常响应点击（例如点击展开图标）
    const target = event.target as HTMLElement;
    if (target.closest("button") && !target.closest("svg")) {
      return;
    }

    const element = containerRef.current;
    if (!element) return;

    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let rafId = 0;
    let ghostX = 0;
    let ghostY = 0;
    let ghost: HTMLElement | null = null;

    element.setPointerCapture(event.pointerId);

    const applyGhostTransform = () => {
      rafId = 0;
      if (ghost) {
        ghost.style.transform = `translate3d(${ghostX}px, ${ghostY}px, 0px)`;
      }
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        moved = true;
        
        ghost = element.cloneNode(true) as HTMLElement;
        const rect = element.getBoundingClientRect();
        
        // 移除多余的 svg 图标
        const svgGrips = ghost.querySelectorAll("svg");
        svgGrips.forEach(svg => svg.remove());

        ghost.style.cssText = [
          `position: fixed`,
          `left: ${rect.left}px`,
          `top: ${rect.top}px`,
          `width: ${rect.width}px`,
          `height: ${rect.height}px`,
          `margin: 0`,
          `pointer-events: none`,
          `z-index: 9999`,
          `opacity: 0.88`,
          `box-shadow: 0 8px 24px rgba(0,0,0,0.15)`,
          `transform: translate3d(0,0,0)`,
          `transition: none`,
          `will-change: transform`,
          `border-radius: 6px`,
          `background-color: #fffdf9`,
          `border: 1px solid #cfc7b6`,
          `padding: 8px`,
        ].join(';');
        document.body.appendChild(ghost);

        element.style.opacity = "0.35";
        element.style.pointerEvents = "none";
      }

      if (moved) {
        ghostX = dx;
        ghostY = dy;
        if (!rafId) rafId = requestAnimationFrame(applyGhostTransform);
        updateDropPreview(getCalendarDrop(moveEvent));
      }
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      element.releasePointerCapture(event.pointerId);
      if (rafId) cancelAnimationFrame(rafId);
      updateDropPreview(null);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      if (ghost && ghost.parentNode) {
        ghost.parentNode.removeChild(ghost);
      }

      element.style.opacity = "";
      element.style.pointerEvents = "";

      if (!moved) return;

      const drop = getCalendarDrop(upEvent);
      if (!drop) return;
      await onDropToCalendar(title, type, drop, itemId);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={onPointerDown}
      className="cursor-grab active:cursor-grabbing w-full flex items-center select-none"
    >
      {children}
    </div>
  );
}

// ==================== 3. 任务卡片排版再优化：整卡拖拽、双击编辑 ====================
// ==================== 3. 任务卡片排版再优化：整卡拖拽、双击编辑 ====================
function PoolCard({
  item,
  onDropToCalendar,
  onUpdateTitle,
  updateDropPreview,
  onDeleteTask: _onDeleteTask,
  onReorderTasks,
  isSwapping,
  onConfirmDelete,
  innerRef,
}: {
  item: RoutineItem & { itemId?: string | null };
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId?: string | null,
    cardId?: string,
  ) => Promise<void>;
  onUpdateTitle: (id: string, title: string) => void;
  updateDropPreview: (slot: DropSlot | null) => void;
  onDeleteTask: (id: string) => void;
  onReorderTasks: (draggedId: string, hoveredId: string) => void;
  isSwapping?: boolean;
  onConfirmDelete?: (id: string, title: string) => void;
  innerRef?: (el: HTMLDivElement | null) => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);

  useEffect(() => {
    setDraftTitle(item.title);
  }, [item.title]);

  const commitTitle = () => {
    const nextTitle = draftTitle.trim();
    if (nextTitle) {
      onUpdateTitle(item.id, nextTitle);
    } else {
      setDraftTitle(item.title);
    }
    setIsEditing(false);
  };

  const handleContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (onConfirmDelete) {
      onConfirmDelete(item.id, item.title);
    }
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    // 拦截编辑状态下的点击，避免妨碍输入与交互
    const target = event.target as HTMLElement;
    if (target.tagName === "INPUT") {
      return;
    }

    const element = cardRef.current;
    if (!element) return;

    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let rafId = 0;
    let ghostX = 0;
    let ghostY = 0;
    let ghost: HTMLElement | null = null;
    // 节流防抖：防止在同一轮动画未结束前重复触发同一换位，避免回跳
    let lastReorderedId: string | null = null;
    let lastReorderTime = 0;

    element.setPointerCapture(event.pointerId);

    const applyGhostTransform = () => {
      rafId = 0;
      if (ghost) {
        ghost.style.transform = `translate3d(${ghostX}px, ${ghostY}px, 0px)`;
      }
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        moved = true;
        // 创建幽灵克隆节点，完美对齐日程卡片的外观进行高保真 HSL 渲染
        ghost = element.cloneNode(true) as HTMLElement;
        const rect = element.getBoundingClientRect();

        ghost.style.cssText = [
          `position: fixed`,
          `left: ${rect.left}px`,
          `top: ${rect.top}px`,
          `width: ${rect.width}px`,
          `height: ${rect.height}px`,
          `margin: 0`,
          `pointer-events: none`,
          `z-index: 9999`,
          `opacity: 0.88`,
          `box-shadow: 0 8px 24px rgba(0,0,0,0.15)`,
          `transform: translate3d(0,0,0)`,
          `transition: none`,
          `will-change: transform`,
          `border-radius: 6px`,
          `background-color: #f0f6f4`,
          `border-left: 3.5px solid #2f6f73`,
          `border-top: 1px solid rgba(217, 210, 195, 0.3)`,
          `border-right: 1px solid rgba(217, 210, 195, 0.3)`,
          `border-bottom: 1px solid rgba(217, 210, 195, 0.3)`,
          `padding: 6px 8px`,
          `color: #1f3730`,
          `font-weight: bold`,
          `font-size: 11px`,
          `line-height: 1.25`,
        ].join(';');
        document.body.appendChild(ghost);

        element.style.opacity = "0.35";
        element.style.pointerEvents = "none";
      }

      if (moved) {
        ghostX = dx;
        ghostY = dy;
        if (!rafId) rafId = requestAnimationFrame(applyGhostTransform);
        updateDropPreview(getCalendarDrop(moveEvent));

        // 自由排序：悬停在其他卡片上时进行换位，但加入节流防抖，避免动画中途多次触发回跳
        const hoverTarget = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
        const otherCard = hoverTarget?.closest("[data-card-id]");
        if (otherCard) {
          const otherId = otherCard.getAttribute("data-card-id");
          const now = Date.now();
          // 只有在：①目标是不同的卡片 ②不是刚刚已经换过的同一张 ③距离上次换位超过 280ms（动画时长）
          if (
            otherId &&
            otherId !== item.id &&
            (otherId !== lastReorderedId || now - lastReorderTime > 280)
          ) {
            lastReorderedId = otherId;
            lastReorderTime = now;
            onReorderTasks(item.id, otherId);
          }
        }
      }
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      element.releasePointerCapture(event.pointerId);
      if (rafId) cancelAnimationFrame(rafId);
      updateDropPreview(null);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      if (ghost && ghost.parentNode) {
        ghost.parentNode.removeChild(ghost);
      }

      element.style.opacity = "";
      element.style.pointerEvents = "";

      if (!moved) return;

      const drop = getCalendarDrop(upEvent);
      if (!drop) return;
      await onDropToCalendar(item.title, item.type, drop, item.itemId, item.id);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  const setRefs = (el: HTMLDivElement | null) => {
    cardRef.current = el;
    if (innerRef) innerRef(el);
  };

  return (
    <div
      className={`group relative select-none rounded-md border border-[#d9d2c3]/30 border-l-[3.5px] border-l-[#2f6f73] bg-[#f0f6f4] text-[#1f3730] px-4 py-3 shadow-sm hover:bg-[#e4eee9] transition-all cursor-grab active:cursor-grabbing ${
        isSwapping ? "animate-swap" : ""
      }`}
      ref={setRefs}
      onPointerDown={onPointerDown}
      onDoubleClick={() => setIsEditing(true)}
      onContextMenu={handleContextMenu}
      data-card-id={item.id}
    >
      <div className="flex min-w-0 w-full items-start gap-1.5 leading-tight h-full pt-0.5">
        {isEditing ? (
          <input
            autoFocus
            className="w-full h-8 rounded border border-[#cfc7b6] px-2 py-1 text-[13px] font-semibold outline-none focus:border-[#23352d] bg-white text-[#23352d]"
            onBlur={commitTitle}
            onChange={(event) => setDraftTitle(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitTitle();
              if (event.key === "Escape") {
                setDraftTitle(item.title);
                setIsEditing(false);
              }
            }}
            value={draftTitle}
          />
        ) : (
          <span className="font-bold flex-1 text-[13px] sm:text-[13.5px] text-left break-all select-none leading-relaxed">
            {item.title}
          </span>
        )}
      </div>
    </div>
  );
}

// ==================== 4. 日历网格中的日程块渲染：左键编辑与右键物理删除 ====================

/** Hover 浮层：展示完整标题+时间，限宽卡片下的可读能力保障 */
/*
function ScheduleHoverPopover({
  schedule,
  isSrs,
  anchorRef,
}: {
  schedule: Schedule;
  isSrs: boolean;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = 220;
    const spaceRight = window.innerWidth - rect.right;
    const left = spaceRight >= popW + 8
      ? rect.right + 6
      : rect.left - popW - 6;
    setPos({ top: rect.top, left });
  }, [anchorRef]);

  if (!pos) return null;

  return (
    <div
      className={`fixed z-[9998] pointer-events-none rounded-lg shadow-xl border text-xs px-3 py-2.5 max-w-[220px] ${
        isSrs
          ? "bg-[#fdf5f3] border-[#e8b4aa] text-[#5c2a1e]"
          : "bg-[#f3f8f6] border-[#a8cfc5] text-[#1f3730]"
      }`}
      style={{ top: pos.top, left: pos.left }}
    >
      <div className="font-bold leading-snug break-words">{schedule.title}</div>
      <div className="mt-1 opacity-70 font-medium tabular-nums">
        {formatTime(schedule.start_time)}–{formatTime(schedule.end_time)}
      </div>
    </div>
  );
}
*/

function ScheduleBlock({
  schedule,
  position,
  onMoveSchedule,
  onResizeSchedule,
  onOpenEditor,
  onConfirmDelete,
  updateDropPreview,
  mode,
}: {
  schedule: Schedule;
  position: { height: number; left: number; top: number; width: number } | null;
  onMoveSchedule: (schedule: Schedule, slot: DropSlot) => Promise<void>;
  onResizeSchedule: (schedule: Schedule, durationMinutes: number) => Promise<void>;
  onOpenEditor: (schedule: Schedule) => void;
  onConfirmDelete: (id: string, title: string) => void;
  updateDropPreview: (slot: DropSlot | null) => void;
  mode: CalendarMode;
}) {
  const blockRef = useRef<HTMLButtonElement | null>(null);
  // 实际像素宽度，用于三级内容渲染决策
  const [pixelWidth, setPixelWidth] = useState<number>(999);

  useEffect(() => {
    const el = blockRef.current;
    if (!el) return;
    // 初始化时读取实际宽度
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setPixelWidth(Math.round(entry.contentRect.width));
      }
    });
    observer.observe(el);
    setPixelWidth(el.offsetWidth);
    return () => observer.disconnect();
  }, []);

  if (!position) return null;

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button === 2) return; // 拦截右键，由 onContextMenu 集中处理
    if (event.detail > 1) return;

    const element = blockRef.current;
    if (!element) return;

    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let rafId = 0;
    let ghostX = 0;
    let ghostY = 0;
    let ghost: HTMLElement | null = null;

    element.setPointerCapture(event.pointerId);

    const applyGhostTransform = () => {
      rafId = 0;
      if (ghost) ghost.style.transform = `translate3d(${ghostX}px, ${ghostY}px, 0px)`;
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        moved = true;
        // 创建幽灵克隆节点挂到 body，避免 overflow:hidden 裁剪产生鬼影
        ghost = element.cloneNode(true) as HTMLElement;
        const rect = element.getBoundingClientRect();
        ghost.style.cssText = [
          `position:fixed`,
          `left:${rect.left}px`,
          `top:${rect.top}px`,
          `width:${rect.width}px`,
          `height:${rect.height}px`,
          `margin:0`,
          `pointer-events:none`,
          `z-index:9999`,
          `opacity:0.88`,
          `box-shadow:0 8px 24px rgba(0,0,0,0.18)`,
          `transform:translate3d(0,0,0)`,
          `transition:none`,
          `will-change:transform`,
          `border-radius:6px`,
        ].join(';');
        document.body.appendChild(ghost);
        // 原卡片半透明占位
        element.style.opacity = "0.35";
        element.style.pointerEvents = "none";
      }

      if (moved) {
        ghostX = dx;
        ghostY = dy;
        if (!rafId) rafId = requestAnimationFrame(applyGhostTransform);
        updateDropPreview(getCalendarDrop(moveEvent));
      }
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      element.releasePointerCapture(event.pointerId);
      if (rafId) cancelAnimationFrame(rafId);
      updateDropPreview(null);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      // 移除幽灵克隆
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);

      // 恢复原卡片
      element.style.opacity = "";
      element.style.pointerEvents = "";

      if (!moved) {
        // 左键单击打开编辑
        onOpenEditor(schedule);
        return;
      }
      const drop = getCalendarDrop(upEvent);
      if (!drop) return;

      // 松手后让卡片丝滑滑向目标行（采用 Ease-Out-Expo 指数级无过冲弹性动画）
      const targetTopPx = (drop.minutes / 60) * hourHeight;
      element.style.transition = "top 0.32s cubic-bezier(0.16, 1, 0.3, 1), left 0.32s cubic-bezier(0.16, 1, 0.3, 1)";
      element.style.top = `${targetTopPx}px`;

      await onMoveSchedule(schedule, drop);
      element.style.transition = "";
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  const onResizePointerDown = (event: React.PointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    const startY = event.clientY;
    const originalDuration = Math.max(
      minDurationMinutes,
      (schedule.end_time - schedule.start_time) / 60_000,
    );

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaMinutes = Math.round(
        ((moveEvent.clientY - startY) / hourHeight) * 60 / snapMinutes,
      ) * snapMinutes;
      const nextDuration = Math.max(minDurationMinutes, originalDuration + deltaMinutes);
      const nextHeight = (nextDuration / 60) * hourHeight;
      const element = blockRef.current;
      if (element) {
        element.style.height = `${nextHeight}px`;
      }
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      const deltaMinutes = Math.round(
        ((upEvent.clientY - startY) / hourHeight) * 60 / snapMinutes,
      ) * snapMinutes;
      await onResizeSchedule(schedule, originalDuration + deltaMinutes);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  // 右键快捷删除日程
  const handleContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onConfirmDelete(schedule.id, schedule.title);
  };

  const isSrs = schedule.type === "srs_review";
  const isCompleted = schedule.status === "completed";
  // hourHeight=72，30分钟卡片高度=(30/60)*72=36px
  const isShort = position.height <= 42;
  // 三级宽度感知渲染：宽>=100 正常，60-99 隐藏图标，<60 纯色条(无文字)
  const isNarrow = pixelWidth < 100;
  const isTiny = pixelWidth < 60;
  // 整周视图下，所有单个卡片与并列卡片皆支持 Hover 气泡弹出完整详情，确保边界可读性
  // const needsPopover = mode === "week" || isTiny || (isNarrow && isShort);

  return (
    <button
      className={`pointer-events-auto absolute transform-gpu cursor-grab touch-none select-none overflow-hidden rounded-md text-left text-xs transition-colors duration-150 border border-[#d9d2c3]/30 border-l-0 active:cursor-grabbing ${
        isShort ? "px-1.5 py-0.5" : "px-2 py-1"
      } ${
        isSrs
          ? "bg-[#f7ece9] border-l-[3.5px] border-l-[#bc5f4d] text-[#5c2a1e] hover:bg-[#f3ded9]"
          : "bg-[#f0f6f4] border-l-[3.5px] border-l-[#2f6f73] text-[#1f3730] hover:bg-[#e4eee9]"
      } ${isCompleted ? "opacity-75" : ""}`}
      onDoubleClick={() => onOpenEditor(schedule)}
      onPointerDown={onPointerDown}
      onContextMenu={handleContextMenu}
      ref={blockRef}
      style={{
        height: Math.max(position.height, 24),
        left: `${position.left}%`,
        top: position.top,
        width: `${position.width}%`,
        transition: "top 0.32s cubic-bezier(0.16, 1, 0.3, 1), left 0.32s cubic-bezier(0.16, 1, 0.3, 1), width 0.32s cubic-bezier(0.16, 1, 0.3, 1)",
      }}
      type="button"
    >
      {mode === "week" ? (
        // 整周视图排版：根据不同高度自适应渲染，不显示闹钟图标以换取最宽、最清爽的阅读空间
        isShort ? (
          // 半卡片 (高度 <= 42px，通常为30分钟)：保持极简单行且弹性垂直居中，不占高
          <div className="flex min-w-0 w-full items-center gap-1 leading-none h-full justify-center">
            <span className={`truncate font-bold flex-1 text-[10px] sm:text-[11px] ${isCompleted ? "line-through opacity-60" : ""}`}>
              {schedule.title}
            </span>
          </div>
        ) : (
          // 标准/高卡片 (高度 > 42px，通常为1小时或更高)：顶部对齐，完美支持多行折行 (line-clamp)
          <div className="flex min-w-0 w-full items-start gap-1.5 leading-tight h-full pt-0.5">
            <span className={`font-bold flex-1 text-[10.5px] sm:text-[11.5px] text-left break-all ${
              position.height >= 140 ? "line-clamp-5" : position.height >= 100 ? "line-clamp-3" : "line-clamp-2"
            } ${isCompleted ? "line-through opacity-60" : ""}`}>
              {schedule.title}
            </span>
          </div>
        )
      ) : isTiny ? (
        // 极简模式 (<60px)：仅左側强调色条，无文字
        null
      ) : isNarrow ? (
        // 紧凑模式 (60-99px)：隐藏图标，仅文字
        <div className="flex min-w-0 flex-col gap-0 leading-none">
          <span className={`truncate font-bold text-[10px] ${isCompleted ? "line-through" : ""}`}>
            {schedule.title}
          </span>
          {!isShort && (
            <span className="opacity-65 text-[9px] tabular-nums mt-0.5">
              {formatTime(schedule.start_time)}
            </span>
          )}
        </div>
      ) : isShort ? (
        // 半卡片 (高度<=42px且宽>=100px)：单行内容
        <div className="flex min-w-0 w-full items-center gap-1 leading-none">
          {pixelWidth >= 160 && (
            <AlarmClock size={10} className="shrink-0 opacity-75" />
          )}
          <span className={`truncate font-bold flex-1 ${isCompleted ? "line-through" : ""}`}>
            {schedule.title}
          </span>
          {pixelWidth >= 160 ? (
            <span className="ml-auto shrink-0 whitespace-nowrap opacity-65 text-[9px] tabular-nums">
              {formatTime(schedule.start_time)}–{formatTime(schedule.end_time)}
            </span>
          ) : pixelWidth >= 115 ? (
            <span className="ml-auto shrink-0 whitespace-nowrap opacity-65 text-[9px] tabular-nums">
              {formatTime(schedule.start_time)}
            </span>
          ) : null}
        </div>
      ) : (
        // 标准模式 (宽>=100px且高度>42px)：双行布局
        <>
          <div className="flex min-w-0 items-center gap-1 font-bold">
            <AlarmClock size={12} className="shrink-0" />
            <span className={`truncate flex-1 ${isCompleted ? "line-through" : ""}`}>
              {schedule.title}{isCompleted && " ✓"}
            </span>
          </div>
          <div className="time-row truncate opacity-75 text-[10px] font-medium mt-0.5 tabular-nums">
            {formatTime(schedule.start_time)} – {formatTime(schedule.end_time)}
          </div>
        </>
      )}
      <span
        aria-label="调整时长"
        className="absolute bottom-0 left-0 right-0 h-1.5 cursor-ns-resize"
        onPointerDown={onResizePointerDown}
        role="separator"
      />
    </button>
  );
}

// ==================== 5. 下拉选择框与输入框像素级完美对齐的编辑器 ====================
function ScheduleEditorModal({
  schedule,
  dbItems = [],
  onClose,
  onSave,
  onDelete,
  onStartFocus,
}: {
  schedule: Schedule;
  dbItems: Array<{ id: string; title: string | null; type: string }>;
  onClose: () => void;
  onSave: (updated: {
    title: string;
    type: ScheduleType;
    status: ScheduleStatus;
    item_id: string | null;
    start_time: number;
    end_time: number;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
  onStartFocus: (id: string) => void;
}) {
  const safeDbItems = dbItems || [];
  const [title, setTitle] = useState(schedule.title);
  const [type, setType] = useState<ScheduleType>(schedule.type);
  const [status, setStatus] = useState<ScheduleStatus>(schedule.status);
  const [itemId, setItemId] = useState<string | null>(schedule.item_id);
  const [startTime, setStartTime] = useState(() => formatLocalDatetime(schedule.start_time));
  const [endTime, setEndTime] = useState(() => formatLocalDatetime(schedule.end_time));

  const handleSave = () => {
    const startMs = new Date(startTime).getTime();
    const endMs = new Date(endTime).getTime();
    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      alert("请填写合法的起止时间段！结束时间必须大于开始时间。");
      return;
    }
    void onSave({
      title: title.trim() || "未命名日程",
      type,
      status,
      item_id: itemId || null,
      start_time: startMs,
      end_time: endMs,
    });
  };

  // 统一声明像素级一致的 Input 与 Select 样式类，彻底干掉高低不一的偏差
  const elementClassName = "w-full h-10 border border-[#cfc7b6] rounded-md px-3 text-xs font-semibold outline-none focus:border-[#2f6f73] bg-white text-[#23352d] box-sizing-border-box transition-all";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#101410]/50 backdrop-blur-sm px-4">
      <div className="relative w-full max-w-md bg-white rounded-xl border border-[#d9d2c3] p-5 shadow-2xl animate-scaleUp text-[#23352d]">
        <button
          className="absolute right-4 top-4 text-[#8a938c] hover:text-[#435047] transition-colors"
          onClick={onClose}
          type="button"
        >
          <X size={18} />
        </button>

        <h2 className="text-base font-bold mb-4 pb-2 border-b border-[#eee8dc] flex items-center gap-1.5 text-[#23352d]">
          <Settings size={16} className="text-[#2f6f73]" /> 日程属性深度配置
        </h2>

        <div className="space-y-4 text-xs font-bold">
          {/* 标题 */}
          <div>
            <label className="block mb-1 text-[#647067] font-semibold">日程标题</label>
            <input
              className={elementClassName}
              onChange={(e) => setTitle(e.target.value)}
              value={title}
            />
          </div>

          {/* 类型和状态并排 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 text-[#647067] font-semibold">日程性质</label>
              <select
                className={elementClassName}
                onChange={(e) => setType(e.target.value as ScheduleType)}
                value={type}
              >
                <option value="normal">📅 日常待办</option>
                <option value="srs_review">💡 SRS复习</option>
              </select>
            </div>
            <div>
              <label className="block mb-1 text-[#647067] font-semibold">执行状态</label>
              <select
                className={elementClassName}
                onChange={(e) => setStatus(e.target.value as ScheduleStatus)}
                value={status}
              >
                <option value="pending">⏳ 进行中/待办</option>
                <option value="completed">✓ 已打勾/完成</option>
              </select>
            </div>
          </div>

          {/* Knowledge Link */}
          <div>
            <label className="block mb-1 text-[#647067] flex items-center gap-1 font-semibold">
              <FolderHeart size={13} className="text-[#bc5f4d]" /> Knowledge Link (知识库绑定)
            </label>
            <select
              className={elementClassName}
              onChange={(e) => setItemId(e.target.value || null)}
              value={itemId || ""}
            >
              <option value="">-- 未关联知识笔记 --</option>
              {safeDbItems.map((it) => (
                <option key={it.id} value={it.id}>
                  📝 {it.title || "未命名卡片"}
                </option>
              ))}
            </select>
          </div>

          {/* 开始和结束时间 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 text-[#647067] font-semibold">开始时间</label>
              <input
                className={elementClassName}
                onChange={(e) => setStartTime(e.target.value)}
                type="datetime-local"
                value={startTime}
              />
            </div>
            <div>
              <label className="block mb-1 text-[#647067] font-semibold">结束时间</label>
              <input
                className={elementClassName}
                onChange={(e) => setEndTime(e.target.value)}
                type="datetime-local"
                value={endTime}
              />
            </div>
          </div>

          {/* 累计专注时间 */}
          <div className="bg-[#fbfaf7] border border-[#e5ded1] rounded-md p-2.5 text-[#647067] flex justify-between items-center text-[10px] font-semibold shadow-inner">
            <span>专注资产沉淀</span>
            <span className="font-bold text-[#2f6f73]">
              🍅 已累积专注：{(schedule.focus_duration / 60).toFixed(1)} 分钟 ({schedule.focus_duration} 秒)
            </span>
          </div>
        </div>

        {/* 底部按钮栏 */}
        <div className="mt-6 pt-3 border-t border-[#eee8dc] flex items-center justify-between gap-2">
          <button
            className="h-10 px-3 bg-red-50 text-red-600 rounded-md font-bold hover:bg-red-100 flex items-center gap-1.5 transition text-xs"
            onClick={onDelete}
            type="button"
          >
            <Trash2 size={14} /> 删除
          </button>

          <div className="flex gap-2">
            <button
              className="h-10 px-4 bg-[#23352d] text-white rounded-md font-bold hover:bg-[#1a2922] transition text-xs shadow-sm"
              onClick={handleSave}
              type="button"
            >
              保存修改
            </button>
            <button
              className="h-10 px-4 bg-[#2f6f73] text-white rounded-md font-bold hover:bg-[#25585b] flex items-center gap-1.5 transition text-xs shadow-sm shadow-[#2f6f73]/20"
              onClick={() => onStartFocus(schedule.id)}
              type="button"
            >
              ⏱️ 开始专注
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==================== 🛠️ 辅助计算工具函数 ====================
function getWeekStart(date: Date) {
  const result = startOfDay(date);
  const day = result.getDay() || 7;
  result.setDate(result.getDate() - day + 1);
  return result;
}

function startOfDay(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function addDays(date: Date, daysToAdd: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + daysToAdd);
  return result;
}

function dateAtMinutes(date: Date, minutes: number) {
  const result = startOfDay(date);
  result.setMinutes(minutes);
  return result;
}

function formatDate(date: Date) {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp));
}

function formatLocalDatetime(timestamp: number) {
  const date = new Date(timestamp);
  const offset = date.getTimezoneOffset();
  const adjusted = new Date(date.getTime() - offset * 60 * 1000);
  return adjusted.toISOString().slice(0, 16);
}

async function persistScheduleTime(
  schedule: Schedule,
  start: Date,
  end: Date,
  saveSchedule: (input: {
    id?: string | null;
    item_id?: string | null;
    title: string;
    start_time: number;
    end_time: number;
    type: ScheduleType;
    status?: ScheduleStatus;
  }) => Promise<Schedule>,
) {
  await saveSchedule({
    id: schedule.id,
    item_id: schedule.item_id,
    title: schedule.title,
    type: schedule.type,
    status: schedule.status,
    start_time: start.getTime(),
    end_time: end.getTime(),
  });
}

function getCalendarDrop(event: PointerEvent): DropSlot | null {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const calendar = target?.closest("[data-calendar-grid]");
  if (!calendar) return null;

  const rect = calendar.getBoundingClientRect();
  const x = event.clientX - rect.left - timeAxisWidth;
  const y = event.clientY - rect.top;
  if (x < 0 || y < 0) return null;

  const dayCount = Number(calendar.getAttribute("data-calendar-days-count") ?? 1);
  const dayWidth = (rect.width - timeAxisWidth) / dayCount;
  const rawMinutes = (y / hourHeight) * 60;
  return {
    dayIndex: Math.max(0, Math.min(dayCount - 1, Math.floor(x / dayWidth))),
    minutes: Math.max(
      0,
      Math.min(23 * 60 + 30, Math.round(rawMinutes / snapMinutes) * snapMinutes),
    ),
  };
}

function getVisibleDates(mode: CalendarMode, today: Date, weekStart: Date) {
  if (mode === "day") {
    return [today];
  }

  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

function ModeButton({
  active,
  icon,
  label,
  onClick,
  shortLabel,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
  shortLabel?: string;
}) {
  return (
    <button
      className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1 rounded px-2 py-1.5 text-xs sm:flex-none sm:px-3 transition-all duration-150 ${
        active ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]"
      }`}
      onClick={onClick}
      type="button"
    >
      <span className="hidden sm:inline-flex">{icon}</span>
      <span className="truncate sm:hidden">{shortLabel ?? label}</span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

// 自定义精美确认对话框组件，彻底消除 “localhost” 浏览器的强行提示
function CustomConfirmModal({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-[#101410]/50 backdrop-blur-sm px-4">
      <div className="w-full max-w-sm bg-white rounded-xl border border-[#d9d2c3] p-5 shadow-2xl animate-scaleUp text-[#23352d]">
        <h3 className="text-sm font-bold mb-2 text-[#23352d]">{title}</h3>
        <p className="text-xs text-[#647067] leading-relaxed mb-5">{message}</p>
        <div className="flex justify-end gap-2.5">
          <button
            className="h-9 px-4 border border-[#cfc7b6] hover:bg-[#f5f2eb] rounded-md font-bold text-xs transition text-[#435047] active:scale-95"
            onClick={onCancel}
            type="button"
          >
            取消
          </button>
          <button
            className="h-9 px-4 bg-red-600 hover:bg-red-700 text-white rounded-md font-bold text-xs transition shadow-sm active:scale-95"
            onClick={onConfirm}
            type="button"
          >
            确定
          </button>
        </div>
      </div>
    </div>
  );
}

// 物理时间轴的“生活美学温度表盘”配置，赋予刻度尺生命力
function getHourAesthetic(hour: number): { icon: React.ReactNode; label: string } | null {
  if (hour === 7) return { icon: <MorningIcon />, label: "清晨" };
  if (hour === 12) return { icon: <NoonIcon />, label: "正午" };
  if (hour === 18) return { icon: <SunsetIcon />, label: "黄昏" };
  if (hour === 22) return { icon: <NightIcon />, label: "深夜" };
  return null;
}
