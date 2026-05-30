import { create } from "zustand";
import {
  initDatabase as invokeInitDatabase,
  listSchedulesBetween,
  listTodaySchedules,
  Schedule,
  ScheduleInput,
  upsertSchedule,
  Flashcard,
  scanAndSyncFlashcards,
  listDueFlashcards,
  reviewFlashcard,
} from "../utils/tauriBridge";

interface ReviewPool {
  dueCount: number;
  title: string;
}

interface ChronosState {
  schedules: Schedule[];
  dueFlashcards: Flashcard[];
  reviewPool: ReviewPool;
  isLoading: boolean;
  initDatabase: (dbDir: string) => Promise<void>;
  loadTodaySchedules: () => Promise<void>;
  loadSchedulesBetween: (startTime: number, endTime: number) => Promise<void>;
  saveSchedule: (input: ScheduleInput) => Promise<Schedule>;
  syncFlashcards: (rootDir: string) => Promise<number>;
  loadDueFlashcards: () => Promise<void>;
  rateFlashcard: (id: string, rating: number) => Promise<void>;
}

let latestScheduleRequest = 0;

export const useChronosStore = create<ChronosState>((set, get) => ({
  schedules: [],
  dueFlashcards: [],
  reviewPool: {
    dueCount: 0,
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

  async syncFlashcards(rootDir) {
    set({ isLoading: true });
    try {
      const count = await scanAndSyncFlashcards(rootDir);
      await get().loadDueFlashcards();
      return count;
    } finally {
      set({ isLoading: false });
    }
  },

  async loadDueFlashcards() {
    try {
      const cards = await listDueFlashcards();
      set({
        dueFlashcards: cards,
        reviewPool: {
          dueCount: cards.length,
          title: "FSRS 今日复习任务",
        },
      });
    } catch (e) {
      console.error("failed to load due flashcards:", e);
    }
  },

  async rateFlashcard(id, rating) {
    await reviewFlashcard(id, rating);
    const remaining = get().dueFlashcards.filter((c) => c.id !== id);
    set({
      dueFlashcards: remaining,
      reviewPool: {
        dueCount: remaining.length,
        title: "FSRS 今日复习任务",
      },
    });
  },
}));
