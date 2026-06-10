import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "../i18n";

export type ThemeMode = "system" | "light" | "dark";
export type StartupView = "calendar" | "review" | "whiteboard";

interface AppSettingsState {
  language: Locale;
  theme: ThemeMode;
  defaultView: StartupView;
  currentViewMode: StartupView | "settings";
  scheduleReminders: boolean;
  reviewReminders: boolean;
  autoSyncNotebook: boolean;
  compactMode: boolean;
  performanceDiagnostics: boolean;
  setLanguage: (language: Locale) => void;
  setTheme: (theme: ThemeMode) => void;
  setDefaultView: (defaultView: StartupView) => void;
  setCurrentViewMode: (view: StartupView | "settings") => void;
  setScheduleReminders: (enabled: boolean) => void;
  setReviewReminders: (enabled: boolean) => void;
  setAutoSyncNotebook: (enabled: boolean) => void;
  setCompactMode: (enabled: boolean) => void;
  setPerformanceDiagnostics: (enabled: boolean) => void;
  resetSettings: () => void;
}

const defaultSettings = {
  language: "zh-CN" as const,
  theme: "system" as const,
  defaultView: "calendar" as const,
  currentViewMode: "calendar" as const,
  scheduleReminders: true,
  reviewReminders: true,
  autoSyncNotebook: true,
  compactMode: false,
  performanceDiagnostics: true,
};

export const useSettingsStore = create<AppSettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings,
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setDefaultView: (defaultView) => set({ defaultView }),
      setCurrentViewMode: (currentViewMode) => set({ currentViewMode }),
      setScheduleReminders: (scheduleReminders) => set({ scheduleReminders }),
      setReviewReminders: (reviewReminders) => set({ reviewReminders }),
      setAutoSyncNotebook: (autoSyncNotebook) => set({ autoSyncNotebook }),
      setCompactMode: (compactMode) => set({ compactMode }),
      setPerformanceDiagnostics: (performanceDiagnostics) => set({ performanceDiagnostics }),
      resetSettings: () => set(defaultSettings),
    }),
    {
      name: "chronoslearn.settings",
      version: 2,
    },
  ),
);

export function resolveThemeMode(theme: ThemeMode) {
  if (theme !== "system") return theme;
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
