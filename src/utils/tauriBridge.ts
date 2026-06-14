import {
  applyMockWhiteboardPositions,
  applyMockReview,
  buildMockDailyRecommendations,
  buildMockMonthPlanningSummary,
  createMissingFlashcardFallback,
  invokeWithMock,
  isTauriRuntime,
  materializeMockScheduleRules,
  normalizeMockTasks,
  persistMockFlashcards,
  persistMockSchedules,
  persistMockTasks,
  persistMockWhiteboardPositions,
  readMockFlashcards,
  readMockScheduleRules,
  readMockSchedules,
  readMockTasks,
  writeMockFlashcard,
  writeMockSchedule,
  writeMockScheduleRule,
  writeMockTask,
} from "./mockBridge";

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
  notebook_dir: string;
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

export async function initDatabase(dbDir: string) {
  return invokeWithMock("init_database", { dbDir }, `${dbDir}/metadata.db`);
}

export async function getDataProtectionStatus(): Promise<DataProtectionStatus> {
  return invokeWithMock("get_data_protection_status", {}, {
    data_dir: "chronos_data",
    notebook_dir: "chronos_data/notebook",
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
  return invokeWithMock("create_data_export", {}, {
    export_path: "chronos_data/exports/dev-preview",
    created_at: Date.now(),
  });
}

export async function listDataBackups(): Promise<DataBackupEntry[]> {
  return invokeWithMock("list_data_backups", {}, []);
}

export async function restoreDataBackup(backupPath: string): Promise<string> {
  return invokeWithMock("restore_data_backup", { backupPath }, "chronos_data/backups/dev-preview-restore");
}

export async function listTodaySchedules(): Promise<Schedule[]> {
  const today = startOfToday();
  return listSchedulesBetween(today, today + 24 * 60 * 60 * 1000);
}

export async function listSchedulesBetween(
  startTime: number,
  endTime: number,
): Promise<Schedule[]> {
  return invokeWithMock(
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
  return invokeWithMock(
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

  const saved = await invokeWithMock("upsert_schedule", { input }, fallback);
  if (import.meta.env.DEV) {
    writeMockSchedule(saved);
  }
  return saved;
}

export async function calculateCardFsrs(input: FsrsInput): Promise<FsrsResult> {
  return invokeWithMock("calculate_card_fsrs", { input }, {
    stability: Math.max(input.stability, 1) + input.rating,
    difficulty: Math.max(1, input.difficulty || 4),
    retrievability: 0.9,
    reps: input.reps + 1,
    lapses: input.lapses + (input.rating <= 1 ? 1 : 0),
    next_review: Date.now() + 24 * 60 * 60 * 1000,
  });
}

export async function scanMarkdownCards(rootDir: string): Promise<Flashcard[]> {
  return invokeWithMock("scan_markdown_cards", { rootDir }, []);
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
  const summary = await invokeWithMock("scan_and_sync_flashcards", { rootDir }, fallback);
  if (import.meta.env.DEV) {
    const cards = await listDueFlashcards();
    persistMockFlashcards(cards);
  }
  return summary;
}

export async function listTasks(): Promise<Task[]> {
  return invokeWithMock("list_tasks", {}, readMockTasks());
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
  const saved = await invokeWithMock("upsert_task", { input }, fallback);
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
  const tasks = await invokeWithMock("complete_task", { id }, fallback);
  if (import.meta.env.DEV) {
    persistMockTasks(tasks);
  }
  return normalizeMockTasks(tasks);
}

export async function deleteTask(id: string): Promise<Task[]> {
  const tasks = await invokeWithMock(
    "delete_task",
    { id },
    readMockTasks().filter((task) => task.id !== id && task.parent_id !== id),
  );
  if (import.meta.env.DEV) {
    persistMockTasks(tasks);
  }
  return normalizeMockTasks(tasks);
}

export async function listDueFlashcards(): Promise<Flashcard[]> {
  return invokeWithMock(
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
  const reviewed = await invokeWithMock("review_flashcard", { id, rating }, fallback);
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

  return invokeWithMock("list_whiteboard_data", {}, applyMockWhiteboardPositions(fallback));
}

export async function saveWhiteboardEdges(edges: WhiteboardEdge[]): Promise<void> {
  return invokeWithMock("save_whiteboard_edges", { edges }, undefined);
}

export async function saveWhiteboardPositions(
  positions: Array<{ id: string; x: number; y: number }>,
): Promise<void> {
  if (import.meta.env.DEV) {
    persistMockWhiteboardPositions(positions);
  }
  return invokeWithMock("save_whiteboard_positions", { positions }, undefined);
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
  return invokeWithMock(
    "complete_schedule_focus",
    { scheduleId, durationSeconds },
    undefined,
  );
}

export async function deleteSchedule(id: string): Promise<void> {
  await invokeWithMock("delete_schedule", { id }, undefined);
  if (import.meta.env.DEV) {
    const schedules = readMockSchedules().filter((schedule) => schedule.id !== id);
    persistMockSchedules(schedules);
  }
}

export async function listScheduleRules(): Promise<ScheduleRule[]> {
  return invokeWithMock("list_schedule_rules", {}, readMockScheduleRules());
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
  const saved = await invokeWithMock("upsert_schedule_rule", { input }, fallback);
  if (import.meta.env.DEV) {
    writeMockScheduleRule(saved);
  }
  return saved;
}

export async function listMonthPlanningSummary(
  startTime: number,
  endTime: number,
): Promise<MonthPlanningSummary[]> {
  return invokeWithMock(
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
  return invokeWithMock(
    "list_daily_recommendations",
    { dayStart, dayEnd, limit },
    buildMockDailyRecommendations(dayStart, dayEnd, limit),
  );
}

export async function listFlashcardsByItem(itemId: string): Promise<Flashcard[]> {
  return invokeWithMock(
    "list_flashcards_by_item",
    { itemId },
    readMockFlashcards().filter((card) => card.item_id === itemId),
  );
}

export async function listAllFlashcards(): Promise<Flashcard[]> {
  return invokeWithMock(
    "list_all_flashcards",
    {},
    readMockFlashcards().sort((a, b) => a.created_at - b.created_at),
  );
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function clampProgress(value: number) {
  return Math.min(100, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));
}
