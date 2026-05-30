import { create } from "zustand";
import {
  initDatabase as invokeInitDatabase,
  listSchedulesBetween,
  listTodaySchedules,
  Schedule,
  ScheduleInput,
  upsertSchedule,
} from "../utils/tauriBridge";

interface ReviewPool {
  dueCount: number;
  title: string;
}

interface ChronosState {
  schedules: Schedule[];
  reviewPool: ReviewPool;
  isLoading: boolean;
  initDatabase: (dbDir: string) => Promise<void>;
  loadTodaySchedules: () => Promise<void>;
  loadSchedulesBetween: (startTime: number, endTime: number) => Promise<void>;
  saveSchedule: (input: ScheduleInput) => Promise<Schedule>;
}

let latestScheduleRequest = 0;

export const useChronosStore = create<ChronosState>((set, get) => ({
  schedules: [],
  reviewPool: {
    dueCount: 40,
    title: "FSRS 今日复习任务",
  },
  isLoading: false,

  async initDatabase(dbDir) {
    await invokeInitDatabase(dbDir);
  },

  async loadTodaySchedules() {
    const requestId = ++latestScheduleRequest;
    set({ isLoading: true });
    try {
      const schedules = await listTodaySchedules();
      if (requestId === latestScheduleRequest) {
        set({ schedules });
      }
    } finally {
      if (requestId === latestScheduleRequest) {
        set({ isLoading: false });
      }
    }
  },

  async loadSchedulesBetween(startTime, endTime) {
    const requestId = ++latestScheduleRequest;
    set({ isLoading: true });
    try {
      const schedules = await listSchedulesBetween(startTime, endTime);
      if (requestId === latestScheduleRequest) {
        set({ schedules });
      }
    } finally {
      if (requestId === latestScheduleRequest) {
        set({ isLoading: false });
      }
    }
  },

  async saveSchedule(input) {
    const saved = await upsertSchedule(input);
    const schedules = get().schedules;
    const next = schedules.some((schedule) => schedule.id === saved.id)
      ? schedules.map((schedule) => (schedule.id === saved.id ? saved : schedule))
      : [...schedules, saved];

    set({ schedules: next.sort((a, b) => a.start_time - b.start_time) });
    return saved;
  },
}));
