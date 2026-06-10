import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarDays,
  Check,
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
  Save,
} from "lucide-react";
import { useChronosStore } from "../store/useChronosStore";
import { Inbox, Clock } from "lucide-react";
import { TaskIcon, PomodoroIcon, SrsIcon } from "./icons";
import { Schedule, ScheduleStatus, ScheduleType, Flashcard, NotebookOutlineNode, Task, MonthPlanningSummary, DailyRecommendation } from "../utils/tauriBridge";
import InlineMarkdown from "./InlineMarkdown";

type CalendarMode = "day" | "week" | "month";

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
  itemId?: string | null;
  taskId?: string | null;
  parentId?: string | null;
  progress?: number;
  manualProgress?: number;
  completedSubtasks?: number;
  totalSubtasks?: number;
  status?: ScheduleStatus;
}

interface KnowledgeItem {
  id: string;
  title: string | null;
  type: string;
  preview_text?: string | null;
  updated_at?: number | null;
  card_count?: number;
  due_count?: number;
}

interface KnowledgeOutlineNode extends NotebookOutlineNode {
  item_title?: string | null;
}

function taskToRoutineItem(task: Task): RoutineItem {
  return {
    id: task.id,
    title: task.title,
    type: "normal",
    count: 1,
    accent: "bg-[#2f6f73]",
    taskId: task.id,
    parentId: task.parent_id,
    progress: task.progress,
    manualProgress: task.manual_progress,
    completedSubtasks: task.completed_subtasks,
    totalSubtasks: task.total_subtasks,
    status: task.status,
  };
}

const weekdayLabels = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const hours = Array.from({ length: 24 }, (_, index) => index);
const hourHeight = 72;
const timeAxisWidth = 64;
const snapMinutes = 30;
const defaultDurationMinutes = 30;
const minDurationMinutes = 30;
const legacyRoutineTaskIds = new Set([
  "routine-1",
  "routine-2",
  "routine-3",
  "routine-4",
  "routine-5",
]);
const legacyRoutineTaskTitleFragments = [
  "超市采购蔬菜与日常物资",
  "健身房有氧训练",
  "处理并回复未读紧急邮件",
  "产品开发线项目周会",
  "办公桌物理归类与断舍离",
];
const legacyRoutineTasksStorageKey = "chronoslearn.routineTasks";
const legacyRoutineTasksMigratedKey = "chronoslearn.routineTasksMigrated";

function isLegacyRoutineTask(task: Pick<RoutineItem, "id" | "title">) {
  return (
    legacyRoutineTaskIds.has(task.id) ||
    legacyRoutineTaskTitleFragments.some((fragment) => task.title.includes(fragment))
  );
}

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

interface ScrollMemory {
  top: number | null;
  mode: string | null;
  datesKey: string | null;
}

const globalScrollMemory: ScrollMemory = {
  top: null,
  mode: null,
  datesKey: null,
};

const getDefaultScrollTop = () => {
  const currentHour = new Date().getHours();
  // 默认滚动到当前时间的前2小时，若过早则滚动到 0 (每个小时 hourHeight = 72 像素)
  return Math.max(0, (currentHour - 2) * 72);
};

export default function CalendarGrid({
  onStartFocus,
}: {
  onStartFocus: (scheduleId: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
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
  const [isScrollReady] = useState(true); // 默认置为 true，彻底消除切换页面时的白闪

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
    tasks = [],
    outlines = [],
    monthPlanning = [],
    dailyRecommendations = [],
    scheduleRules = [],
    loadSchedulesBetween,
    loadMonthPlanning,
    loadDailyRecommendations,
    loadScheduleRules,
    saveScheduleRule,
    saveSchedule,
    loadTasks,
    saveTask,
    completeTask,
    removeTask,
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

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      const topVal = container.scrollTop;
      setScrollTop(topVal);

      // 高频且实时保存当前垂直滚动位置，确保切换视图后再切回来时能够毫秒级还原，消除一切抖动
      globalScrollMemory.top = topVal;
      globalScrollMemory.mode = mode;
      globalScrollMemory.datesKey = visibleDates.map((d) => d.getTime()).join(",");
    };

    setScrollTop(container.scrollTop);
    container.addEventListener("scroll", handleScroll);

    return () => {
      container.removeEventListener("scroll", handleScroll);
    };
  }, [mode, visibleDates]);

  const visibleStartTime = visibleDates[0].getTime();
  const visibleEndTime = addDays(visibleDates[visibleDates.length - 1], 1).getTime();
  const calendarMinWidth = mode === "day" ? timeAxisWidth + 240 : 0;
  const gridTemplateColumns = mode === "week"
    ? `${timeAxisWidth}px repeat(${visibleDates.length}, minmax(0, 1fr))`
    : `${timeAxisWidth}px repeat(${visibleDates.length}, minmax(240px, 1fr))`;

  const scheduledTaskIds = useMemo(
    () => new Set(
      schedules
        .map((s) => s.task_id)
        .filter((id): id is string => !!id),
    ),
    [schedules],
  );

  const routineTasks = useMemo<RoutineItem[]>(() => {
    return tasks
      .filter((task) => !task.archived_at && !task.parent_id && !scheduledTaskIds.has(task.id))
      .map(taskToRoutineItem);
  }, [scheduledTaskIds, tasks]);

  const routineSubtasksByParent = useMemo(() => {
    const grouped = new Map<string, RoutineItem[]>();
    tasks
      .filter((task) => !task.archived_at && !!task.parent_id && !scheduledTaskIds.has(task.id))
      .forEach((task) => {
        const parentId = task.parent_id;
        if (!parentId) return;
        const children = grouped.get(parentId) ?? [];
        children.push(taskToRoutineItem(task));
        grouped.set(parentId, children);
      });
    return grouped;
  }, [scheduledTaskIds, tasks]);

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
    void loadTasks();
    void loadScheduleRules();
  }, [loadScheduleRules, loadTasks]);

  useEffect(() => {
    const stored = window.localStorage.getItem(legacyRoutineTasksStorageKey);
    if (!stored) return;
    if (tasks.length > 0 || window.localStorage.getItem(legacyRoutineTasksMigratedKey) === "true") {
      window.localStorage.removeItem(legacyRoutineTasksStorageKey);
      window.localStorage.setItem(legacyRoutineTasksMigratedKey, "true");
      return;
    }
    try {
      const legacyTasks = (JSON.parse(stored) as RoutineItem[]).filter(
        (task) => !isLegacyRoutineTask(task),
      );
      legacyTasks.forEach((task, index) => {
        void saveTask({
          id: task.id,
          title: task.title,
          status: "pending",
          order_index: index,
        });
      });
      window.localStorage.removeItem(legacyRoutineTasksStorageKey);
      window.localStorage.setItem(legacyRoutineTasksMigratedKey, "true");
    } catch (e) {
      console.error("迁移本地任务池失败:", e);
      window.localStorage.setItem(legacyRoutineTasksMigratedKey, "true");
    }
  }, [saveTask, tasks.length]);

  useEffect(() => {
    window.localStorage.setItem("chronoslearn.archivedTasks", JSON.stringify(archivedTasks));
  }, [archivedTasks]);

  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const closeMobilePoolDuringDrag = useCallback(() => {
    setIsPoolOpen(false);
  }, []);

  useEffect(() => {
    void loadSchedulesBetween(visibleStartTime, visibleEndTime);
  }, [loadSchedulesBetween, visibleEndTime, visibleStartTime]);

  useEffect(() => {
    if (mode !== "month") return;
    void loadMonthPlanning(visibleStartTime, visibleEndTime);
  }, [loadMonthPlanning, mode, visibleEndTime, visibleStartTime]);

  useEffect(() => {
    const dayStart = startOfDay(now).getTime();
    const dayEnd = addDays(startOfDay(now), 1).getTime();
    void loadDailyRecommendations(dayStart, dayEnd);
  }, [loadDailyRecommendations, now]);

  // 1. 同步恢复或计算初始位置，确保首帧直达目标，杜绝任何视觉回弹或抖动
  useLayoutEffect(() => {
    const body = scrollRef.current;
    if (!body) return;

    const datesKey = visibleDates.map((d) => d.getTime()).join(",");
    let targetTop: number | null = null;

    // 如果记忆中的模式和日期段与当前一致，同步瞬时恢复！
    if (globalScrollMemory.mode === mode && globalScrollMemory.datesKey === datesKey) {
      if (globalScrollMemory.top !== null) {
        targetTop = globalScrollMemory.top;
      }
    } else {
      // 否则，按初始默认定位：垂直对齐工作时段前2小时
      targetTop = getDefaultScrollTop();
    }

    const applyScroll = () => {
      const container = scrollRef.current;
      if (!container) return;

      const top = targetTop;

      if (top !== null) {
        container.scrollTop = top;
      }
    };

    // 第一阶段：立即同步恢复（首帧绘制，零延迟）
    applyScroll();

    // 第二阶段：在帧渲染前再次尝试恢复，防御浏览器对动态加载子节点的 Clamping 夹取
    const rafId = requestAnimationFrame(applyScroll);

    // 第三阶段：在极其微小的延迟（60ms）后做最终定位锁定，应对所有子组件完全挂载撑开后的真实高度
    const timerId = setTimeout(applyScroll, 60);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
    };
  }, [mode, visibleDates]);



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
    const list = [...routineTasks];
    const dIdx = list.findIndex(t => t.id === draggedId);
    const hIdx = list.findIndex(t => t.id === hoveredId);
    if (dIdx === -1 || hIdx === -1 || dIdx === hIdx) return;
    const [dragged] = list.splice(dIdx, 1);
    list.splice(hIdx, 0, dragged);
    list.forEach((task, index) => {
      void saveTask({
        id: task.id,
        parent_id: task.parentId ?? null,
        title: task.title,
        status: task.status ?? "pending",
        order_index: index,
      });
    });
  };

  const deleteTask = (id: string) => {
    void removeTask(id);
  };

  const createSchedule = async (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId: string | null = null,
    cardId?: string,
    knowledgeRefType?: "item" | "outline",
    knowledgeRefId?: string,
  ) => {
    const start = dateAtMinutes(visibleDates[slot.dayIndex], slot.minutes);
    const end = new Date(start.getTime() + defaultDurationMinutes * 60_000);

    await saveSchedule({
      title,
      type,
      start_time: start.getTime(),
      end_time: end.getTime(),
      item_id: itemId,
      task_id: cardId && !itemId ? cardId : null,
      knowledge_ref_type: knowledgeRefType ?? (itemId ? "item" : null),
      knowledge_ref_id: knowledgeRefId ?? itemId,
    });
  };

  const scheduleRecommendation = async (recommendation: DailyRecommendation) => {
    const start = dateAtMinutes(
      startOfDay(now),
      recommendation.kind.startsWith("review_") ? 20 * 60 : 9 * 60,
    );
    const end = new Date(start.getTime() + recommendation.estimated_minutes * 60_000);
    await saveSchedule({
      title: recommendation.title,
      type: recommendation.kind.startsWith("review_") ? "srs_review" : "normal",
      start_time: start.getTime(),
      end_time: end.getTime(),
      item_id: recommendation.item_id ?? null,
      task_id: recommendation.task_id ?? null,
      knowledge_ref_type: recommendation.knowledge_ref_type ?? null,
      knowledge_ref_id: recommendation.knowledge_ref_id ?? null,
    });
  };

  const createDailyRuleFromRecommendation = async (recommendation: DailyRecommendation) => {
    const startMinutes = recommendation.kind.startsWith("review_") ? 20 * 60 : 9 * 60;
    await saveScheduleRule({
      title: recommendation.title,
      task_id: recommendation.task_id ?? null,
      item_id: recommendation.item_id ?? null,
      knowledge_ref_type: recommendation.knowledge_ref_type ?? null,
      knowledge_ref_id: recommendation.knowledge_ref_id ?? null,
      frequency: recommendation.kind.startsWith("review_") ? "flexible_daily" : "daily",
      weekdays: null,
      start_date: startOfDay(now).getTime(),
      end_date: null,
      start_minutes: startMinutes,
      duration_minutes: recommendation.estimated_minutes,
      type: recommendation.kind.startsWith("review_") ? "srs_review" : "normal",
      is_enabled: true,
    });
    await loadSchedulesBetween(visibleStartTime, visibleEndTime);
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

  const updateDropPreview = (slot: DropSlot | null, durationMinutes?: number) => {
    const preview = previewRef.current;
    if (!preview) return;

    if (!slot) {
      preview.hidden = true;
      return;
    }

    const duration = durationMinutes ?? defaultDurationMinutes;

    preview.hidden = false;
    preview.style.height = `${(duration / 60) * hourHeight}px`;
    preview.style.left = `${(slot.dayIndex / visibleDates.length) * 100}%`;
    preview.style.top = `${(slot.minutes / 60) * hourHeight}px`;
    preview.style.width = `${100 / visibleDates.length}%`;
  };

  const updateTaskTitle = (id: string, title: string) => {
    const task = routineTasks.find((item) => item.id === id);
    if (!task) return;
    void saveTask({
      id,
      parent_id: task.parentId ?? null,
      title,
      status: task.status ?? "pending",
      manual_progress: task.manualProgress ?? task.progress ?? 0,
      order_index: routineTasks.findIndex((item) => item.id === id),
    });
  };

  const addTask = (title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    void saveTask({
      title: trimmed,
      status: "pending",
      order_index: routineTasks.length,
    });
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

  const [editingRoutine, setEditingRoutine] = useState<RoutineItem | null>(null);
  const [editorAnchor, setEditorAnchor] = useState<DOMRect | null>(null);

  const handleOpenEditor = (schedule: Schedule, rect?: DOMRect) => {
    setEditingSchedule(schedule);
    setEditorAnchor(rect || null);
    setIsEditorOpen(true);
  };

  const handleOpenRoutineEditor = (item: RoutineItem, rect?: DOMRect) => {
    setEditingRoutine(item);
    setEditorAnchor(rect || null);
    setIsEditorOpen(true);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-1 overflow-hidden">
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
        @keyframes slideInLeft {
          from {
            transform: translate3d(-100%, 0, 0);
          }
          to {
            transform: translate3d(0, 0, 0);
          }
        }
        .animate-slideInLeft {
          animation: slideInLeft 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        body.is-dragging .animate-tooltip {
          display: none !important;
        }
        body.is-dragging .mobile-drawer-backdrop {
          background: transparent !important;
          backdrop-filter: none !important;
          opacity: 0 !important;
          pointer-events: none !important;
        }
        body.is-dragging .mobile-drawer-panel {
          pointer-events: none !important;
        }
        .calendar-scroll-body {
          overflow-x: hidden !important;
          overflow-y: scroll !important;
          scrollbar-gutter: stable;
        }
        .calendar-scroll-body::-webkit-scrollbar {
          display: block !important;
          width: 10px !important;
          height: 0 !important;
        }
        .calendar-scroll-body::-webkit-scrollbar-track {
          background: rgba(217, 210, 195, 0.18) !important;
          border-radius: 9999px !important;
        }
        .calendar-scroll-body::-webkit-scrollbar-thumb {
          background-color: rgba(35, 53, 45, 0.32) !important;
          border: 2px solid rgba(255, 253, 249, 0.9) !important;
          border-radius: 9999px !important;
          background-clip: padding-box !important;
        }
        .calendar-scroll-body::-webkit-scrollbar-thumb:hover {
          background-color: rgba(35, 53, 45, 0.52) !important;
        }
      `}} />
      {/* 左侧任务池 */}
      <aside className="hidden w-80 shrink-0 border-r border-[#d9d2c3] bg-[#fbfaf7]/85 p-4 min-[1500px]:flex flex-col min-h-0 overflow-hidden">
        <div className="flex rounded-lg border border-[#cfc7b6]/70 bg-[#fffdf9] p-1 gap-1 mb-4 shrink-0 shadow-sm mr-2">
          <button
            className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
              activeTab === "routine" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
            }`}
            onClick={() => setActiveTab("routine")}
          >
            <TaskIcon size={15} className="inline mr-1 text-[#2f6f73]" /> 任务池
          </button>
          <button
            className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
              activeTab === "knowledge" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
            }`}
            onClick={() => setActiveTab("knowledge")}
          >
            <BookOpen size={15} className="inline mr-1 text-[#2f6f73]" /> 知识库
          </button>
          <button
            className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
              activeTab === "archive" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
            }`}
            onClick={() => setActiveTab("archive")}
          >
            <Inbox size={15} className="inline mr-1 text-[#2f6f73]" /> 归档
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
            onCompleteTask={(id) => void completeTask(id)}
            onOpenRoutineEditor={handleOpenRoutineEditor}
            onDragStart={closeMobilePoolDuringDrag}
          />
        ) : (
          <div className="flex-1 overflow-y-auto min-h-0 pr-1.5">
            {activeTab === "knowledge" ? (
              <KnowledgePool
                items={dbItems}
                outlines={outlines}
                onDropToCalendar={createSchedule}
                getFlashcardsByItem={getFlashcardsByItem}
                updateDropPreview={updateDropPreview}
                onDragStart={closeMobilePoolDuringDrag}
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
      <section className="flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden p-4 bg-[#fffdf9]">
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
            <ModeButton
              active={mode === "month"}
              icon={<BarChart3 size={15} />}
              label="月视图"
              onClick={() => setMode("month")}
            />
          </div>

          <button
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#cfc7b6] bg-[#fffdf9] px-3 py-2 text-sm text-[#435047] sm:w-auto min-[1500px]:hidden mr-[6px]"
            onClick={() => setIsPoolOpen(true)}
            type="button"
          >
            <PanelLeftOpen size={16} />
            任务池
          </button>
        </div>

        {mode === "month" ? (
          <MonthPlanningView
            monthPlanning={monthPlanning}
            recommendations={dailyRecommendations}
            ruleCount={scheduleRules.length}
            today={today}
            visibleDates={visibleDates}
            onScheduleRecommendation={scheduleRecommendation}
            onCreateDailyRule={createDailyRuleFromRecommendation}
          />
        ) : null}

        <div className={`relative min-h-0 flex-1 overflow-hidden ${mode === "month" ? "hidden" : ""}`}>
        <div
          className="calendar-scroll-body h-full min-h-0"
          data-calendar-body-scroll="true"
          ref={scrollRef}
        >
          <div
            className={`rounded-lg border border-[#d9d2c3] bg-[#fffdf9] shadow-sm transition-opacity duration-150 ${
              isScrollReady ? "opacity-100" : "opacity-0"
            }`}
            style={{
              minWidth: calendarMinWidth || "100%",
              width: mode === "week" ? "100%" : undefined,
            }}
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
                    className={`border-r border-[#d9d2c3] px-3 py-3 last:border-r-0 ${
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
                    className={`relative border-r border-[#e5ded1] last:border-r-0 ${
                      isToday ? "bg-[#23352d]/[0.02]" : ""
                    }`}
                    key={date.toISOString()}
                  >
                    {hours.map((hour) => (
                      <div
                        className="calendar-hour border-b border-[#eee8dc]"
                        key={`${date.toISOString()}-${hour}`}
                        style={{ height: hourHeight }}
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

                  // 计算当前时间的垂直像素偏移 (每个小时 hourHeight 像素)
                  const topOffset = ((now.getHours() * 60 + now.getMinutes()) / 60) * hourHeight;
                  
                  // 顶部吸顶日期表头的高度 (大概是 48px)
                  const headerHeight = 48;
                  const viewportHeight = scrollRef.current?.clientHeight || 800;
                  const isAbove = topOffset < scrollTop + headerHeight;
                  const isBelow = topOffset > scrollTop + viewportHeight;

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
                            if (!sched.task_id) {
                              await saveTask({
                                title: sched.title,
                                status: "pending",
                                order_index: 0,
                              });
                            }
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
          {isTodayVisible && (() => {
            const todayIndex = visibleDates.findIndex(
              (d) => startOfDay(d).getTime() === startOfDay(now).getTime()
            );
            if (todayIndex < 0) return null;

            const topOffset = ((now.getHours() * 60 + now.getMinutes()) / 60) * hourHeight;
            const headerHeight = 48;
            const viewportHeight = scrollRef.current?.clientHeight || 800;
            const isAbove = topOffset < scrollTop + headerHeight;
            const isBelow = topOffset > scrollTop + viewportHeight;
            if (!isAbove && !isBelow) return null;

            const scrollToNow = (event: React.MouseEvent) => {
              event.preventDefault();
              event.stopPropagation();
              const container = scrollRef.current;
              if (!container) return;
              const vHeight = container.clientHeight || 800;
              container.scrollTo({
                top: topOffset - vHeight / 2,
                behavior: "smooth",
              });
            };

            const colWidth = 100 / visibleDates.length;
            const colLeft = todayIndex * colWidth;

            return (
              <div
                className="pointer-events-none absolute left-16 right-0 top-1/2 z-30 h-0"
              >
                <div
                  className="flex h-0 items-center justify-center"
                  style={{
                    marginLeft: `${colLeft}%`,
                    width: `${colWidth}%`,
                  }}
                >
                  <button
                    onClick={scrollToNow}
                    type="button"
                    className="pointer-events-auto flex shrink-0 -translate-y-1/2 transform cursor-pointer select-none items-center gap-1.5 rounded-full border border-white/25 bg-[#d97706] px-3.5 py-1.5 text-[11px] font-black leading-none tracking-wide text-white shadow-lg transition-all hover:scale-105 hover:bg-[#b45309] hover:shadow-xl active:scale-95"
                  >
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75"></span>
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white"></span>
                    </span>
                    <span>{isAbove ? "▲ Now" : "▼ Now"}</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 移动端任务池 */}
      {isPoolOpen ? (
        <div className="fixed inset-0 z-50 min-[1500px]:hidden flex justify-start pointer-events-none">
          <button
            aria-label="关闭任务池"
            className="pointer-events-auto mobile-drawer-backdrop absolute inset-0 h-full w-full bg-[#101410]/15 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setIsPoolOpen(false)}
            type="button"
          />
          <aside className="mobile-drawer-panel pointer-events-auto relative w-80 h-full border-r border-[#d9d2c3] bg-[#fbfaf7] p-4 shadow-2xl flex flex-col min-h-0 overflow-hidden animate-slideInLeft">
            <div className="flex rounded-lg border border-[#cfc7b6]/70 bg-[#fffdf9] p-1 gap-1 mb-4 shrink-0 shadow-sm">
              <button
                className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
                  activeTab === "routine" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
                }`}
                onClick={() => setActiveTab("routine")}
              >
                <TaskIcon size={15} className="inline mr-1 text-[#2f6f73]" /> 任务池
              </button>
              <button
                className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
                  activeTab === "knowledge" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
                }`}
                onClick={() => setActiveTab("knowledge")}
              >
                <BookOpen size={15} className="inline mr-1 text-[#2f6f73]" /> 知识库
              </button>
              <button
                className={`flex-1 text-center py-2 text-xs font-bold rounded-md transition-all duration-200 ${
                  activeTab === "archive" ? "bg-[#23352d] text-white shadow-sm" : "text-[#435047] hover:bg-[#eee8dc]/60"
                }`}
                onClick={() => setActiveTab("archive")}
              >
                <Inbox size={15} className="inline mr-1 text-[#2f6f73]" /> 归档
              </button>
            </div>
            
            {activeTab === "routine" ? (
              <TaskPool
                items={routineTasks.map(t => ({ ...t, itemId: null }))}
                onAddTask={addTask}
                onDropToCalendar={async (title, type, slot, itemId, cardId, knowledgeRefType, knowledgeRefId) => {
                  await createSchedule(title, type, slot, itemId, cardId, knowledgeRefType, knowledgeRefId);
                  setIsPoolOpen(false);
                }}
                onUpdateTitle={updateTaskTitle}
                updateDropPreview={updateDropPreview}
                onDeleteTask={deleteTask}
                onReorderTasks={handleReorderTasks}
                lastSwappedId={lastSwappedId}
                onConfirmDeleteTask={confirmDeleteTask}
                onCompleteTask={(id) => void completeTask(id)}
                onOpenRoutineEditor={handleOpenRoutineEditor}
                onDragStart={closeMobilePoolDuringDrag}
              />
            ) : (
              <div className="flex-1 overflow-y-auto min-h-0 pr-1.5">
                {activeTab === "knowledge" ? (
                  <KnowledgePool
                    items={dbItems}
                    outlines={outlines}
                    onDropToCalendar={async (title, type, slot, itemId, cardId, knowledgeRefType, knowledgeRefId) => {
                      await createSchedule(title, type, slot, itemId, cardId, knowledgeRefType, knowledgeRefId);
                      setIsPoolOpen(false);
                    }}
                    getFlashcardsByItem={getFlashcardsByItem}
                    updateDropPreview={updateDropPreview}
                    onDragStart={closeMobilePoolDuringDrag}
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
        </div>
      ) : null}

      {/* 日程深度配置编辑器 Modal */}
      {(isEditorOpen && editingSchedule) || (isEditorOpen && editingRoutine) ? (
        <ScheduleEditorModal
          schedule={editingSchedule || {
            id: editingRoutine!.id,
            title: editingRoutine!.title,
            type: editingRoutine!.type,
            status: editingRoutine!.status ?? "pending",
            start_time: Date.now(),
            end_time: Date.now() + 1800000,
            item_id: editingRoutine!.itemId || null,
            focus_duration: 0,
            created_at: Date.now(),
          }}
          routineTask={editingRoutine ?? undefined}
          routineSubtasks={editingRoutine ? routineSubtasksByParent.get(editingRoutine.id) ?? [] : []}
          isRoutineMode={!!editingRoutine}
          anchorRect={editorAnchor}
          dbItems={dbItems}
          onClose={() => {
            setIsEditorOpen(false);
            setEditingSchedule(null);
            setEditingRoutine(null);
          }}
          onSave={async (updatedFields) => {
            if (editingSchedule) {
              await saveSchedule({
                id: editingSchedule.id,
                task_id: editingSchedule.task_id,
                knowledge_ref_type: updatedFields.item_id ? "item" : editingSchedule.knowledge_ref_type,
                knowledge_ref_id: updatedFields.item_id || editingSchedule.knowledge_ref_id || null,
                ...updatedFields,
              });
            } else if (editingRoutine) {
              await saveTask({
                id: editingRoutine.id,
                parent_id: editingRoutine.parentId ?? null,
                title: updatedFields.title,
                status: editingRoutine.status ?? "pending",
                manual_progress: updatedFields.manual_progress ?? editingRoutine.manualProgress ?? 0,
              });
            }
            setIsEditorOpen(false);
            setEditingSchedule(null);
            setEditingRoutine(null);
          }}
          onAddSubtask={async (title) => {
            if (!editingRoutine) return;
            await saveTask({
              parent_id: editingRoutine.id,
              title,
              status: "pending",
              order_index: routineSubtasksByParent.get(editingRoutine.id)?.length ?? 0,
            });
          }}
          onCompleteSubtask={async (id) => {
            await completeTask(id);
          }}
          onDeleteSubtask={async (id) => {
            await removeTask(id);
          }}
          onMoveSubtask={async (id, direction) => {
            if (!editingRoutine) return;
            const subtasks = [...(routineSubtasksByParent.get(editingRoutine.id) ?? [])];
            const index = subtasks.findIndex((item) => item.id === id);
            const nextIndex = direction === "up" ? index - 1 : index + 1;
            if (index < 0 || nextIndex < 0 || nextIndex >= subtasks.length) return;
            const [moved] = subtasks.splice(index, 1);
            subtasks.splice(nextIndex, 0, moved);
            await Promise.all(subtasks.map((subtask, orderIndex) => saveTask({
              id: subtask.id,
              parent_id: subtask.parentId ?? editingRoutine.id,
              title: subtask.title,
              status: subtask.status ?? "pending",
              manual_progress: subtask.manualProgress ?? subtask.progress ?? 0,
              order_index: orderIndex,
            })));
          }}
          onDelete={async () => {
            if (editingSchedule) {
              const schedule = editingSchedule;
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
                    setEditingRoutine(null);
                  },
                });
              } else {
                setConfirmState({
                  title: "退回日程至任务池",
                  message: `确定要删除未完成日程 [${schedule.title}] 吗？删除后该任务将退回到日常任务池。`,
                  onConfirm: async () => {
                    await saveTask({
                      title: schedule.title,
                      status: "pending",
                      order_index: 0,
                    });
                    await removeSchedule(schedule.id);
                    setIsEditorOpen(false);
                    setEditingSchedule(null);
                    setEditingRoutine(null);
                  },
                });
              }
            } else if (editingRoutine) {
              confirmDeleteTask(editingRoutine.id, editingRoutine.title);
              setIsEditorOpen(false);
              setEditingSchedule(null);
              setEditingRoutine(null);
            }
          }}
          onStartFocus={(id) => {
            setIsEditorOpen(false);
            setEditingSchedule(null);
            setEditingRoutine(null);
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
  onCompleteTask,
  onOpenRoutineEditor,
  onDragStart,
}: {
  items: Array<RoutineItem & { itemId?: string | null }>;
  onAddTask: (title: string) => void;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId?: string | null,
    cardId?: string,
    knowledgeRefType?: "item" | "outline",
    knowledgeRefId?: string,
  ) => Promise<void>;
  onUpdateTitle: (id: string, title: string) => void;
  updateDropPreview: (slot: DropSlot | null) => void;
  onDeleteTask: (id: string) => void;
  onReorderTasks: (draggedId: string, hoveredId: string) => void;
  lastSwappedId: string | null;
  onConfirmDeleteTask: (id: string, title: string) => void;
  onCompleteTask: (id: string) => void;
  onOpenRoutineEditor?: (item: RoutineItem & { itemId?: string | null }, rect?: DOMRect) => void;
  onDragStart?: () => void;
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
            onCompleteTask={onCompleteTask}
            onOpenRoutineEditor={onOpenRoutineEditor}
            onDragStart={onDragStart}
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
  outlines = [],
  onDropToCalendar,
  getFlashcardsByItem,
  updateDropPreview,
  onDragStart,
}: {
  items: KnowledgeItem[];
  outlines: KnowledgeOutlineNode[];
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId?: string | null,
    cardId?: string,
    knowledgeRefType?: "item" | "outline",
    knowledgeRefId?: string,
  ) => Promise<void>;
  getFlashcardsByItem: (itemId: string) => Promise<Flashcard[]>;
  updateDropPreview: (slot: DropSlot | null) => void;
  onDragStart?: () => void;
}) {
  const safeItems = items || [];
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [itemFlashcards, setItemFlashcards] = useState<Record<string, Flashcard[]>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [selectedItem, setSelectedItem] = useState<KnowledgeItem | null>(null);
  const outlinesByItem = useMemo(() => {
    const grouped = new Map<string, KnowledgeOutlineNode[]>();
    outlines.filter((outline) => (outline.card_count ?? 0) > 0).forEach((outline) => {
      const next = grouped.get(outline.item_id) ?? [];
      next.push(outline);
      grouped.set(outline.item_id, next);
    });
    return grouped;
  }, [outlines]);

  const ensureItemCards = async (itemId: string) => {
    if (!itemFlashcards[itemId] && !loadingMap[itemId]) {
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

  const toggleExpand = async (itemId: string) => {
    const isExpanded = !!expandedItems[itemId];
    setExpandedItems((prev) => ({ ...prev, [itemId]: !isExpanded }));

    if (!isExpanded) {
      await ensureItemCards(itemId);
    }
  };

  return (
    <div className="min-h-0 space-y-2">
      <h2 className="mb-1 text-[11px] font-bold text-[#647067] uppercase tracking-wider flex items-center gap-1">
        <Sparkles size={12} className="text-[#bc5f4d]" /> 笔记本大纲 (按住拖入日程)
      </h2>
      
      {safeItems.length === 0 ? (
        <div className="text-xs text-[#8a938c] text-center py-4 bg-[#fffdf9]/50 border border-dashed border-[#cfc7b6] rounded-md">
          大纲暂空，请先在笔记本中建立卡片
        </div>
      ) : (
        <div
          className={`space-y-2 ${safeItems.length > 3 ? "max-h-[60vh] overflow-y-auto pr-2" : "overflow-visible pr-0"}`}
          style={safeItems.length > 3 ? { scrollbarGutter: "stable" } : undefined}
        >
          {safeItems.map((item) => {
            const isExpanded = !!expandedItems[item.id];
            const isLoading = !!loadingMap[item.id];
            const cards = itemFlashcards[item.id] || [];
            const itemOutlines = outlinesByItem.get(item.id) ?? [];
            return (
              <div
                key={item.id}
                className="group relative rounded-lg border border-[#e5ded1] bg-white transition hover:border-[#2f6f73]/40 hover:bg-[#f3f8f6] hover:shadow-sm"
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  void ensureItemCards(item.id);
                  setSelectedItem(item);
                }}
              >
                <WholeRowDraggableWrapper
                  title={item.title || "未命名笔记本"}
                  type="normal"
                  itemId={item.id}
                  knowledgeRefType="item"
                  knowledgeRefId={item.id}
                  onDropToCalendar={onDropToCalendar}
                  updateDropPreview={updateDropPreview}
                  onDragStart={() => {
                    setSelectedItem(null);
                    onDragStart?.();
                  }}
                >
                  <div
                    className="w-full rounded-lg p-2"
                    role="button"
                    tabIndex={0}
                    onClick={() => void toggleExpand(item.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        void toggleExpand(item.id);
                      }
                    }}
                  >
                    <div className="grid w-full grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2 group/row">
                      <button
                        className="grid size-7 place-items-center rounded-md text-[#647067] hover:bg-[#e4eee9] pointer-events-auto"
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleExpand(item.id);
                        }}
                        type="button"
                        aria-label={isExpanded ? "收起大纲" : "展开大纲"}
                      >
                        {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </button>
                      <div
                        className="flex min-w-0 items-center gap-1.5 text-left"
                      >
                        <BookOpen size={14} className="text-[#2f6f73]" />
                        <span className="text-sm font-bold truncate text-[#23352d]">
                          {item.title || "未命名笔记本"}
                        </span>
                      </div>
                      <div className="hidden items-center gap-1 text-[10px] font-black text-[#647067] opacity-0 transition-opacity group-hover:flex group-hover:opacity-100">
                        <span className="rounded bg-white px-1.5 py-1 shadow-sm">卡 {item.card_count ?? cards.length}</span>
                        <span className="rounded bg-[#fffaf5] px-1.5 py-1 text-[#bc5f4d] shadow-sm">待 {item.due_count ?? 0}</span>
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-black text-[#647067]">
                      <span className="rounded border border-[#e5ded1] bg-[#f8f5ee] px-2 py-1.5">大纲 {itemOutlines.length}</span>
                      <span className="rounded border border-[#f0c9c1] bg-[#fffaf5] px-2 py-1.5 text-[#bc5f4d]">待复习 {item.due_count ?? 0}</span>
                    </div>
                  </div>
                </WholeRowDraggableWrapper>

                {/* 内部树下大纲，整行均可拖动 */}
                {isExpanded && !isLoading && (
                  <div className="mx-2 mb-2 max-h-[48vh] space-y-1.5 overflow-y-auto border-l border-dashed border-[#d9d2c3] pl-3 pr-1 animate-fadeIn" style={{ scrollbarGutter: "stable" }}>
                    {itemOutlines.length === 0 ? (
                      <div className="text-xs text-[#8a938c] py-1 pl-1">
                        暂无可用大纲，拖入整本笔记即可
                      </div>
                    ) : (
                      itemOutlines.map((outline) => (
                        <WholeRowDraggableWrapper
                          key={outline.id}
                          title={outline.title}
                          type="srs_review"
                          itemId={item.id}
                          knowledgeRefType="outline"
                          knowledgeRefId={outline.id}
                          onDropToCalendar={onDropToCalendar}
                          updateDropPreview={updateDropPreview}
                          onDragStart={() => {
                            setSelectedItem(null);
                            onDragStart?.();
                          }}
                        >
                          <div
                            data-knowledge-outline-card="true"
                            className="w-full rounded border border-[#f5ebe1] bg-[#fffaf5] p-2 group/card cursor-grab active:cursor-grabbing hover:border-[#bc5f4d]/40"
                            style={{ marginLeft: `${Math.max(0, outline.level - 1) * 10}px` }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[12px] font-black text-[#bc5f4d]">
                                  <span className="inline-flex items-center gap-1.5">
                                    <SrsIcon size={11} className="shrink-0" /> H{outline.level} {outline.title}
                                  </span>
                                </p>
                                {outline.preview_text ? (
                                  <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-snug text-[#647067]">
                                    <InlineMarkdown text={outline.preview_text} />
                                  </p>
                                ) : null}
                              </div>
                              <div className="grid shrink-0 grid-cols-1 gap-1 text-right text-[10px] font-black">
                                <span className="rounded bg-white px-1.5 py-0.5 text-[#647067]">卡 {outline.card_count ?? 0}</span>
                                <span className="rounded bg-[#fce8e6] px-1.5 py-0.5 text-[#bc5f4d]">待 {outline.due_count ?? 0}</span>
                              </div>
                            </div>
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
      {selectedItem ? (
        <div className="fixed inset-0 z-[95] bg-[#101410]/20 backdrop-blur-xs" onClick={() => setSelectedItem(null)}>
          <div
            className="absolute left-4 right-4 top-24 max-h-[calc(100vh-8rem)] max-w-[360px] overflow-y-auto rounded-xl border border-[#d9d2c3] bg-white p-4 text-[#23352d] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="absolute right-3 top-3 text-[#8a938c] hover:text-[#435047]" onClick={() => setSelectedItem(null)} type="button">
              <X size={16} />
            </button>
            <h3 className="break-words pr-6 text-base font-black">{selectedItem.title || "未命名笔记本"}</h3>
            <p className="mt-2 break-words text-sm font-semibold leading-relaxed text-[#647067]">
              <InlineMarkdown text={selectedItem.preview_text} fallback="暂无摘要" />
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 text-xs font-bold min-[380px]:grid-cols-3">
              <span className="rounded bg-[#f8f5ee] px-2 py-2">大纲 {outlinesByItem.get(selectedItem.id)?.length ?? 0}</span>
              <span className="rounded bg-[#f8f5ee] px-2 py-2">卡片 {selectedItem.card_count ?? 0}</span>
              <span className="rounded bg-[#fffaf5] px-2 py-2 text-[#bc5f4d]">待复习 {selectedItem.due_count ?? 0}</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// 供折叠树使用的整行包装拖拽容器
function WholeRowDraggableWrapper({
  title,
  type,
  itemId,
  knowledgeRefType,
  knowledgeRefId,
  onDropToCalendar,
  updateDropPreview,
  onDragStart,
  children,
}: {
  title: string;
  type: ScheduleType;
  itemId: string;
  knowledgeRefType?: "item" | "outline";
  knowledgeRefId?: string;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
    itemId?: string | null,
    cardId?: string,
    knowledgeRefType?: "item" | "outline",
    knowledgeRefId?: string,
  ) => Promise<void>;
  updateDropPreview: (slot: DropSlot | null) => void;
  onDragStart?: () => void;
  children: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button === 2) {
      return;
    }

    // 允许内部的 button 本身正常响应点击（例如点击展开图标）
    const target = event.target as HTMLElement;
    if (target.closest("button")) {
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
        document.body.classList.add("is-dragging");
        
        ghost = element.cloneNode(true) as HTMLElement;
        const rect = element.getBoundingClientRect();
        ghost.querySelectorAll<HTMLElement>("[data-knowledge-outline-card]").forEach((node) => {
          node.style.marginLeft = "0";
          node.style.width = "100%";
        });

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
          `overflow: hidden`,
        ].join(';');
        document.body.appendChild(ghost);
        onDragStart?.();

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
      document.body.classList.remove("is-dragging");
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
      await onDropToCalendar(title, type, drop, itemId, undefined, knowledgeRefType, knowledgeRefId);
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
  onCompleteTask,
  innerRef,
  onOpenRoutineEditor,
  onDragStart,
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
  onCompleteTask?: (id: string) => void;
  innerRef?: (el: HTMLDivElement | null) => void;
  onOpenRoutineEditor?: (item: RoutineItem & { itemId?: string | null }, rect?: DOMRect) => void;
  onDragStart?: () => void;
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
    if (event.button === 2) {
      // 右键不要 return，或者我们可以在这里直接不触发 pointer capture
      return; 
    }
    // 拦截编辑状态下的点击，避免妨碍输入与交互
    const target = event.target as HTMLElement;
    if (target.tagName === "INPUT") {
      return;
    }
    if (target.closest("[data-task-complete]")) {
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
        document.body.classList.add("is-dragging");
        // 创建幽灵克隆节点，完美对齐日程卡片的外观进行高保真 HSL 渲染
        ghost = element.cloneNode(true) as HTMLElement;
        ghost.querySelectorAll("[data-drag-ghost-hidden]").forEach((node) => node.remove());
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
        ].join(';');
        document.body.appendChild(ghost);
        onDragStart?.();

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
      document.body.classList.remove("is-dragging");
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

      if (!moved) {
        if (onOpenRoutineEditor) {
          onOpenRoutineEditor(item, element.getBoundingClientRect());
        }
        return;
      }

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
        <button
          className="grid size-7 shrink-0 place-items-center rounded-md border border-[#c7d9d2] bg-white/80 text-[#2f6f73] opacity-0 transition group-hover:opacity-100 hover:bg-[#e6f4ea]"
          data-task-complete="true"
          onClick={(event) => {
            event.stopPropagation();
            onCompleteTask?.(item.id);
          }}
          title="快速完成任务"
          type="button"
        >
          <Check size={14} strokeWidth={3} />
        </button>
      </div>
      <div className="mt-2 flex items-center gap-2" data-drag-ghost-hidden="true">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/80">
          <div className="h-full rounded-full bg-[#2f6f73]" style={{ width: `${item.progress ?? 0}%` }} />
        </div>
        <span className="text-[10px] font-black text-[#647067]">{item.progress ?? 0}%</span>
      </div>
      {item.totalSubtasks ? (
        <p className="mt-1 text-[10px] font-semibold text-[#647067]" data-drag-ghost-hidden="true">
          子任务 {item.completedSubtasks ?? 0}/{item.totalSubtasks}
        </p>
      ) : (
        <p className="mt-1 text-[10px] font-semibold text-[#8a938c]" data-drag-ghost-hidden="true">
          手动进度 · 点击卡片编辑
        </p>
      )}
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
  onOpenEditor: (schedule: Schedule, rect?: DOMRect) => void;
  onConfirmDelete: (id: string, title: string) => void;
  updateDropPreview: (slot: DropSlot | null, durationMinutes?: number) => void;
  mode: CalendarMode;
}) {
  const blockRef = useRef<HTMLButtonElement | null>(null);
  // 实际像素宽度，用于三级内容渲染决策
  const [pixelWidth, setPixelWidth] = useState<number>(999);
  const [isHovered, setIsHovered] = useState(false);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(true);
    }, 500);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsHovered(false);
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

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
    const elementRect = element.getBoundingClientRect();
    const grabOffsetY = startY - elementRect.top;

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
        document.body.classList.add("is-dragging");
        // 创建幽灵克隆节点挂到 body，避免 overflow:hidden 裁剪产生鬼影
        ghost = element.cloneNode(true) as HTMLElement;
        ghost.querySelectorAll("[data-drag-ghost-hidden]").forEach((node) => node.remove());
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
        updateDropPreview(
          getCalendarDrop(moveEvent, grabOffsetY),
          (schedule.end_time - schedule.start_time) / 60000
        );
      }
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      document.body.classList.remove("is-dragging");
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
        onOpenEditor(schedule, element.getBoundingClientRect());
        return;
      }
      const drop = getCalendarDrop(upEvent, grabOffsetY);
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
      className={`pointer-events-auto absolute transform-gpu cursor-grab touch-none select-none rounded-md text-left text-xs transition-colors duration-150 border border-[#d9d2c3]/30 border-l-0 active:cursor-grabbing ${
        isShort ? "px-1.5 py-0.5" : "px-2 py-1"
      } ${
        isSrs
          ? "bg-[#f7ece9] border-l-[3.5px] border-l-[#bc5f4d] text-[#5c2a1e] hover:bg-[#f3ded9]"
          : "bg-[#f0f6f4] border-l-[3.5px] border-l-[#2f6f73] text-[#1f3730] hover:bg-[#e4eee9]"
      } ${isCompleted ? "opacity-75" : ""}`}
      onDoubleClick={(e) => onOpenEditor(schedule, e.currentTarget.getBoundingClientRect())}
      onPointerDown={onPointerDown}
      onContextMenu={handleContextMenu}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      ref={blockRef}
      style={{
        height: Math.max(position.height, 24),
        left: `${position.left}%`,
        top: position.top,
        width: `${position.width}%`,
        zIndex: isHovered ? 50 : undefined,
      }}
      type="button"
    >
      {isHovered && (
        <div className="absolute left-1/2 bottom-full mb-2 z-50 pointer-events-none bg-[#23352d] text-[#fbfaf7] rounded-lg p-3 shadow-xl w-60 border border-[#d9d2c3]/20 animate-tooltip text-[11px] leading-relaxed">
          <div className="font-bold text-white mb-1.5 border-b border-[#fbfaf7]/10 pb-1 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d97706] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#d97706]"></span>
              </span>
              <span className="flex items-center gap-1.5">
                {isSrs ? <SrsIcon size={15} className="text-[#bc5f4d]" /> : <TaskIcon size={15} className="text-[#2f6f73]" />}
                <span>{isSrs ? "复习卡片" : "日常排程"}</span>
              </span>
            </div>
            {isCompleted && (
              <span className="text-[9px] px-1 py-0.5 rounded bg-green-500/20 text-green-400 font-bold leading-none">
                已完成
              </span>
            )}
          </div>
          <div className="break-all font-semibold text-[#fbfaf7] text-xs leading-normal">{schedule.title}</div>
          <div className="mt-2 text-[#fbfaf7]/65 flex items-center gap-1">
            <Clock size={12} className="text-[#d97706]" />
            <span className="font-semibold text-[#fffdf9]/90 tabular-nums">
              {formatTime(schedule.start_time)} – {formatTime(schedule.end_time)}
            </span>
            <span className="text-[#fbfaf7]/20">|</span>
            <span className="text-[#fbfaf7]/85 font-medium">
              {Math.round((schedule.end_time - schedule.start_time) / 60000)} 分钟
            </span>
          </div>
        </div>
      )}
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
          // 标准/高卡片 (高度 > 42px，通常为1小时或更高)：顶部对齐，支持自适应标题折行与时间段展示
          <div className="flex min-w-0 w-full flex-col leading-tight h-full pt-0.5">
            <span className={`font-bold flex-1 text-[10.5px] sm:text-[11.5px] text-left break-all ${
              position.height >= 140 ? "line-clamp-5" : position.height >= 100 ? "line-clamp-3" : "line-clamp-2"
            } ${isCompleted ? "line-through opacity-60" : ""}`}>
              {schedule.title}
            </span>
            <span className="opacity-65 text-[9px] sm:text-[9.5px] tabular-nums mt-0.5 whitespace-nowrap overflow-hidden text-ellipsis pointer-events-none">
              {formatTime(schedule.start_time)}–{formatTime(schedule.end_time)}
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
  routineTask,
  routineSubtasks = [],
  isRoutineMode,
  anchorRect,
  dbItems = [],
  onClose,
  onSave,
  onDelete,
  onStartFocus,
  onAddSubtask,
  onCompleteSubtask,
  onDeleteSubtask,
  onMoveSubtask,
}: {
  schedule: Schedule;
  routineTask?: RoutineItem;
  routineSubtasks?: RoutineItem[];
  isRoutineMode?: boolean;
  anchorRect?: DOMRect | null;
  dbItems: Array<{ id: string; title: string | null; type: string }>;
  onClose: () => void;
  onSave: (updated: {
    title: string;
    type: ScheduleType;
    status: ScheduleStatus;
    item_id: string | null;
    start_time: number;
    end_time: number;
    manual_progress?: number;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
  onStartFocus: (id: string) => void;
  onAddSubtask?: (title: string) => Promise<void>;
  onCompleteSubtask?: (id: string) => Promise<void>;
  onDeleteSubtask?: (id: string) => Promise<void>;
  onMoveSubtask?: (id: string, direction: "up" | "down") => Promise<void>;
}) {
  const safeDbItems = dbItems || [];
  const [title, setTitle] = useState(schedule.title);
  const [type, setType] = useState<ScheduleType>(schedule.type);
  const [status, setStatus] = useState<ScheduleStatus>(schedule.status);
  const [itemId, setItemId] = useState<string | null>(schedule.item_id);
  const [startTime, setStartTime] = useState(() => formatLocalDatetime(schedule.start_time));
  const [endTime, setEndTime] = useState(() => formatLocalDatetime(schedule.end_time));
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [manualProgress, setManualProgress] = useState(() => (
    routineTask?.status === "completed"
      ? 100
      : Math.min(100, Math.max(0, routineTask?.manualProgress ?? routineTask?.progress ?? 0))
  ));
  const hasSubtasks = routineSubtasks.length > 0 || (routineTask?.totalSubtasks ?? 0) > 0;
  const completedSubtaskCount = routineSubtasks.filter((item) => item.status === "completed").length;
  const totalSubtaskCount = routineSubtasks.length || routineTask?.totalSubtasks || 0;
  const computedSubtaskProgress = totalSubtaskCount > 0
    ? Math.floor((completedSubtaskCount * 100) / totalSubtaskCount)
    : routineTask?.progress ?? 0;

  const [windowSize, setWindowSize] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 1024,
    height: typeof window !== "undefined" ? window.innerHeight : 768,
  });

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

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
      manual_progress: hasSubtasks ? routineTask?.manualProgress ?? 0 : manualProgress,
    });
  };

  const handleAddSubtask = async () => {
    const title = subtaskTitle.trim();
    if (!title || !onAddSubtask) return;
    await onAddSubtask(title);
    setSubtaskTitle("");
  };

  // 统一声明像素级一致的 Input 与 Select 样式类，彻底干掉高低不一的偏差
  const elementClassName = "w-full h-10 border border-[#cfc7b6] rounded-md px-3 text-xs font-semibold outline-none focus:border-[#2f6f73] bg-white text-[#23352d] box-sizing-border-box transition-all";

  const editorWidth = Math.min(460, windowSize.width - 32);
  const editorDesiredHeight = isRoutineMode ? 620 : 520;
  const safeTop = 72;
  const safeBottom = 72;
  
  let modalStyle: React.CSSProperties = {};
  
  if (anchorRect) {
    // 1. 水平自适应计算，确保浮窗在任何屏幕宽度下都完整显示且与卡片完美对齐，防御左/右出界
    let left: number | null = null;
    
    // 默认尝试放置在卡片右侧
    if (anchorRect.right + 10 + editorWidth <= windowSize.width - 16) {
      left = anchorRect.right + 10;
    } 
    // 否则尝试放置在卡片左侧
    else if (anchorRect.left - 10 - editorWidth >= 16) {
      left = anchorRect.left - 10 - editorWidth;
    } 
    // 两侧都放不下（极小屏幕），则居中展示
    else {
      left = Math.max(16, (windowSize.width - editorWidth) / 2);
    }
    
    const maxAvailableHeight = Math.max(320, windowSize.height - safeTop - safeBottom);
    const desiredHeight = Math.min(editorDesiredHeight, maxAvailableHeight);
    const top = Math.max(safeTop, safeTop + (maxAvailableHeight - desiredHeight) / 2);
    
    modalStyle = {
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      width: `${editorWidth}px`,
      height: `${desiredHeight}px`,
      maxHeight: `${maxAvailableHeight}px`,
    };
  } else {
    // 默认侧浮动（无锚点卡片时的自适应靠右面板）
    let right: string | undefined = '20px';
    let left: string | undefined = undefined;
    if (windowSize.width < editorWidth + 40) {
      right = undefined;
      left = `${(windowSize.width - editorWidth) / 2}px`;
    }
    const maxAvailableHeight = Math.max(320, windowSize.height - safeTop - safeBottom);
    const desiredHeight = Math.min(editorDesiredHeight, maxAvailableHeight);
    modalStyle = {
      position: 'fixed',
      top: `${Math.max(safeTop, safeTop + (maxAvailableHeight - desiredHeight) / 2)}px`,
      right,
      left,
      width: `${editorWidth}px`,
      height: `${desiredHeight}px`,
      maxHeight: `${maxAvailableHeight}px`,
    };
  }

  return (
    <>
      <div className="fixed inset-0 z-[90] bg-[#101410]/15 backdrop-blur-xs" onClick={onClose} />
      <div className="fixed inset-0 z-[100] pointer-events-none">
        <div 
          className="relative w-full bg-white rounded-xl border border-[#d9d2c3] p-5 shadow-2xl text-[#23352d] pointer-events-auto animate-zoomIn flex flex-col overflow-hidden"
          style={{
            ...modalStyle,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="absolute right-4 top-4 text-[#8a938c] hover:text-[#435047] transition-colors z-10"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>

          <h2 className="text-base font-bold mb-4 pb-2 border-b border-[#eee8dc] flex items-center gap-1.5 text-[#23352d] shrink-0">
            <Settings size={16} className="text-[#2f6f73]" /> {isRoutineMode ? "任务属性配置" : "日程属性深度配置"}
          </h2>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-2 text-xs font-bold">
            {/* 标题 */}
            <div>
              <label className="block mb-1 text-[#647067] font-semibold">{isRoutineMode ? "任务标题" : "日程标题"}</label>
              <input
                className={elementClassName}
                onChange={(e) => setTitle(e.target.value)}
                value={title}
              />
            </div>

            {/* 类型和状态并排 */}
            <div className={`grid ${isRoutineMode ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
              <div>
                <label className="block mb-1 text-[#647067] font-semibold">{isRoutineMode ? "任务性质" : "日程性质"}</label>
                <select
                  className={elementClassName}
                  onChange={(e) => setType(e.target.value as ScheduleType)}
                  value={type}
                >
                  <option value="normal">日常待办</option>
                  <option value="srs_review">SRS复习</option>
                </select>
              </div>
              {!isRoutineMode && (
                <div>
                  <label className="block mb-1 text-[#647067] font-semibold">执行状态</label>
                  <select
                    className={elementClassName}
                    onChange={(e) => setStatus(e.target.value as ScheduleStatus)}
                    value={status}
                  >
                    <option value="pending">进行中/待办</option>
                    <option value="completed">已完成</option>
                  </select>
                </div>
              )}
            </div>

            {/* Knowledge Link */}
            <div>
              <label className="block mb-1 text-[#647067] flex items-center gap-1 font-semibold">
                <FolderHeart size={15} className="text-[#bc5f4d]" /> Knowledge Link (知识库绑定)
              </label>
              <select
                className={elementClassName}
                onChange={(e) => setItemId(e.target.value || null)}
                value={itemId || ""}
              >
                <option value="">-- 未关联知识笔记 --</option>
                {safeDbItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title || "未命名卡片"}
                  </option>
                ))}
              </select>
            </div>

            {isRoutineMode && (
              <div className="rounded-md border border-[#e5ded1] bg-[#fbfaf7] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label className="text-[#647067] font-semibold">任务进度</label>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-white px-2 py-1 text-[10px] font-black text-[#647067]">
                      {hasSubtasks ? "子任务自动计算" : "手动维护"}
                    </span>
                    <span className="text-[11px] font-black text-[#2f6f73]">
                      {hasSubtasks ? `${computedSubtaskProgress}% · ${completedSubtaskCount}/${totalSubtaskCount}` : `${manualProgress}%`}
                    </span>
                  </div>
                </div>
                {hasSubtasks ? (
                  <div>
                    <div className="h-2 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-[#2f6f73]" style={{ width: `${computedSubtaskProgress}%` }} />
                    </div>
                    <p className="mt-2 text-[11px] font-semibold text-[#8a938c]">
                      该任务包含子任务，进度由子任务完成数自动计算。
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-[1fr_56px] items-center gap-3">
                    <input
                      aria-label="任务手动进度"
                      className="accent-[#2f6f73]"
                      max={100}
                      min={0}
                      onChange={(event) => setManualProgress(Number(event.currentTarget.value))}
                      type="range"
                      value={manualProgress}
                    />
                    <input
                      className="h-9 rounded-md border border-[#cfc7b6] bg-white px-2 text-right text-xs font-black text-[#23352d] outline-none focus:border-[#2f6f73]"
                      max={100}
                      min={0}
                      onChange={(event) => {
                        const value = Number(event.currentTarget.value);
                        setManualProgress(Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0)));
                      }}
                      type="number"
                      value={manualProgress}
                    />
                  </div>
                )}
              </div>
            )}

            {isRoutineMode && (
              <div className="rounded-md border border-[#e5ded1] bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label className="text-[#647067] font-semibold">子任务</label>
                  <span className="text-[11px] font-black text-[#2f6f73]">
                    {completedSubtaskCount}/{routineSubtasks.length}
                  </span>
                </div>
                <form
                  className="mb-3 flex items-stretch gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleAddSubtask();
                  }}
                >
                  <input
                    className="h-9 min-w-0 flex-1 rounded-md border border-[#cfc7b6] bg-[#fbfaf7] px-3 text-xs font-semibold text-[#23352d] outline-none focus:border-[#2f6f73]"
                    onChange={(event) => setSubtaskTitle(event.currentTarget.value)}
                    placeholder="添加子任务..."
                    value={subtaskTitle}
                  />
                  <button
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-[#23352d] text-white hover:bg-[#1a2922]"
                    disabled={!subtaskTitle.trim()}
                    title="新增子任务"
                    type="submit"
                  >
                    <Plus size={14} />
                  </button>
                </form>
                {routineSubtasks.length === 0 ? (
                  <div className="rounded-md border border-dashed border-[#d9d2c3] bg-[#fbfaf7] px-3 py-3 text-center text-[11px] font-semibold text-[#8a938c]">
                    暂无子任务。添加后，父任务进度将由子任务完成数自动计算。
                  </div>
                ) : (
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {routineSubtasks.map((subtask, index) => {
                      const isDone = subtask.status === "completed";
                      return (
                        <div
                          className="flex items-center gap-2 rounded-md border border-[#eee8dc] bg-[#fbfaf7] px-2 py-2"
                          key={subtask.id}
                        >
                          <button
                            className={`grid size-6 shrink-0 place-items-center rounded-md border ${
                              isDone
                                ? "border-[#b7d7c4] bg-[#e6f4ea] text-[#137333]"
                                : "border-[#cfc7b6] bg-white text-[#8a938c] hover:border-[#2f6f73] hover:text-[#2f6f73]"
                            }`}
                            disabled={isDone}
                            onClick={() => {
                              if (!isDone) void onCompleteSubtask?.(subtask.id);
                            }}
                            title={isDone ? "已完成" : "完成子任务"}
                            type="button"
                          >
                            <Check size={13} strokeWidth={3} />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className={`truncate text-xs font-bold ${isDone ? "text-[#8a938c] line-through" : "text-[#23352d]"}`}>
                              {subtask.title}
                            </p>
                            <p className="text-[10px] font-semibold text-[#8a938c]">
                              #{index + 1} · {isDone ? "已完成" : "待完成"}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              className="grid size-6 place-items-center rounded-md text-[#8a938c] hover:bg-[#f3f8f6] hover:text-[#2f6f73] disabled:opacity-35"
                              disabled={index === 0}
                              onClick={() => void onMoveSubtask?.(subtask.id, "up")}
                              title="上移子任务"
                              type="button"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              className="grid size-6 place-items-center rounded-md text-[#8a938c] hover:bg-[#f3f8f6] hover:text-[#2f6f73] disabled:opacity-35"
                              disabled={index === routineSubtasks.length - 1}
                              onClick={() => void onMoveSubtask?.(subtask.id, "down")}
                              title="下移子任务"
                              type="button"
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              className="grid size-6 place-items-center rounded-md text-[#8a938c] hover:bg-[#fce8e6] hover:text-[#b04b4b]"
                              onClick={() => void onDeleteSubtask?.(subtask.id)}
                              title="删除子任务"
                              type="button"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 开始和结束时间 */}
            {!isRoutineMode && (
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
            )}

            {/* 累计专注时间 */}
            {!isRoutineMode && (
              <div className="bg-[#fbfaf7] border border-[#e5ded1] rounded-md p-2.5 text-[#647067] flex justify-between items-center text-[10px] font-semibold shadow-inner">
                <span>专注资产沉淀</span>
                <span className="font-bold text-[#2f6f73]">
                  <PomodoroIcon size={12} className="inline mr-1" /> 已累积专注：{(schedule.focus_duration / 60).toFixed(1)} 分钟 ({schedule.focus_duration} 秒)
                </span>
              </div>
            )}
          </div>

          {/* 底部按钮栏 */}
          <div className="-mx-5 -mb-5 mt-4 flex shrink-0 gap-2 border-t border-[#eee8dc] bg-white px-5 py-4 shadow-[0_-8px_18px_rgba(35,53,45,0.06)]">
            <button
              className="flex-1 py-2 rounded-md font-bold text-xs bg-[#fdfaf6] text-[#b04b4b] border border-[#cfc7b6] hover:bg-[#faeaea] transition-all flex items-center justify-center gap-1"
              onClick={onDelete}
              type="button"
            >
              <Trash2 size={14} /> 删除{isRoutineMode ? "任务" : "日程"}
            </button>
            {!isRoutineMode && (
              <button
                className="flex-1 py-2 rounded-md font-bold text-xs bg-[#fffaf5] text-[#bc5f4d] border border-[#f5ebe1] hover:bg-[#fdeae1] transition-all flex items-center justify-center gap-1 shadow-sm"
                onClick={() => onStartFocus(schedule.id)}
                type="button"
              >
                <Sparkles size={14} /> 专注
              </button>
            )}
            <button
              className="flex-[1.5] py-2 rounded-md font-bold text-xs bg-[#23352d] text-white border border-[#1a2922] hover:bg-[#1f3028] transition-all flex items-center justify-center gap-1 shadow-md"
              onClick={handleSave}
              type="button"
            >
              <Save size={14} /> 确认保存
            </button>
          </div>
        </div>
      </div>
    </>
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
    task_id?: string | null;
    knowledge_ref_type?: "item" | "outline" | null;
    knowledge_ref_id?: string | null;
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
    task_id: schedule.task_id,
    knowledge_ref_type: schedule.knowledge_ref_type,
    knowledge_ref_id: schedule.knowledge_ref_id,
    title: schedule.title,
    type: schedule.type,
    status: schedule.status,
    start_time: start.getTime(),
    end_time: end.getTime(),
  });
}

function getCalendarDrop(event: PointerEvent, offsetY: number = 0): DropSlot | null {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const calendar = target?.closest("[data-calendar-grid]");
  if (!calendar) return null;

  const rect = calendar.getBoundingClientRect();
  const x = event.clientX - rect.left - timeAxisWidth;
  const y = event.clientY - rect.top - offsetY;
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
  if (mode === "month") {
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const gridStart = getWeekStart(startOfDay(monthStart));
    return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
  }

  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

function MonthPlanningView({
  monthPlanning,
  recommendations,
  ruleCount,
  today,
  visibleDates,
  onScheduleRecommendation,
  onCreateDailyRule,
}: {
  monthPlanning: MonthPlanningSummary[];
  recommendations: DailyRecommendation[];
  ruleCount: number;
  today: Date;
  visibleDates: Date[];
  onScheduleRecommendation: (recommendation: DailyRecommendation) => Promise<void>;
  onCreateDailyRule: (recommendation: DailyRecommendation) => Promise<void>;
}) {
  const summaryByDay = useMemo(
    () => new Map(monthPlanning.map((summary) => [startOfDay(new Date(summary.day_start)).getTime(), summary])),
    [monthPlanning],
  );
  const currentMonth = today.getMonth();
  const monthSummaries = useMemo(
    () => visibleDates
      .filter((date) => date.getMonth() === currentMonth)
      .map((date) => summaryByDay.get(startOfDay(date).getTime()))
      .filter((summary): summary is MonthPlanningSummary => !!summary),
    [currentMonth, summaryByDay, visibleDates],
  );
  const totalFocusMinutes = monthSummaries.reduce((sum, summary) => sum + Math.round(summary.completed_focus_seconds / 60), 0);
  const totalScheduledMinutes = monthSummaries.reduce((sum, summary) => sum + summary.scheduled_minutes, 0);
  const totalReviewedCards = monthSummaries.reduce((sum, summary) => sum + summary.due_cards, 0);
  const totalCompletedTasks = monthSummaries.reduce((sum, summary) => sum + summary.completed_tasks, 0);
  const maxFocusMinutes = Math.max(1, ...monthSummaries.map((summary) => Math.round(summary.completed_focus_seconds / 60)));

  return (
    <div className="month-planning-container">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="month-planning-title">
                {today.toLocaleDateString("zh-CN", { year: "numeric", month: "long" })} 复盘
              </h2>
              <p className="month-planning-subtitle">
                查看已经发生的学习投入、复习完成和任务收尾，不在这里编排未来卡片。
              </p>
            </div>
            <div className="month-planning-legend hidden items-center gap-2 sm:flex">
              <span className="h-2 w-2 rounded-full bg-[#2f6f73] dark:bg-[#6fb7aa]" /> 专注
              <span className="h-2 w-2 rounded-full bg-[#bc5f4d] dark:bg-[#d98a72]" /> 复习
              <span className="h-2 w-2 rounded-full bg-[#d97706] dark:bg-[#facc15]" /> 任务
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
            <MonthSummaryStat
              label="已专注"
              value={`${totalFocusMinutes}m`}
              icon={<Clock size={13} className="text-[var(--chronos-accent)]" />}
            />
            <MonthSummaryStat
              label="计划负载"
              value={`${totalScheduledMinutes}m`}
              icon={<CalendarDays size={13} className="text-[var(--chronos-muted)]" />}
            />
            <MonthSummaryStat
              label="复习卡片"
              value={`${totalReviewedCards}`}
              icon={<BookOpen size={13} className="text-[var(--chronos-warn)]" />}
            />
            <MonthSummaryStat
              label="完成任务"
              value={`${totalCompletedTasks}`}
              icon={<Check size={13} className="text-[#d97706] dark:text-[#facc15]" />}
            />
          </div>

          <div className="month-planning-weekday-header">
            {weekdayLabels.map((label) => (
              <div className="month-planning-weekday-cell" key={label}>
                {label}
              </div>
            ))}
          </div>
          <div className="month-planning-days-grid">
            {visibleDates.map((date) => {
              const dayKey = startOfDay(date).getTime();
              const summary = summaryByDay.get(dayKey);
              const isToday = dayKey === today.getTime();
              const isOutsideMonth = date.getMonth() !== currentMonth;
              const focusMinutes = Math.round((summary?.completed_focus_seconds ?? 0) / 60);
              const reviewedCards = summary?.due_cards ?? 0;
              const completedTasks = summary?.completed_tasks ?? 0;
              const intensity = Math.min(1, focusMinutes / maxFocusMinutes);
              return (
                <div
                  className={`month-planning-day-cell ${isOutsideMonth ? "outside-month" : ""} ${isToday ? "today" : ""}`}
                  key={date.toISOString()}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="month-planning-day-num">{date.getDate()}</span>
                    {isToday ? (
                      <span className="month-planning-today-badge">今天</span>
                    ) : null}
                  </div>
                  <div className="mt-3">
                    <div className="month-planning-progress-track" title={`专注 ${focusMinutes} 分钟`}>
                      <div
                        className="month-planning-progress-fill"
                        style={{ width: intensity <= 0 ? "0%" : `${Math.max(8, intensity * 100)}%` }}
                      />
                    </div>
                    <div className="month-planning-badge-row">
                      <span className="month-planning-badge focus">{focusMinutes}m</span>
                      <span className="month-planning-badge cards">{reviewedCards} 卡</span>
                      <span className="month-planning-badge tasks">{completedTasks} 项</span>
                    </div>
                    {summary?.overdue_cards ? (
                      <div className="month-planning-overdue">仍有逾期 {summary.overdue_cards}</div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <DailyRecommendationPanel
          recommendations={recommendations}
          ruleCount={ruleCount}
          onScheduleRecommendation={onScheduleRecommendation}
          onCreateDailyRule={onCreateDailyRule}
        />
      </div>
    </div>
  );
}

function MonthSummaryStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  return (
    <div className="month-planning-stat-card">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black text-[var(--chronos-muted)]">{label}</span>
        {icon ? <span className="month-planning-stat-icon">{icon}</span> : null}
      </div>
      <div className="mt-1 text-lg font-black tabular-nums text-[var(--chronos-text)]">{value}</div>
    </div>
  );
}

function DailyRecommendationPanel({
  recommendations,
  ruleCount,
  onScheduleRecommendation,
  onCreateDailyRule,
}: {
  recommendations: DailyRecommendation[];
  ruleCount: number;
  onScheduleRecommendation: (recommendation: DailyRecommendation) => Promise<void>;
  onCreateDailyRule: (recommendation: DailyRecommendation) => Promise<void>;
}) {
  return (
    <aside className="min-w-0 rounded-md border border-[#d9d2c3] bg-[#fbfaf7] p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-[#23352d]">今日复习大纲</h3>
          <p className="mt-1 text-[11px] font-semibold text-[#647067]">按大纲聚合到期卡片 · {ruleCount} 条规则</p>
        </div>
        <Sparkles size={18} className="text-[#d97706]" />
      </div>
      <div className="space-y-2">
        {recommendations.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#cfc7b6] bg-white px-3 py-5 text-center text-xs font-semibold text-[#647067]">
            今天暂无推荐，当前负载比较平稳。
          </div>
        ) : (
          recommendations.map((recommendation) => (
            <div className="rounded-md border border-[#e5ded1] bg-white p-3 shadow-sm" key={recommendation.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-black text-[#23352d]">{recommendation.title}</div>
                  <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-relaxed text-[#647067]">
                    {recommendation.reason}
                  </p>
                </div>
                <span className="shrink-0 rounded bg-[#edf6f3] px-1.5 py-0.5 text-[10px] font-black text-[#2f6f73]">
                  {recommendation.estimated_minutes}m
                </span>
              </div>
              <button
                className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-[#cfc7b6] bg-[#fffdf9] text-[11px] font-black text-[#23352d] transition hover:bg-[#eee8dc]"
                onClick={() => void onScheduleRecommendation(recommendation)}
                type="button"
              >
                <CalendarDays size={13} />
                安排复习块
              </button>
              <button
                className="mt-2 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-[#2f6f73]/35 bg-[#edf6f3] text-[11px] font-black text-[#2f6f73] transition hover:bg-[#dcefeb]"
                onClick={() => void onCreateDailyRule(recommendation)}
                type="button"
              >
                <Clock size={13} />
                设为每日复习
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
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
