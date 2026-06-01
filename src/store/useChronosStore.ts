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
  saveWhiteboardPositions,
  completeScheduleFocus,
  deleteSchedule as invokeDeleteSchedule,
  listWhiteboardData,
  listFlashcardsByItem,
  saveWhiteboardEdges as invokeSaveWhiteboardEdges,
} from "../utils/tauriBridge";

interface ReviewPool {
  dueCount: number;
  title: string;
}

interface ChronosState {
  schedules: Schedule[];
  dueFlashcards: Flashcard[];
  items: Array<{ id: string; title: string | null; type: string }>;
  reviewPool: ReviewPool;
  isLoading: boolean;
  initDatabase: (dbDir: string) => Promise<void>;
  loadTodaySchedules: () => Promise<void>;
  loadSchedulesBetween: (startTime: number, endTime: number) => Promise<void>;
  saveSchedule: (input: ScheduleInput) => Promise<Schedule>;
  syncFlashcards: (rootDir: string) => Promise<number>;
  loadDueFlashcards: () => Promise<void>;
  rateFlashcard: (id: string, rating: number) => Promise<void>;
  saveNodePositions: (positions: Array<{ id: string; x: number; y: number }>) => Promise<void>;
  completeFocus: (id: string, durationSeconds: number) => Promise<void>;
  loadItems: () => Promise<void>;
  removeSchedule: (id: string) => Promise<void>;
  getFlashcardsByItem: (itemId: string) => Promise<Flashcard[]>;
  saveWhiteboardEdges: (edges: Array<{ id: string; source: string; target: string }>) => Promise<void>;
}

let latestScheduleRequest = 0;

export const useChronosStore = create<ChronosState>((set, get) => ({
  schedules: [],
  dueFlashcards: [],
  items: [],
  reviewPool: {
    dueCount: 0,
    title: "FSRS 今日复习任务",
  },
  isLoading: false,

  async initDatabase(dbDir) {
    await invokeInitDatabase(dbDir);
    await get().loadItems();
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
      await get().loadItems();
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

  async saveNodePositions(positions) {
    await saveWhiteboardPositions(positions);
  },

  async completeFocus(id, durationSeconds) {
    await completeScheduleFocus(id, durationSeconds);
    const schedules = get().schedules;
    const next = schedules.map((s) => {
      if (s.id === id) {
        return {
          ...s,
          status: "completed" as const,
          focus_duration: s.focus_duration + durationSeconds,
        };
      }
      return s;
    });
    set({ schedules: next });
  },

  async loadItems() {
    try {
      const data = await listWhiteboardData();
      const mapped = data.items.map((it) => ({
        id: it.id,
        title: it.title,
        type: it.type
      }));
      set({ items: mapped });
    } catch (e) {
      console.error("failed to load items in store:", e);
    }
  },

  async removeSchedule(id) {
    await invokeDeleteSchedule(id);
    const remaining = get().schedules.filter((s) => s.id !== id);
    set({ schedules: remaining });
  },

  async getFlashcardsByItem(itemId) {
    return listFlashcardsByItem(itemId);
  },

  async saveWhiteboardEdges(edges) {
    await invokeSaveWhiteboardEdges(edges);
  },
}));
