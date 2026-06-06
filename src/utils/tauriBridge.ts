import { invoke } from "@tauri-apps/api/core";

export type ScheduleStatus = "pending" | "completed";
export type ScheduleType = "normal" | "srs_review";

export interface Schedule {
  id: string;
  item_id: string | null;
  task_id?: string | null;
  knowledge_ref_type?: "item" | "outline" | null;
  knowledge_ref_id?: string | null;
  title: string;
  start_time: number;
  end_time: number;
  type: ScheduleType;
  status: ScheduleStatus;
  focus_duration: number;
  created_at: number;
}

export interface ScheduleInput {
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
  focus_duration?: number;
}

export interface Flashcard {
  id: string;
  item_id: string;
  outline_id?: string | null;
  front: string;
  back: string;
  state: number;
  difficulty: number;
  stability: number;
  retrievability: number;
  reps: number;
  lapses: number;
  last_review: number | null;
  next_review: number;
  created_at: number;
}

export interface SyncItemSummary {
  id: string;
  title: string;
  card_count: number;
}

export interface SyncSummary {
  scanned: number;
  created: number;
  updated: number;
  removed: number;
  items: SyncItemSummary[];
}

export interface DataBackupEntry {
  path: string;
  created_at: number;
  from_version: number | null;
  to_version: number | null;
  kind: string;
}

export interface DataProtectionStatus {
  data_dir: string;
  db_path: string;
  schema_version: number;
  latest_schema_version: number;
  integrity_ok: boolean;
  backup_count: number;
  latest_backup: DataBackupEntry | null;
  legacy_candidates: string[];
}

export interface DataExportResult {
  export_path: string;
  created_at: number;
}

export type ScheduleRuleFrequency = "daily" | "weekly" | "flexible_daily";

export interface ScheduleRule {
  id: string;
  title: string;
  task_id?: string | null;
  item_id?: string | null;
  knowledge_ref_type?: "item" | "outline" | null;
  knowledge_ref_id?: string | null;
  frequency: ScheduleRuleFrequency;
  weekdays?: string | null;
  start_date: number;
  end_date?: number | null;
  start_minutes?: number | null;
  duration_minutes: number;
  type: ScheduleType;
  is_enabled: boolean;
  created_at: number;
  updated_at: number;
}

export interface ScheduleRuleInput {
  id?: string | null;
  title: string;
  task_id?: string | null;
  item_id?: string | null;
  knowledge_ref_type?: "item" | "outline" | null;
  knowledge_ref_id?: string | null;
  frequency: ScheduleRuleFrequency;
  weekdays?: string | null;
  start_date: number;
  end_date?: number | null;
  start_minutes?: number | null;
  duration_minutes: number;
  type: ScheduleType;
  is_enabled?: boolean;
}

export interface MonthPlanningSummary {
  day_start: number;
  scheduled_minutes: number;
  completed_focus_seconds: number;
  due_cards: number;
  overdue_cards: number;
  pending_tasks: number;
  completed_tasks: number;
}

export interface DailyRecommendation {
  id: string;
  kind: "review_outline" | "review_queue" | "task" | "subtask" | string;
  title: string;
  reason: string;
  priority_score: number;
  estimated_minutes: number;
  task_id?: string | null;
  item_id?: string | null;
  knowledge_ref_type?: "item" | "outline" | null;
  knowledge_ref_id?: string | null;
}

export interface Task {
  id: string;
  parent_id: string | null;
  title: string;
  status: ScheduleStatus;
  progress: number;
  manual_progress: number;
  completed_subtasks: number;
  total_subtasks: number;
  order_index: number;
  archived_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface TaskInput {
  id?: string | null;
  parent_id?: string | null;
  title: string;
  status?: ScheduleStatus;
  manual_progress?: number | null;
  order_index?: number;
  archived_at?: number | null;
}

export interface FsrsInput {
  stability: number;
  difficulty: number;
  rating: number;
  reps: number;
  lapses: number;
  last_review?: number | null;
}

export interface FsrsResult {
  stability: number;
  difficulty: number;
  retrievability: number;
  reps: number;
  lapses: number;
  next_review: number;
}

export interface WhiteboardItem {
  id: string;
  title: string | null;
  type: string;
  preview_text?: string | null;
  updated_at?: number | null;
  card_count?: number;
  due_count?: number;
  x?: number | null;
  y?: number | null;
}

export interface NotebookOutlineNode {
  id: string;
  item_id: string;
  parent_id?: string | null;
  level: number;
  title: string;
  preview_text?: string | null;
  sort_order: number;
  card_count?: number;
  due_count?: number;
  x?: number | null;
  y?: number | null;
}

export interface WhiteboardSchedule {
  id: string;
  title: string;
  type: string;
  item_id?: string | null;
  task_id?: string | null;
  knowledge_ref_type?: "item" | "outline" | null;
  knowledge_ref_id?: string | null;
  start_time?: number;
  end_time?: number;
  status?: ScheduleStatus;
  focus_duration?: number;
  x?: number | null;
  y?: number | null;
}

export interface WhiteboardEdge {
  id: string;
  source: string;
  target: string;
}

export interface WhiteboardData {
  items: WhiteboardItem[];
  outlines: NotebookOutlineNode[];
  tasks: Task[];
  schedules: WhiteboardSchedule[];
  edges: WhiteboardEdge[];
}

const mockSchedules: Schedule[] = [];
const mockScheduleStorageKey = "chronoslearn.mockSchedules";
const mockTaskStorageKey = "chronoslearn.mockTasks";
const mockFlashcardStorageKey = "chronoslearn.mockFlashcards";
const mockWhiteboardPositionStorageKey = "chronoslearn.mockWhiteboardPositions";
const mockScheduleRuleStorageKey = "chronoslearn.mockScheduleRules";
const mockFlashcards: Flashcard[] = [];

export async function initDatabase(dbDir: string) {
  return withMock("init_database", { dbDir }, `${dbDir}/metadata.db`);
}

export async function getDataProtectionStatus(): Promise<DataProtectionStatus> {
  return withMock("get_data_protection_status", {}, {
    data_dir: "chronos_data",
    db_path: "chronos_data/metadata.db",
    schema_version: 1,
    latest_schema_version: 1,
    integrity_ok: true,
    backup_count: 0,
    latest_backup: null,
    legacy_candidates: [],
  });
}

export async function createDataExport(): Promise<DataExportResult> {
  return withMock("create_data_export", {}, {
    export_path: "chronos_data/exports/dev-preview",
    created_at: Date.now(),
  });
}

export async function listDataBackups(): Promise<DataBackupEntry[]> {
  return withMock("list_data_backups", {}, []);
}

export async function restoreDataBackup(backupPath: string): Promise<string> {
  return withMock("restore_data_backup", { backupPath }, "chronos_data/backups/dev-preview-restore");
}

export async function listTodaySchedules(): Promise<Schedule[]> {
  const today = startOfToday();
  return listSchedulesBetween(today, today + 24 * 60 * 60 * 1000);
}

export async function listSchedulesBetween(
  startTime: number,
  endTime: number,
): Promise<Schedule[]> {
  return withMock(
    "list_schedules_between",
    { startTime, endTime },
    readMockSchedules().filter(
      (schedule) => schedule.start_time < endTime && schedule.end_time > startTime,
    ),
  );
}

export async function materializeScheduleRulesBetween(
  startTime: number,
  endTime: number,
): Promise<Schedule[]> {
  const fallback = materializeMockScheduleRules(startTime, endTime);
  return withMock(
    "materialize_schedule_rules_between",
    { startTime, endTime },
    fallback,
  );
}

export async function upsertSchedule(input: ScheduleInput): Promise<Schedule> {
  const stored = readMockSchedules();
  const existing = input.id ? stored.find((item) => item.id === input.id) : null;

  const fallback: Schedule = {
    id: input.id ?? crypto.randomUUID(),
    item_id: input.item_id ?? null,
    task_id: input.task_id ?? existing?.task_id ?? null,
    knowledge_ref_type: input.knowledge_ref_type ?? existing?.knowledge_ref_type ?? null,
    knowledge_ref_id: input.knowledge_ref_id ?? existing?.knowledge_ref_id ?? null,
    title: input.title,
    start_time: input.start_time,
    end_time: input.end_time,
    type: input.type,
    status: (input.status ?? existing?.status ?? "pending") as ScheduleStatus,
    focus_duration: input.focus_duration !== undefined ? input.focus_duration : (existing?.focus_duration ?? 0),
    created_at: existing?.created_at ?? Date.now(),
  };

  const saved = await withMock("upsert_schedule", { input }, fallback);
  if (import.meta.env.DEV) {
    writeMockSchedule(saved);
  }
  return saved;
}

export async function calculateCardFsrs(input: FsrsInput): Promise<FsrsResult> {
  return withMock("calculate_card_fsrs", { input }, {
    stability: Math.max(input.stability, 1) + input.rating,
    difficulty: Math.max(1, input.difficulty || 4),
    retrievability: 0.9,
    reps: input.reps + 1,
    lapses: input.lapses + (input.rating <= 1 ? 1 : 0),
    next_review: Date.now() + 24 * 60 * 60 * 1000,
  });
}

export async function scanMarkdownCards(rootDir: string): Promise<Flashcard[]> {
  return withMock("scan_markdown_cards", { rootDir }, []);
}

export async function scanAndSyncFlashcards(rootDir: string): Promise<SyncSummary> {
  const fallbackCards = readMockFlashcards();
  const fallback: SyncSummary = {
    scanned: fallbackCards.length,
    created: 0,
    updated: fallbackCards.length,
    removed: 0,
    items: [],
  };
  const summary = await withMock("scan_and_sync_flashcards", { rootDir }, fallback);
  if (import.meta.env.DEV) {
    const cards = await listDueFlashcards();
    window.localStorage.setItem(mockFlashcardStorageKey, JSON.stringify(cards));
  }
  return summary;
}

export async function listTasks(): Promise<Task[]> {
  return withMock("list_tasks", {}, readMockTasks());
}

export async function upsertTask(input: TaskInput): Promise<Task> {
  const existing = input.id ? readMockTasks().find((task) => task.id === input.id) : null;
  const manualProgress = clampProgress(input.manual_progress ?? existing?.manual_progress ?? 0);
  const fallback: Task = {
    id: input.id ?? crypto.randomUUID(),
    parent_id: input.parent_id ?? null,
    title: input.title,
    status: input.status ?? existing?.status ?? "pending",
    progress: input.status === "completed" ? 100 : manualProgress,
    manual_progress: manualProgress,
    completed_subtasks: existing?.completed_subtasks ?? 0,
    total_subtasks: existing?.total_subtasks ?? 0,
    order_index: input.order_index ?? existing?.order_index ?? 0,
    archived_at: input.archived_at ?? existing?.archived_at ?? null,
    created_at: existing?.created_at ?? Date.now(),
    updated_at: Date.now(),
  };
  const saved = await withMock("upsert_task", { input }, fallback);
  if (import.meta.env.DEV) {
    writeMockTask(saved);
  }
  return saved;
}

export async function completeTask(id: string): Promise<Task[]> {
  const fallback = readMockTasks().map((task) =>
    task.id === id || task.parent_id === id
      ? { ...task, status: "completed" as const, progress: 100, manual_progress: 100, updated_at: Date.now() }
      : task,
  );
  const tasks = await withMock("complete_task", { id }, fallback);
  if (import.meta.env.DEV) {
    window.localStorage.setItem(mockTaskStorageKey, JSON.stringify(normalizeMockTasks(tasks)));
  }
  return normalizeMockTasks(tasks);
}

export async function deleteTask(id: string): Promise<Task[]> {
  const tasks = await withMock(
    "delete_task",
    { id },
    readMockTasks().filter((task) => task.id !== id && task.parent_id !== id),
  );
  if (import.meta.env.DEV) {
    window.localStorage.setItem(mockTaskStorageKey, JSON.stringify(normalizeMockTasks(tasks)));
  }
  return normalizeMockTasks(tasks);
}

export async function listDueFlashcards(): Promise<Flashcard[]> {
  return withMock(
    "list_due_flashcards",
    {},
    readMockFlashcards()
      .filter((card) => card.next_review <= Date.now())
      .sort((a, b) => a.next_review - b.next_review),
  );
}

export async function reviewFlashcard(id: string, rating: number): Promise<Flashcard> {
  const card = readMockFlashcards().find((item) => item.id === id);
  if (!card && !isTauriRuntime()) {
    throw new Error(`flashcard not found: ${id}`);
  }
  const fallback = card ? applyMockReview(card, rating) : createMissingFlashcardFallback(id);
  const reviewed = await withMock("review_flashcard", { id, rating }, fallback);
  if (import.meta.env.DEV) {
    writeMockFlashcard(reviewed);
  }
  return reviewed;
}

export async function listWhiteboardData(): Promise<WhiteboardData> {
  const fallback: WhiteboardData = {
    items: [],
    outlines: [],
    tasks: readMockTasks(),
    schedules: readMockSchedules().map((schedule, index) => ({
      id: schedule.id,
      title: schedule.title,
      type: schedule.type,
      item_id: schedule.item_id,
      task_id: schedule.task_id,
      knowledge_ref_type: schedule.knowledge_ref_type,
      knowledge_ref_id: schedule.knowledge_ref_id,
      start_time: schedule.start_time,
      end_time: schedule.end_time,
      status: schedule.status,
      focus_duration: schedule.focus_duration,
      x: 320,
      y: index * 120,
    })),
    edges: [],
  };

  return withMock("list_whiteboard_data", {}, applyMockWhiteboardPositions(fallback));
}

export async function saveWhiteboardEdges(edges: WhiteboardEdge[]): Promise<void> {
  return withMock("save_whiteboard_edges", { edges }, undefined);
}

export async function saveWhiteboardPositions(
  positions: Array<{ id: string; x: number; y: number }>,
): Promise<void> {
  if (import.meta.env.DEV) {
    window.localStorage.setItem(
      mockWhiteboardPositionStorageKey,
      JSON.stringify(positions),
    );
  }
  return withMock("save_whiteboard_positions", { positions }, undefined);
}

export async function completeScheduleFocus(
  scheduleId: string,
  durationSeconds: number,
): Promise<void> {
  const schedule = readMockSchedules().find((item) => item.id === scheduleId);
  if (schedule && import.meta.env.DEV) {
    writeMockSchedule({
      ...schedule,
      status: "completed",
      focus_duration: schedule.focus_duration + durationSeconds,
    });
  }
  return withMock(
    "complete_schedule_focus",
    { scheduleId, durationSeconds },
    undefined,
  );
}

export async function deleteSchedule(id: string): Promise<void> {
  await withMock("delete_schedule", { id }, undefined);
  if (import.meta.env.DEV) {
    const schedules = readMockSchedules().filter((schedule) => schedule.id !== id);
    window.localStorage.setItem(mockScheduleStorageKey, JSON.stringify(schedules));
  }
}

export async function listScheduleRules(): Promise<ScheduleRule[]> {
  return withMock("list_schedule_rules", {}, readMockScheduleRules());
}

export async function upsertScheduleRule(input: ScheduleRuleInput): Promise<ScheduleRule> {
  const existing = input.id ? readMockScheduleRules().find((rule) => rule.id === input.id) : null;
  const fallback: ScheduleRule = {
    id: input.id ?? crypto.randomUUID(),
    title: input.title,
    task_id: input.task_id ?? null,
    item_id: input.item_id ?? null,
    knowledge_ref_type: input.knowledge_ref_type ?? null,
    knowledge_ref_id: input.knowledge_ref_id ?? null,
    frequency: input.frequency,
    weekdays: input.weekdays ?? null,
    start_date: input.start_date,
    end_date: input.end_date ?? null,
    start_minutes: input.start_minutes ?? null,
    duration_minutes: input.duration_minutes,
    type: input.type,
    is_enabled: input.is_enabled ?? true,
    created_at: existing?.created_at ?? Date.now(),
    updated_at: Date.now(),
  };
  const saved = await withMock("upsert_schedule_rule", { input }, fallback);
  if (import.meta.env.DEV) {
    writeMockScheduleRule(saved);
  }
  return saved;
}

export async function listMonthPlanningSummary(
  startTime: number,
  endTime: number,
): Promise<MonthPlanningSummary[]> {
  return withMock(
    "list_month_planning_summary",
    { startTime, endTime },
    buildMockMonthPlanningSummary(startTime, endTime),
  );
}

export async function listDailyRecommendations(
  dayStart: number,
  dayEnd: number,
  limit = 6,
): Promise<DailyRecommendation[]> {
  return withMock(
    "list_daily_recommendations",
    { dayStart, dayEnd, limit },
    buildMockDailyRecommendations(dayStart, dayEnd, limit),
  );
}

export async function listFlashcardsByItem(itemId: string): Promise<Flashcard[]> {
  return withMock(
    "list_flashcards_by_item",
    { itemId },
    readMockFlashcards().filter((card) => card.item_id === itemId),
  );
}

async function withMock<T>(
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

export async function listAllFlashcards(): Promise<Flashcard[]> {
  return withMock(
    "list_all_flashcards",
    {},
    readMockFlashcards().sort((a, b) => a.created_at - b.created_at),
  );
}

function isTauriRuntime() {
  return "__TAURI_INTERNALS__" in window;
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function readMockSchedules() {
  const stored = window.localStorage.getItem(mockScheduleStorageKey);
  if (!stored) return mockSchedules;

  try {
    return JSON.parse(stored) as Schedule[];
  } catch {
    return mockSchedules;
  }
}

function writeMockSchedule(schedule: Schedule) {
  const schedules = readMockSchedules();
  const next = schedules.some((item) => item.id === schedule.id)
    ? schedules.map((item) => (item.id === schedule.id ? schedule : item))
    : [...schedules, schedule];
  window.localStorage.setItem(mockScheduleStorageKey, JSON.stringify(next));
}

function readMockScheduleRules() {
  const stored = window.localStorage.getItem(mockScheduleRuleStorageKey);
  if (!stored) return [] as ScheduleRule[];

  try {
    return JSON.parse(stored) as ScheduleRule[];
  } catch {
    return [];
  }
}

function writeMockScheduleRule(rule: ScheduleRule) {
  const rules = readMockScheduleRules();
  const next = rules.some((item) => item.id === rule.id)
    ? rules.map((item) => (item.id === rule.id ? rule : item))
    : [...rules, rule];
  window.localStorage.setItem(mockScheduleRuleStorageKey, JSON.stringify(next));
}

function materializeMockScheduleRules(startTime: number, endTime: number): Schedule[] {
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

function buildMockMonthPlanningSummary(startTime: number, endTime: number): MonthPlanningSummary[] {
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

function buildMockDailyRecommendations(dayStart: number, dayEnd: number, limit: number): DailyRecommendation[] {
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

function readMockTasks() {
  const stored = window.localStorage.getItem(mockTaskStorageKey);
  if (!stored) return [] as Task[];

  try {
    return normalizeMockTasks(JSON.parse(stored) as Task[]);
  } catch {
    return [];
  }
}

function writeMockTask(task: Task) {
  const tasks = readMockTasks();
  const next = tasks.some((item) => item.id === task.id)
    ? tasks.map((item) => (item.id === task.id ? task : item))
    : [...tasks, task];
  window.localStorage.setItem(mockTaskStorageKey, JSON.stringify(normalizeMockTasks(next)));
}

function normalizeMockTasks(tasks: Task[]) {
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

function readMockFlashcards() {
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

function writeMockFlashcard(card: Flashcard) {
  const cards = readMockFlashcards();
  const next = cards.some((item) => item.id === card.id)
    ? cards.map((item) => (item.id === card.id ? card : item))
    : [...cards, card];
  window.localStorage.setItem(mockFlashcardStorageKey, JSON.stringify(next));
}

function createMissingFlashcardFallback(id: string): Flashcard {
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

function applyMockReview(card: Flashcard, rating: number): Flashcard {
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

function applyMockWhiteboardPositions(data: WhiteboardData): WhiteboardData {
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
  } catch (err) {
    return data;
  }
}
