import { useMemo, useRef } from "react";
import { AlarmClock, GripVertical } from "lucide-react";
import { useChronosStore } from "../store/useChronosStore";
import { Schedule, ScheduleType } from "../utils/tauriBridge";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hours = Array.from({ length: 24 }, (_, index) => index);
const hourHeight = 52;

export default function CalendarGrid({
  onStartFocus,
}: {
  onStartFocus: (scheduleId: string) => void;
}) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const { schedules, reviewPool, saveSchedule } = useChronosStore();
  const weekStart = useMemo(() => getWeekStart(new Date()), []);

  const createSchedule = async (
    title: string,
    type: ScheduleType,
    dayIndex: number,
    hour: number,
  ) => {
    const start = new Date(weekStart);
    start.setDate(weekStart.getDate() + dayIndex);
    start.setHours(hour, 0, 0, 0);
    const end = new Date(start);
    end.setMinutes(type === "srs_review" ? 30 : 60);

    await saveSchedule({
      title,
      type,
      start_time: start.getTime(),
      end_time: end.getTime(),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <aside className="hidden w-72 shrink-0 border-r border-[#d9d2c3] bg-[#fbfaf7]/70 p-4 md:block">
        <h2 className="mb-3 text-sm font-semibold text-[#435047]">任务池</h2>
        <PoolCard
          accent="bg-[#bc5f4d]"
          count={reviewPool.dueCount}
          title={reviewPool.title}
          type="srs_review"
          onDropToCalendar={createSchedule}
        />
        <PoolCard
          accent="bg-[#2f6f73]"
          count={3}
          title="未排程 Todo"
          type="normal"
          onDropToCalendar={createSchedule}
        />
      </aside>

      <div className="min-w-0 flex-1 overflow-auto p-4 md:p-5">
        <div className="min-w-[900px] overflow-hidden rounded-lg border border-[#d9d2c3] bg-[#fffdf9]">
          <div className="grid grid-cols-[64px_repeat(7,minmax(110px,1fr))] border-b border-[#d9d2c3] bg-[#f8f5ee]">
            <div className="border-r border-[#d9d2c3] px-3 py-3 text-xs text-[#647067]">
              UTC+8
            </div>
            {days.map((day, index) => (
              <div
                className="border-r border-[#d9d2c3] px-3 py-3 last:border-r-0"
                key={day}
              >
                <div className="text-sm font-semibold">{day}</div>
                <div className="text-xs text-[#647067]">
                  {formatDate(addDays(weekStart, index))}
                </div>
              </div>
            ))}
          </div>

          <div
            className="relative grid grid-cols-[64px_repeat(7,minmax(110px,1fr))]"
            data-calendar-grid
            ref={gridRef}
          >
            <div>
              {hours.map((hour) => (
                <div
                  className="calendar-hour border-r border-[#d9d2c3] px-2 pt-1 text-right text-xs text-[#8a938c]"
                  key={hour}
                >
                  {`${hour.toString().padStart(2, "0")}:00`}
                </div>
              ))}
            </div>
            {days.map((day) => (
              <div className="relative border-r border-[#e5ded1] last:border-r-0" key={day}>
                {hours.map((hour) => (
                  <div
                    className="calendar-hour border-b border-[#eee8dc]"
                    key={`${day}-${hour}`}
                  />
                ))}
              </div>
            ))}

            <div className="pointer-events-none absolute inset-y-0 left-16 right-0">
              {schedules.map((schedule) => (
                <ScheduleBlock
                  key={schedule.id}
                  schedule={schedule}
                  weekStart={weekStart}
                  onStartFocus={onStartFocus}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PoolCard({
  accent,
  count,
  title,
  type,
  onDropToCalendar,
}: {
  accent: string;
  count: number;
  title: string;
  type: ScheduleType;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    dayIndex: number,
    hour: number,
  ) => Promise<void>;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = cardRef.current;
    if (!element) return;

    const startX = event.clientX;
    const startY = event.clientY;
    element.setPointerCapture(event.pointerId);
    element.style.willChange = "transform";
    element.style.zIndex = "20";

    const onPointerMove = (moveEvent: PointerEvent) => {
      element.style.transform = `translate3d(${moveEvent.clientX - startX}px, ${
        moveEvent.clientY - startY
      }px, 0px)`;
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      element.releasePointerCapture(event.pointerId);
      element.style.transform = "translate3d(0, 0, 0)";
      element.style.willChange = "auto";
      element.style.zIndex = "auto";
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      const target = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
      const calendar = target?.closest("[data-calendar-grid]");
      if (!calendar) return;

      const rect = calendar.getBoundingClientRect();
      const x = upEvent.clientX - rect.left - 64;
      const y = upEvent.clientY - rect.top;
      const dayIndex = Math.max(0, Math.min(6, Math.floor(x / ((rect.width - 64) / 7))));
      const hour = Math.max(0, Math.min(23, Math.floor(y / hourHeight)));
      await onDropToCalendar(`${title} (${count})`, type, dayIndex, hour);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  return (
    <div
      className="schedule-block mb-3 rounded-lg border border-[#d9d2c3] bg-white p-3 shadow-sm"
      data-calendar-pool-card
      onPointerDown={onPointerDown}
      ref={cardRef}
    >
      <div className="flex items-center justify-between">
        <span className={`h-2.5 w-2.5 rounded-full ${accent}`} />
        <GripVertical className="text-[#8a938c]" size={16} />
      </div>
      <div className="mt-3 text-sm font-semibold">{title}</div>
      <div className="mt-1 text-xs text-[#647067]">{count} items ready</div>
    </div>
  );
}

function ScheduleBlock({
  schedule,
  weekStart,
  onStartFocus,
}: {
  schedule: Schedule;
  weekStart: Date;
  onStartFocus: (scheduleId: string) => void;
}) {
  const position = getSchedulePosition(schedule, weekStart);
  if (!position) return null;

  return (
    <button
      className={`pointer-events-auto absolute overflow-hidden rounded-md px-2 py-1 text-left text-xs text-white transition hover:brightness-105 ${
        schedule.type === "srs_review" ? "bg-[#bc5f4d]" : "bg-[#2f6f73]"
      }`}
      onDoubleClick={() => onStartFocus(schedule.id)}
      style={{
        left: `${position.left}%`,
        top: position.top,
        width: `${position.width}%`,
        height: Math.max(position.height, 30),
      }}
      title="双击进入专注模式"
      type="button"
    >
      <div className="flex min-w-0 items-center gap-1 font-semibold">
        <AlarmClock size={13} />
        <span className="truncate">{schedule.title}</span>
      </div>
      <div className="truncate opacity-85">
        {formatTime(schedule.start_time)} - {formatTime(schedule.end_time)}
      </div>
    </button>
  );
}

function getSchedulePosition(schedule: Schedule, weekStart: Date) {
  const start = new Date(schedule.start_time);
  const end = new Date(schedule.end_time);
  const dayIndex = Math.floor(
    (startOfDay(start).getTime() - weekStart.getTime()) / 86_400_000,
  );
  if (dayIndex < 0 || dayIndex > 6) return null;

  const minutes = start.getHours() * 60 + start.getMinutes();
  const duration = Math.max(15, (end.getTime() - start.getTime()) / 60_000);
  return {
    left: (dayIndex / 7) * 100,
    width: 100 / 7,
    top: (minutes / 60) * hourHeight,
    height: (duration / 60) * hourHeight,
  };
}

function getWeekStart(date: Date) {
  const result = startOfDay(date);
  const day = result.getDay() || 7;
  result.setDate(result.getDate() - day + 1);
  return result;
}

function startOfDay(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function addDays(date: Date, daysToAdd: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + daysToAdd);
  return result;
}

function formatDate(date: Date) {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp));
}
