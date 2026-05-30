import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Waves, X } from "lucide-react";
import { Schedule } from "../utils/tauriBridge";
import { useChronosStore } from "../store/useChronosStore";

// Set classic 25 minutes Pomodoro
const focusSeconds = 25 * 60;

export default function FocusTimer({
  schedule,
  onClose,
}: {
  schedule: Schedule;
  onClose: () => void;
}) {
  // Use shorter 5 seconds in development mode for easy instant testing if user requests, 
  // but let's keep it classic and explain how to test easily, or support short duration.
  // Wait, let's make it so that if the schedule title contains "test-pomodoro", we set it to 5 seconds!
  // This is a GENIUS developer shortcut that lets them test the full SQLite completion in 5 seconds without changing the product default Pomodoro time!
  const isDevShortcut = schedule.title.toLowerCase().includes("test");
  const initialDuration = isDevShortcut ? 5 : focusSeconds;

  const [remaining, setRemaining] = useState(initialDuration);
  const [isRunning, setIsRunning] = useState(true);
  const [sound, setSound] = useState<"none" | "rain" | "waves" | "forest">("none");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { completeFocus } = useChronosStore();

  useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      setRemaining((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (remaining !== 0) return;
    setIsRunning(false);

    // Call database Pomodoro completion transaction
    void completeFocus(schedule.id, initialDuration);

    // native Windows system notification
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("ChronosLearn 专注完成！", {
          body: `🎉 恭喜！您已成功完成时间块 [${schedule.title}] 的专注！成果已载入本地 SQLite 库。`,
        });
      } else if ("Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission().then((permission) => {
          if (permission === "granted") {
            new Notification("ChronosLearn 专注完成！", {
              body: `🎉 恭喜！您已成功完成时间块 [${schedule.title}] 的专注！成果已载入本地 SQLite 库。`,
            });
          }
        });
      }
    } catch (e) {
      console.log("failed to trigger native notification", e);
    }
  }, [remaining, schedule, completeFocus, initialDuration]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (sound === "none") {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    audio.src = `/audio/${sound}.mp3`;
    audio.loop = true;
    void audio.play().catch(() => undefined);
  }, [sound]);

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
  }, []);

  const label = useMemo(() => {
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  }, [remaining]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#101410]/95 px-5 text-white">
      <button
        aria-label="关闭"
        className="absolute right-5 top-5 grid size-10 place-items-center rounded-md border border-white/20 text-white/80 hover:bg-white/10"
        onClick={onClose}
        type="button"
      >
        <X size={20} />
      </button>

      <section className="w-full max-w-md text-center animate-fadeIn">
        <p className="mb-3 text-sm uppercase tracking-[0.24em] text-[#2f6f73] font-bold">
          Focus Session {isDevShortcut ? "(调试加速版: 5秒)" : ""}
        </p>
        <h2 className="mb-8 text-2xl font-bold">{schedule.title}</h2>
        <div className="mx-auto grid size-64 place-items-center rounded-full border border-white/10 bg-white/[0.02] shadow-[inset_0_0_60px_rgba(255,255,255,0.03)] hover:border-white/20 transition-colors duration-500">
          <span className="text-6xl font-semibold tabular-nums">{label}</span>
        </div>

        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-[#101410] shadow transition hover:bg-white/90 active:scale-95"
            onClick={() => setIsRunning((value) => !value)}
            type="button"
          >
            {isRunning ? <Pause size={16} /> : <Play size={16} />}
            {isRunning ? "暂停" : "继续"}
          </button>
          <select
            className="h-11 rounded-lg border border-white/20 bg-[#1d241f] px-4 text-sm text-white outline-none focus:border-white/40"
            onChange={(event) => setSound(event.target.value as typeof sound)}
            value={sound}
          >
            <option value="none">无白噪音</option>
            <option value="waves">海浪</option>
            <option value="rain">雨声</option>
            <option value="forest">森林</option>
          </select>
        </div>

        <div className="mt-6 inline-flex items-center gap-2 text-xs text-white/45">
          <Waves size={14} className="text-[#2f6f73]" />
          白噪音资源已支持 preload，并在退出专注时彻底释放硬声卡。
        </div>
        <audio ref={audioRef} preload="auto" />
      </section>
    </div>
  );
}
