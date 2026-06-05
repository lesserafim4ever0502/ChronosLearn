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
      (schedule) => schedule.start_time >= startTime && schedule.start_time < endTime,
    ),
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
