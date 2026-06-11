import { invoke } from "@tauri-apps/api/core";
import type {
  DailyRecommendation,
  Flashcard,
  MonthPlanningSummary,
  Schedule,
  ScheduleRule,
  Task,
  WhiteboardData,
} from "./tauriBridge";

const mockSchedules: Schedule[] = [];
const mockFlashcards: Flashcard[] = [];
const mockScheduleStorageKey = "chronoslearn.mockSchedules";
const mockTaskStorageKey = "chronoslearn.mockTasks";
const mockFlashcardStorageKey = "chronoslearn.mockFlashcards";
const mockWhiteboardPositionStorageKey = "chronoslearn.mockWhiteboardPositions";
const mockScheduleRuleStorageKey = "chronoslearn.mockScheduleRules";

export async function invokeWithMock<T>(
  command: string,
  args: Record<string, unknown>,
  fallback: T,
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    if (import.meta.env.DEV && !isTauriRuntime()) {
      return fallback;
    }

    throw error;
  }
}

export function isTauriRuntime() {
  return "__TAURI_INTERNALS__" in window;
}

export function readMockSchedules() {
  const stored = window.localStorage.getItem(mockScheduleStorageKey);
  if (!stored) return mockSchedules;

  try {
    return JSON.parse(stored) as Schedule[];
  } catch {
    return mockSchedules;
  }
}

export function writeMockSchedule(schedule: Schedule) {
  const schedules = readMockSchedules();
  const next = schedules.some((item) => item.id === schedule.id)
    ? schedules.map((item) => (item.id === schedule.id ? schedule : item))
    : [...schedules, schedule];
  window.localStorage.setItem(mockScheduleStorageKey, JSON.stringify(next));
}

export function readMockScheduleRules() {
  const stored = window.localStorage.getItem(mockScheduleRuleStorageKey);
  if (!stored) return [] as ScheduleRule[];

  try {
    return JSON.parse(stored) as ScheduleRule[];
  } catch {
    return [];
  }
}

export function writeMockScheduleRule(rule: ScheduleRule) {
  const rules = readMockScheduleRules();
  const next = rules.some((item) => item.id === rule.id)
    ? rules.map((item) => (item.id === rule.id ? rule : item))
    : [...rules, rule];
  window.localStorage.setItem(mockScheduleRuleStorageKey, JSON.stringify(next));
}

export function materializeMockScheduleRules(startTime: number, endTime: number): Schedule[] {
  const dayMs = 24 * 60 * 60 * 1000;
  const rules = readMockScheduleRules().filter((rule) => rule.is_enabled);
  for (let dayStart = startTime; dayStart < endTime; dayStart += dayMs) {
    for (const rule of rules) {
      if (!mockRuleAppliesToDay(rule, dayStart, dayStart + dayMs) || rule.start_minutes === null || rule.start_minutes === undefined) {
        continue;
      }
      const scheduleStart = dayStart + rule.start_minutes * 60_000;
      const scheduleEnd = scheduleStart + rule.duration_minutes * 60_000;
      if (scheduleStart >= endTime || scheduleEnd <= startTime) {
        continue;
      }
      const existing = readMockSchedules().find((schedule) => schedule.id === `rule:${rule.id}:${dayStart}`);
      if (existing?.status === "completed") {
        continue;
      }
      writeMockSchedule({
        id: `rule:${rule.id}:${dayStart}`,
        item_id: rule.item_id ?? null,
        task_id: rule.task_id ?? null,
        knowledge_ref_type: rule.knowledge_ref_type ?? null,
        knowledge_ref_id: rule.knowledge_ref_id ?? null,
        title: rule.title,
        start_time: scheduleStart,
        end_time: scheduleEnd,
        type: rule.type,
        status: existing?.status ?? "pending",
        focus_duration: existing?.focus_duration ?? 0,
        created_at: existing?.created_at ?? rule.created_at,
      });
    }
  }
  return readMockSchedules()
    .filter((schedule) => schedule.start_time < endTime && schedule.end_time > startTime)
    .sort((a, b) => a.start_time - b.start_time);
}

export function buildMockMonthPlanningSummary(startTime: number, endTime: number): MonthPlanningSummary[] {
  const dayMs = 24 * 60 * 60 * 1000;
  const schedules = readMockSchedules();
  const cards = readMockFlashcards();
  const tasks = readMockTasks();
  const rows: MonthPlanningSummary[] = [];
  for (let dayStart = startTime; dayStart < endTime; dayStart += dayMs) {
    const dayEnd = Math.min(dayStart + dayMs, endTime);
    const scheduledMinutes = schedules
      .filter((schedule) => schedule.start_time < dayEnd && schedule.end_time > dayStart)
      .reduce((sum, schedule) => {
        const overlap = Math.max(0, Math.min(schedule.end_time, dayEnd) - Math.max(schedule.start_time, dayStart));
        return sum + Math.floor(overlap / 60_000);
      }, 0);
    rows.push({
      day_start: dayStart,
      scheduled_minutes: scheduledMinutes,
      completed_focus_seconds: schedules
        .filter((schedule) => schedule.status === "completed" && schedule.start_time < dayEnd && schedule.end_time > dayStart)
        .reduce((sum, schedule) => sum + schedule.focus_duration, 0),
      due_cards: cards.filter((card) => card.last_review !== null && card.last_review >= dayStart && card.last_review < dayEnd).length,
      overdue_cards: dayStart <= startOfToday() ? cards.filter((card) => card.next_review < dayStart).length : 0,
      pending_tasks: tasks.filter((task) => task.status !== "completed" && !task.archived_at).length,
      completed_tasks: tasks.filter((task) => task.status === "completed" && task.updated_at >= dayStart && task.updated_at < dayEnd).length,
    });
  }
  return rows;
}

export function buildMockDailyRecommendations(dayStart: number, dayEnd: number, limit: number): DailyRecommendation[] {
  const cards = readMockFlashcards();
  const tasks = readMockTasks();
  const schedules = readMockSchedules();
  const recommendations: DailyRecommendation[] = [];
  const cardsByOutline = new Map<string, Flashcard[]>();
  cards.forEach((card) => {
    if (!card.outline_id) return;
    const outlineCards = cardsByOutline.get(card.outline_id) ?? [];
    outlineCards.push(card);
    cardsByOutline.set(card.outline_id, outlineCards);
  });
  cardsByOutline.forEach((outlineCards, outlineId) => {
    const dueCards = outlineCards.filter((card) => card.next_review >= dayStart && card.next_review < dayEnd).length;
    const overdueCards = outlineCards.filter((card) => card.next_review < dayStart).length;
    if (dueCards + overdueCards === 0) return;
    recommendations.push({
      id: `review-outline-${outlineId}`,
      kind: "review_outline",
      title: `复习大纲 ${outlineId}`,
      reason: `${overdueCards} 张逾期，${dueCards} 张今日到期，来自 ${outlineCards.length} 张卡片`,
      priority_score: 10000 + overdueCards * 25 + dueCards * 10 + Math.min(50, outlineCards.length),
      estimated_minutes: Math.min(45, Math.max(15, (dueCards + overdueCards) * 2)),
      knowledge_ref_type: "outline",
      knowledge_ref_id: outlineId,
    });
  });
  const scheduledTaskIds = new Set(
    schedules
      .filter((schedule) => schedule.start_time < dayEnd && schedule.end_time > dayStart)
      .map((schedule) => schedule.task_id)
      .filter((id): id is string => !!id),
  );
  const childCountByTask = new Map<string, number>();
  tasks.forEach((task) => {
    if (!task.parent_id) return;
    childCountByTask.set(task.parent_id, (childCountByTask.get(task.parent_id) ?? 0) + 1);
  });
  tasks
    .filter((task) => task.status !== "completed" && !task.archived_at && !scheduledTaskIds.has(task.id))
    .filter((task) => !!task.parent_id || (childCountByTask.get(task.id) ?? 0) === 0)
    .forEach((task) => {
      recommendations.push({
        id: `task-${task.id}`,
        kind: task.parent_id ? "subtask" : "task",
        title: task.title,
        reason: task.parent_id ? "未完成子任务，适合直接拖入今天的时间块" : "未安排的独立任务，适合补进今日计划",
        priority_score: 5000 + (100 - task.progress),
        estimated_minutes: 30,
        task_id: task.id,
      });
    });
  return recommendations.sort((a, b) => b.priority_score - a.priority_score).slice(0, limit);
}

export function readMockTasks() {
  const stored = window.localStorage.getItem(mockTaskStorageKey);
  if (!stored) return [] as Task[];

  try {
    return normalizeMockTasks(JSON.parse(stored) as Task[]);
  } catch {
    return [];
  }
}

export function writeMockTask(task: Task) {
  const tasks = readMockTasks();
  const next = tasks.some((item) => item.id === task.id)
    ? tasks.map((item) => (item.id === task.id ? task : item))
    : [...tasks, task];
  window.localStorage.setItem(mockTaskStorageKey, JSON.stringify(normalizeMockTasks(next)));
}

export function normalizeMockTasks(tasks: Task[]) {
  return tasks.map((task) => {
    const totalSubtasks = tasks.filter((candidate) => candidate.parent_id === task.id).length;
    const completedSubtasks = tasks.filter((candidate) => candidate.parent_id === task.id && candidate.status === "completed").length;
    const manualProgress = clampProgress(task.manual_progress ?? task.progress ?? 0);
    const progress = totalSubtasks > 0
      ? Math.floor((completedSubtasks * 100) / totalSubtasks)
      : task.status === "completed"
        ? 100
        : manualProgress;

    return {
      ...task,
      manual_progress: manualProgress,
      progress,
      completed_subtasks: completedSubtasks,
      total_subtasks: totalSubtasks,
    };
  });
}

export function readMockFlashcards() {
  const stored = window.localStorage.getItem(mockFlashcardStorageKey);
  if (!stored) return mockFlashcards;

  try {
    return (JSON.parse(stored) as Flashcard[]).filter(
      (card) => !isLegacyMockFlashcard(card),
    );
  } catch {
    return mockFlashcards;
  }
}

export function writeMockFlashcard(card: Flashcard) {
  const cards = readMockFlashcards();
  const next = cards.some((item) => item.id === card.id)
    ? cards.map((item) => (item.id === card.id ? card : item))
    : [...cards, card];
  window.localStorage.setItem(mockFlashcardStorageKey, JSON.stringify(next));
}

export function createMissingFlashcardFallback(id: string): Flashcard {
  return {
    id,
    item_id: "missing",
    outline_id: null,
    front: "",
    back: "",
    state: 0,
    difficulty: 0,
    stability: 0,
    retrievability: 0,
    reps: 0,
    lapses: 0,
    last_review: null,
    next_review: Date.now(),
    created_at: Date.now(),
  };
}

export function applyMockReview(card: Flashcard, rating: number): Flashcard {
  return {
    ...card,
    state: rating === 1 ? (card.reps > 0 ? 3 : 1) : 2,
    difficulty: Math.max(1, card.difficulty || 4),
    stability: Math.max(card.stability, 1) + rating,
    retrievability: card.last_review ? 0.9 : 1,
    reps: card.reps + 1,
    lapses: card.lapses + (rating === 1 ? 1 : 0),
    last_review: Date.now(),
    next_review: Date.now() + 24 * 60 * 60 * 1000,
  };
}

export function applyMockWhiteboardPositions(data: WhiteboardData): WhiteboardData {
  const stored = window.localStorage.getItem(mockWhiteboardPositionStorageKey);
  if (!stored) return data;

  try {
    const positions = JSON.parse(stored) as Array<{ id: string; x: number; y: number }>;
    const positionById = new Map(positions.map((position) => [position.id, position]));
    return {
      items: data.items.map((item) => {
        const position = positionById.get(`item-${item.id}`);
        return position ? { ...item, x: position.x, y: position.y } : item;
      }),
      outlines: data.outlines.map((outline) => {
        const position = positionById.get(`outline-${outline.id}`);
        return position ? { ...outline, x: position.x, y: position.y } : outline;
      }),
      schedules: data.schedules.map((schedule) => {
        const position = positionById.get(`schedule-${schedule.id}`);
        return position ? { ...schedule, x: position.x, y: position.y } : schedule;
      }),
      tasks: data.tasks,
      edges: data.edges,
    };
  } catch {
    return data;
  }
}

export function persistMockFlashcards(cards: Flashcard[]) {
  window.localStorage.setItem(mockFlashcardStorageKey, JSON.stringify(cards));
}

export function persistMockTasks(tasks: Task[]) {
  window.localStorage.setItem(mockTaskStorageKey, JSON.stringify(normalizeMockTasks(tasks)));
}

export function persistMockSchedules(schedules: Schedule[]) {
  window.localStorage.setItem(mockScheduleStorageKey, JSON.stringify(schedules));
}

export function persistMockWhiteboardPositions(positions: Array<{ id: string; x: number; y: number }>) {
  window.localStorage.setItem(mockWhiteboardPositionStorageKey, JSON.stringify(positions));
}

function mockRuleAppliesToDay(rule: ScheduleRule, dayStart: number, dayEnd: number) {
  if (rule.start_date >= dayEnd) return false;
  if (rule.end_date !== null && rule.end_date !== undefined && rule.end_date < dayStart) return false;
  if (rule.frequency === "daily" || rule.frequency === "flexible_daily") return true;
  if (rule.frequency !== "weekly" || !rule.weekdays) return false;
  return rule.weekdays
    .split(",")
    .map((value) => value.trim())
    .includes(String(new Date(dayStart).getDay()));
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function clampProgress(value: number) {
  return Math.min(100, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));
}

function isLegacyMockFlashcard(card: Flashcard) {
  return (
    card.id.startsWith("mock-note#") ||
    card.item_id === "mock-note" ||
    card.item_id === "computer_network"
  );
}
