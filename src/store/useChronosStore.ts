import { create } from "zustand";
import {
  initDatabase as invokeInitDatabase,
  listSchedulesBetween,
  materializeScheduleRulesBetween,
  listTodaySchedules,
  Schedule,
  ScheduleInput,
  ScheduleRule,
  ScheduleRuleInput,
  upsertSchedule,
  Flashcard,
  scanAndSyncFlashcards,
  listDueFlashcards,
  listAllFlashcards,
  reviewFlashcard,
  saveWhiteboardPositions,
  completeScheduleFocus,
  deleteSchedule as invokeDeleteSchedule,
  listWhiteboardData,
  listFlashcardsByItem,
  saveWhiteboardEdges as invokeSaveWhiteboardEdges,
  SyncSummary,
  Task,
  TaskInput,
  NotebookOutlineNode,
  MonthPlanningSummary,
  DailyRecommendation,
  listTasks,
  upsertTask,
  completeTask as invokeCompleteTask,
  deleteTask as invokeDeleteTask,
  listMonthPlanningSummary,
  listDailyRecommendations,
  listScheduleRules,
  upsertScheduleRule,
} from "../utils/tauriBridge";

interface ReviewPool {
  dueCount: number;
  title: string;
}

interface ChronosState {
  schedules: Schedule[];
  scheduleRules: ScheduleRule[];
  dueFlashcards: Flashcard[];
  allFlashcards: Flashcard[];
  tasks: Task[];
  outlines: NotebookOutlineNode[];
  monthPlanning: MonthPlanningSummary[];
  dailyRecommendations: DailyRecommendation[];
  items: Array<{
    id: string;
    title: string | null;
    type: string;
    preview_text?: string | null;
    updated_at?: number | null;
    card_count?: number;
    due_count?: number;
  }>;
  reviewPool: ReviewPool;
  syncSummary: SyncSummary | null;
  syncError: string | null;
  selectedReviewItemId: string | null;
  selectedReviewOutlineId: string | null;
  whiteboardSelection: string | null;
  isLoading: boolean;
  initDatabase: (dbDir: string) => Promise<void>;
  loadTodaySchedules: () => Promise<void>;
  loadSchedulesBetween: (startTime: number, endTime: number) => Promise<void>;
  loadScheduleRules: () => Promise<void>;
  saveScheduleRule: (input: ScheduleRuleInput) => Promise<ScheduleRule>;
  saveSchedule: (input: ScheduleInput) => Promise<Schedule>;
  loadTasks: () => Promise<void>;
  loadMonthPlanning: (startTime: number, endTime: number) => Promise<void>;
  loadDailyRecommendations: (dayStart: number, dayEnd: number) => Promise<void>;
  saveTask: (input: TaskInput) => Promise<Task>;
  completeTask: (id: string) => Promise<void>;
  removeTask: (id: string) => Promise<void>;
  syncFlashcards: (rootDir: string) => Promise<SyncSummary>;
  loadDueFlashcards: () => Promise<void>;
  loadAllFlashcards: () => Promise<void>;
  rateFlashcard: (id: string, rating: number) => Promise<void>;
  saveNodePositions: (positions: Array<{ id: string; x: number; y: number }>) => Promise<void>;
  completeFocus: (id: string, durationSeconds: number) => Promise<void>;
  loadItems: () => Promise<void>;
  removeSchedule: (id: string) => Promise<void>;
  getFlashcardsByItem: (itemId: string) => Promise<Flashcard[]>;
  saveWhiteboardEdges: (edges: Array<{ id: string; source: string; target: string }>) => Promise<void>;
  setSelectedReviewItemId: (itemId: string | null) => void;
  setSelectedReviewOutlineId: (outlineId: string | null) => void;
  setWhiteboardSelection: (nodeId: string | null) => void;
}

let latestScheduleRequest = 0;

export const useChronosStore = create<ChronosState>((set, get) => ({
  schedules: [],
  scheduleRules: [],
  dueFlashcards: [],
  allFlashcards: [],
  tasks: [],
  outlines: [],
  monthPlanning: [],
  dailyRecommendations: [],
  items: [],
  reviewPool: {
    dueCount: 0,
    title: "FSRS Review",
  },
  syncSummary: null,
  syncError: null,
  selectedReviewItemId: null,
  selectedReviewOutlineId: null,
  whiteboardSelection: null,
  isLoading: false,

  async initDatabase(dbDir) {
    await invokeInitDatabase(dbDir);
    await get().loadItems();
    await get().loadTasks();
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
      let schedules = await materializeScheduleRulesBetween(startTime, endTime);
      if (schedules.length === 0) {
        schedules = await listSchedulesBetween(startTime, endTime);
      }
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

  async loadTasks() {
    try {
      const tasks = await listTasks();
      set({ tasks });
    } catch (e) {
      console.error("failed to load tasks:", e);
    }
  },

  async loadScheduleRules() {
    try {
      const scheduleRules = await listScheduleRules();
      set({ scheduleRules });
    } catch (e) {
      console.error("failed to load schedule rules:", e);
    }
  },

  async saveScheduleRule(input) {
    const saved = await upsertScheduleRule(input);
    await get().loadScheduleRules();
    return saved;
  },

  async loadMonthPlanning(startTime, endTime) {
    try {
      const monthPlanning = await listMonthPlanningSummary(startTime, endTime);
      set({ monthPlanning });
    } catch (e) {
      console.error("failed to load month planning:", e);
    }
  },

  async loadDailyRecommendations(dayStart, dayEnd) {
    try {
      const dailyRecommendations = await listDailyRecommendations(dayStart, dayEnd);
      set({ dailyRecommendations });
    } catch (e) {
      console.error("failed to load daily recommendations:", e);
    }
  },

  async saveTask(input) {
    const saved = await upsertTask(input);
    await get().loadTasks();
    return saved;
  },

  async completeTask(id) {
    const tasks = await invokeCompleteTask(id);
    set({ tasks });
  },

  async removeTask(id) {
    const tasks = await invokeDeleteTask(id);
    const validTaskIds = new Set(tasks.map((task) => task.id));
    set({
      tasks,
      schedules: get().schedules.map((schedule) =>
        schedule.task_id && !validTaskIds.has(schedule.task_id)
          ? { ...schedule, task_id: null }
          : schedule,
      ),
    });
  },

  async syncFlashcards(rootDir) {
    set({ isLoading: true, syncError: null });
    try {
      const count = await scanAndSyncFlashcards(rootDir);
      set({ syncSummary: count, syncError: null });
      await get().loadDueFlashcards();
      await get().loadAllFlashcards();
      await get().loadItems();
      await get().loadTasks();
      return count;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      set({ syncError: message });
      console.error("failed to sync flashcards:", error);
      throw error;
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
          title: "FSRS Review",
        },
      });
    } catch (e) {
      console.error("failed to load due flashcards:", e);
    }
  },

  async loadAllFlashcards() {
    try {
      const cards = await listAllFlashcards();
      set({ allFlashcards: cards });
    } catch (e) {
      console.error("failed to load all flashcards:", e);
    }
  },

  async rateFlashcard(id, rating) {
    await reviewFlashcard(id, rating);
    const remaining = get().dueFlashcards.filter((c) => c.id !== id);
    const allFlashcards = get().allFlashcards.map((card) =>
      card.id === id
        ? {
            ...card,
            state: 2,
            reps: card.reps + 1,
            last_review: Date.now(),
            next_review: Date.now() + 24 * 60 * 60 * 1000,
          }
        : card,
    );
    set({
      dueFlashcards: remaining,
      allFlashcards,
      reviewPool: {
        dueCount: remaining.length,
        title: "FSRS Review",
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
        type: it.type,
        preview_text: it.preview_text,
        updated_at: it.updated_at,
        card_count: it.card_count,
        due_count: it.due_count,
      }));
      set({ items: mapped, outlines: data.outlines, tasks: data.tasks });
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

  setSelectedReviewItemId(itemId) {
    set({ selectedReviewItemId: itemId });
  },

  setSelectedReviewOutlineId(outlineId) {
    set({ selectedReviewOutlineId: outlineId });
  },

  setWhiteboardSelection(nodeId) {
    set({ whiteboardSelection: nodeId });
  },
}));
