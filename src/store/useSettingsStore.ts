import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "../i18n";

export type ThemeMode = "system" | "light" | "dark";
export type StartupView = "calendar" | "review" | "whiteboard";

interface AppSettingsState {
  language: Locale;
  theme: ThemeMode;
  defaultView: StartupView;
  scheduleReminders: boolean;
  reviewReminders: boolean;
  compactMode: boolean;
  performanceDiagnostics: boolean;
  setLanguage: (language: Locale) => void;
  setTheme: (theme: ThemeMode) => void;
  setDefaultView: (defaultView: StartupView) => void;
  setScheduleReminders: (enabled: boolean) => void;
  setReviewReminders: (enabled: boolean) => void;
  setCompactMode: (enabled: boolean) => void;
  setPerformanceDiagnostics: (enabled: boolean) => void;
}

export const useSettingsStore = create<AppSettingsState>()(
  persist(
    (set) => ({
      language: "zh-CN",
      theme: "system",
      defaultView: "calendar",
      scheduleReminders: true,
      reviewReminders: true,
      compactMode: false,
      performanceDiagnostics: true,
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setDefaultView: (defaultView) => set({ defaultView }),
      setScheduleReminders: (scheduleReminders) => set({ scheduleReminders }),
      setReviewReminders: (reviewReminders) => set({ reviewReminders }),
      setCompactMode: (compactMode) => set({ compactMode }),
      setPerformanceDiagnostics: (performanceDiagnostics) => set({ performanceDiagnostics }),
    }),
    {
      name: "chronoslearn.settings",
      version: 1,
    },
  ),
);

export function resolveThemeMode(theme: ThemeMode) {
  if (theme !== "system") return theme;
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
