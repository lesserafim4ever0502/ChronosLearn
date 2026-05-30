import { invoke } from "@tauri-apps/api/core";

export type ScheduleStatus = "pending" | "completed";
export type ScheduleType = "normal" | "srs_review";

export interface Schedule {
  id: string;
  item_id: string | null;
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
  title: string;
  start_time: number;
  end_time: number;
  type: ScheduleType;
  status?: ScheduleStatus;
}

export interface Flashcard {
  id: string;
  item_id: string;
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

const now = Date.now();
const mockSchedules: Schedule[] = [
  {
    id: "mock-schedule-1",
    item_id: null,
    title: "Review: TCP three-way handshake",
    start_time: startOfToday() + 9 * 60 * 60 * 1000,
    end_time: startOfToday() + 9.5 * 60 * 60 * 1000,
    type: "srs_review",
    status: "pending",
    focus_duration: 0,
    created_at: now,
  },
  {
    id: "mock-schedule-2",
    item_id: null,
    title: "Build ChronosLearn calendar shell",
    start_time: startOfToday() + 14 * 60 * 60 * 1000,
    end_time: startOfToday() + 15.5 * 60 * 60 * 1000,
    type: "normal",
    status: "pending",
    focus_duration: 0,
    created_at: now,
  },
];
const mockScheduleStorageKey = "chronoslearn.mockSchedules";

export async function initDatabase(dbDir: string) {
  return withMock("init_database", { dbDir }, `${dbDir}/metadata.db`);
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
  const fallback = {
    id: input.id ?? crypto.randomUUID(),
    item_id: input.item_id ?? null,
    title: input.title,
    start_time: input.start_time,
    end_time: input.end_time,
    type: input.type,
    status: input.status ?? "pending",
    focus_duration: 0,
    created_at: Date.now(),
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

async function withMock<T>(
  command: string,
  args: Record<string, unknown>,
  fallback: T,
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    if (import.meta.env.DEV) {
      return fallback;
    }

    throw error;
  }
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
