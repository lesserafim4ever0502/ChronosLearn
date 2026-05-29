import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Waves, X } from "lucide-react";
import { Schedule } from "../utils/tauriBridge";

const focusSeconds = 25 * 60;

export default function FocusTimer({
  schedule,
  onClose,
}: {
  schedule: Schedule;
  onClose: () => void;
}) {
  const [remaining, setRemaining] = useState(focusSeconds);
  const [isRunning, setIsRunning] = useState(true);
  const [sound, setSound] = useState<"none" | "rain" | "waves" | "forest">("none");
  const audioRef = useRef<HTMLAudioElement | null>(null);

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
  }, [remaining]);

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

      <section className="w-full max-w-md text-center">
        <p className="mb-3 text-sm uppercase tracking-[0.24em] text-white/55">
          Focus Session
        </p>
        <h2 className="mb-8 text-xl font-semibold">{schedule.title}</h2>
        <div className="mx-auto grid size-64 place-items-center rounded-full border border-white/20 bg-white/[0.03] shadow-[inset_0_0_60px_rgba(255,255,255,0.05)]">
          <span className="text-6xl font-semibold tabular-nums">{label}</span>
        </div>

        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-[#101410]"
            onClick={() => setIsRunning((value) => !value)}
            type="button"
          >
            {isRunning ? <Pause size={16} /> : <Play size={16} />}
            {isRunning ? "暂停" : "继续"}
          </button>
          <select
            className="rounded-md border border-white/20 bg-[#1d241f] px-3 py-2 text-sm text-white"
            onChange={(event) => setSound(event.target.value as typeof sound)}
            value={sound}
          >
            <option value="none">无白噪音</option>
            <option value="waves">海浪</option>
            <option value="rain">雨声</option>
            <option value="forest">森林</option>
          </select>
        </div>

        <div className="mt-5 inline-flex items-center gap-2 text-sm text-white/55">
          <Waves size={15} />
          Audio 会在退出时显式释放。
        </div>
        <audio ref={audioRef} />
      </section>
    </div>
  );
}
