import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Waves, X } from "lucide-react";
import { Schedule } from "../utils/tauriBridge";
import { useChronosStore } from "../store/useChronosStore";
import { translate } from "../i18n";
import { useSettingsStore } from "../store/useSettingsStore";

const focusSeconds = 25 * 60;

export default function FocusTimer({
  schedule,
  onClose,
}: {
  schedule: Schedule;
  onClose: () => void;
}) {
  const { saveSchedule } = useChronosStore();
  const language = useSettingsStore((state) => state.language);
  const t = (key: string, params?: Record<string, string | number>) => translate(language, key, params);

  // Capture the initial focus duration when the component mounts
  const startFocusDurationRef = useRef(schedule.focus_duration);
  const initialRemaining = useMemo(() => {
    return Math.max(0, focusSeconds - startFocusDurationRef.current);
  }, []);

  const [remaining, setRemaining] = useState(initialRemaining);
  const [isRunning, setIsRunning] = useState(true);
  const [sound, setSound] = useState<"none" | "rain" | "waves" | "forest">("none");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // We use references to always access the latest values in asynchronous callbacks and cleanups
  const remainingRef = useRef(remaining);
  useEffect(() => {
    remainingRef.current = remaining;
  }, [remaining]);

  // Track the total elapsed seconds that have already been saved to the DB
  const savedElapsedRef = useRef(0);

  // Core function to save the elapsed focus duration to the DB
  const saveProgress = async (currentRemaining: number) => {
    const totalElapsed = initialRemaining - currentRemaining;
    const unsavedElapsed = totalElapsed - savedElapsedRef.current;
    if (unsavedElapsed <= 0) return;

    // Immediately mark as saved to prevent double-saving race conditions
    savedElapsedRef.current = totalElapsed;

    const newDuration = startFocusDurationRef.current + totalElapsed;
    const isCompleted = newDuration >= focusSeconds;

    try {
      await saveSchedule({
        id: schedule.id,
        title: schedule.title,
        start_time: schedule.start_time,
        end_time: schedule.end_time,
        type: schedule.type,
        status: isCompleted ? "completed" : schedule.status,
        focus_duration: newDuration,
      });
    } catch (error) {
      // Rollback on failure
      savedElapsedRef.current -= unsavedElapsed;
      console.error("Failed to save focus progress:", error);
    }
  };

  // Timer tick effect
  useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      setRemaining((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning]);

  // Completion effect
  useEffect(() => {
    if (remaining !== 0) return;
    setIsRunning(false);
  }, [remaining]);

  // Periodic and Pause-state saving effect
  useEffect(() => {
    if (!isRunning) {
      // Save immediately when paused
      void saveProgress(remainingRef.current);
      return;
    }

    const interval = window.setInterval(() => {
      void saveProgress(remainingRef.current);
    }, 5000);

    return () => window.clearInterval(interval);
  }, [isRunning]);

  // Unmount saving and audio cleanup effect
  useEffect(() => {
    return () => {
      // Unmount cleanup: save remaining time
      void saveProgress(remainingRef.current);

      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
  }, []);

  // Sound effect
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (sound === "none") {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    audio.src = `/audio/${sound}.ogg`;
    audio.loop = true;
    void audio.play().catch(() => undefined);
  }, [sound]);

  const label = useMemo(() => {
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  }, [remaining]);

  const handleClose = async () => {
    setIsRunning(false);
    await saveProgress(remaining);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#101410]/95 px-5 text-white">
      <button
        aria-label={t("common.close")}
        className="absolute right-5 top-5 grid size-10 place-items-center rounded-md border border-white/20 text-white/80 hover:bg-white/10 transition"
        onClick={handleClose}
        type="button"
      >
        <X size={20} />
      </button>

      <section className="w-full max-w-md text-center">
        <p className="mb-3 text-sm uppercase tracking-[0.24em] text-white/55">
          {t("focus.title")}
        </p>
        <h2 className="mb-8 text-xl font-semibold text-white/90">{schedule.title}</h2>
        <div className={`mx-auto grid size-64 place-items-center rounded-full border border-white/20 bg-white/[0.03] transition-all duration-500 ${isRunning ? "timer-running" : "shadow-[inset_0_0_60px_rgba(255,255,255,0.05)]"}`}>
          <span className="text-6xl font-semibold tabular-nums">{label}</span>
        </div>

        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-[#101410] hover:bg-white/90 active:scale-95 transition"
            onClick={() => setIsRunning((value) => !value)}
            type="button"
          >
            {isRunning ? <Pause size={16} /> : <Play size={16} />}
            {isRunning ? t("focus.pause") : t("focus.resume")}
          </button>
          <select
            className="rounded-md border border-white/20 bg-[#1d241f] px-3 py-2 text-sm text-white hover:border-white/40 focus:outline-none transition"
            onChange={(event) => setSound(event.target.value as typeof sound)}
            value={sound}
          >
            <option value="none">{t("focus.sound.none")}</option>
            <option value="waves">{t("focus.sound.waves")}</option>
            <option value="rain">{t("focus.sound.rain")}</option>
            <option value="forest">{t("focus.sound.forest")}</option>
          </select>
        </div>

        <div className="mt-5 inline-flex items-center gap-2 text-sm text-white/55">
          <Waves size={15} />
          {t("focus.audioRelease")}
        </div>
        <audio ref={audioRef} />
      </section>
    </div>
  );
}
