import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlarmClock,
  Briefcase,
  CalendarDays,
  Check,
  Edit2,
  GripVertical,
  PanelLeftOpen,
  Plus,
} from "lucide-react";
import { useChronosStore } from "../store/useChronosStore";
import { Schedule, ScheduleStatus, ScheduleType } from "../utils/tauriBridge";

type CalendarMode = "day" | "workweek" | "week";

interface DropSlot {
  dayIndex: number;
  minutes: number;
}

interface TaskPoolItem {
  id: string;
  title: string;
  type: ScheduleType;
  count: number;
  accent: string;
}

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hours = Array.from({ length: 24 }, (_, index) => index);
const hourHeight = 52;
const timeAxisWidth = 64;
const snapMinutes = 30;
const defaultDurationMinutes = 60;
const minDurationMinutes = 30;
const taskPoolStorageKey = "chronoslearn.taskPool";

export default function CalendarGrid({
  onStartFocus,
}: {
  onStartFocus: (scheduleId: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const topScrollRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<CalendarMode>(() =>
    window.innerWidth < 900 ? "day" : "workweek",
  );
  const [isPoolOpen, setIsPoolOpen] = useState(false);
  const { schedules, reviewPool, loadSchedulesBetween, saveSchedule } =
    useChronosStore();

  const today = useMemo(() => startOfDay(new Date()), []);
  const weekStart = useMemo(() => getWeekStart(today), [today]);
  const visibleDates = useMemo(
    () => getVisibleDates(mode, today, weekStart),
    [mode, today, weekStart],
  );
  const visibleStartTime = visibleDates[0].getTime();
  const visibleEndTime = addDays(visibleDates[visibleDates.length - 1], 1).getTime();
  const calendarMinWidth = mode === "week" ? 900 : mode === "workweek" ? 720 : 0;
  const gridTemplateColumns = `${timeAxisWidth}px repeat(${visibleDates.length}, minmax(${
    mode === "day" ? 240 : 110
  }px, 1fr))`;
  const [taskPoolItems, setTaskPoolItems] = useState<TaskPoolItem[]>(() =>
    readTaskPoolItems(reviewPool.title, reviewPool.dueCount),
  );

  useEffect(() => {
    void loadSchedulesBetween(visibleStartTime, visibleEndTime);
  }, [loadSchedulesBetween, visibleEndTime, visibleStartTime]);

  useEffect(() => {
    setTaskPoolItems((items) =>
      items.map((item) =>
        item.id === "fsrs-review"
          ? { ...item, title: reviewPool.title, count: reviewPool.dueCount }
          : item,
      ),
    );
  }, [reviewPool.dueCount, reviewPool.title]);

  useEffect(() => {
    writeTaskPoolItems(taskPoolItems);
  }, [taskPoolItems]);

  const createSchedule = async (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
  ) => {
    const start = dateAtMinutes(visibleDates[slot.dayIndex], slot.minutes);
    const end = new Date(start.getTime() + defaultDurationMinutes * 60_000);

    await saveSchedule({
      title,
      type,
      start_time: start.getTime(),
      end_time: end.getTime(),
    });
  };

  const moveSchedule = async (schedule: Schedule, slot: DropSlot) => {
    const duration = Math.max(
      minDurationMinutes * 60_000,
      schedule.end_time - schedule.start_time,
    );
    const start = dateAtMinutes(visibleDates[slot.dayIndex], slot.minutes);
    const end = new Date(start.getTime() + duration);
    await persistScheduleTime(schedule, start, end, saveSchedule);
  };

  const resizeSchedule = async (schedule: Schedule, durationMinutes: number) => {
    const start = new Date(schedule.start_time);
    const end = new Date(
      start.getTime() + Math.max(minDurationMinutes, durationMinutes) * 60_000,
    );
    await persistScheduleTime(schedule, start, end, saveSchedule);
  };

  const syncHorizontalScroll = (source: "top" | "body") => {
    const top = topScrollRef.current;
    const body = scrollRef.current;
    if (!top || !body) return;

    if (source === "top") {
      body.scrollLeft = top.scrollLeft;
    } else {
      top.scrollLeft = body.scrollLeft;
    }
  };

  const updateDropPreview = (slot: DropSlot | null) => {
    const preview = previewRef.current;
    if (!preview) return;

    if (!slot) {
      preview.hidden = true;
      return;
    }

    preview.hidden = false;
    preview.style.height = `${(defaultDurationMinutes / 60) * hourHeight}px`;
    preview.style.left = `${(slot.dayIndex / visibleDates.length) * 100}%`;
    preview.style.top = `${(slot.minutes / 60) * hourHeight}px`;
    preview.style.width = `${100 / visibleDates.length}%`;
  };

  const updateTaskTitle = (id: string, title: string) => {
    setTaskPoolItems((items) =>
      items.map((item) => (item.id === id ? { ...item, title } : item)),
    );
  };

  const addTask = (title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setTaskPoolItems((items) => [
      ...items,
      {
        id: crypto.randomUUID(),
        title: trimmed,
        type: "normal",
        count: 1,
        accent: "bg-[#2f6f73]",
      },
    ]);
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <aside className="hidden w-72 shrink-0 border-r border-[#d9d2c3] bg-[#fbfaf7]/70 p-4 md:block">
        <TaskPool
          items={taskPoolItems}
          onAddTask={addTask}
          onDropToCalendar={createSchedule}
          onUpdateTitle={updateTaskTitle}
          updateDropPreview={updateDropPreview}
        />
      </aside>

      <section className="flex min-w-0 flex-1 flex-col p-4 md:p-5">
        <div className="mb-3 grid grid-cols-1 gap-2 sm:flex sm:items-center sm:justify-between">
          <div className="flex rounded-md border border-[#cfc7b6] bg-[#fffdf9] p-1">
            <ModeButton
              active={mode === "day"}
              icon={<CalendarDays size={15} />}
              label="Day"
              onClick={() => setMode("day")}
            />
            <ModeButton
              active={mode === "workweek"}
              icon={<Briefcase size={15} />}
              label="Work Week"
              onClick={() => setMode("workweek")}
              shortLabel="Work"
            />
            <ModeButton
              active={mode === "week"}
              icon={<CalendarDays size={15} />}
              label="Week"
              onClick={() => setMode("week")}
            />
          </div>

          <button
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#cfc7b6] bg-[#fffdf9] px-3 py-2 text-sm text-[#435047] sm:w-auto md:hidden"
            onClick={() => setIsPoolOpen(true)}
            type="button"
          >
            <PanelLeftOpen size={16} />
            任务池
          </button>
        </div>

        {calendarMinWidth > 0 ? (
          <div
            className="mb-2 h-4 overflow-x-auto overflow-y-hidden"
            onScroll={() => syncHorizontalScroll("top")}
            ref={topScrollRef}
          >
            <div style={{ height: 1, width: calendarMinWidth }} />
          </div>
        ) : null}

        <div
          className="min-h-0 flex-1 overflow-auto"
          onScroll={() => syncHorizontalScroll("body")}
          ref={scrollRef}
        >
          <div
            className="overflow-hidden rounded-lg border border-[#d9d2c3] bg-[#fffdf9]"
            style={{ minWidth: calendarMinWidth || "100%" }}
          >
            <div
              className="grid border-b border-[#d9d2c3] bg-[#f8f5ee]"
              style={{ gridTemplateColumns }}
            >
              <div className="border-r border-[#d9d2c3] px-3 py-3 text-xs text-[#647067]">
                UTC+8
              </div>
              {visibleDates.map((date) => (
                <div
                  className="border-r border-[#d9d2c3] px-3 py-3 last:border-r-0"
                  key={date.toISOString()}
                >
                  <div className="text-sm font-semibold">
                    {weekdayLabels[date.getDay()]}
                  </div>
                  <div className="text-xs text-[#647067]">{formatDate(date)}</div>
                </div>
              ))}
            </div>

            <div
              className="relative grid"
              data-calendar-days-count={visibleDates.length}
              data-calendar-grid
              style={{ gridTemplateColumns }}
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

              {visibleDates.map((date) => (
                <div
                  className="relative border-r border-[#e5ded1] last:border-r-0"
                  key={date.toISOString()}
                >
                  {hours.map((hour) => (
                    <div
                      className="calendar-hour border-b border-[#eee8dc]"
                      key={`${date.toISOString()}-${hour}`}
                    />
                  ))}
                </div>
              ))}

              <div className="pointer-events-none absolute inset-y-0 left-16 right-0">
                <div
                  className="absolute rounded-md border border-[#23352d] bg-[#23352d]/10"
                  hidden
                  ref={previewRef}
                />
                {schedules.map((schedule) => (
                  <ScheduleBlock
                    key={schedule.id}
                    onMoveSchedule={moveSchedule}
                    onResizeSchedule={resizeSchedule}
                    onStartFocus={onStartFocus}
                    schedule={schedule}
                    updateDropPreview={updateDropPreview}
                    visibleDates={visibleDates}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {isPoolOpen ? (
        <div className="fixed inset-0 z-50 bg-black/20 md:hidden">
          <button
            aria-label="关闭任务池"
            className="absolute inset-0 h-full w-full"
            onClick={() => setIsPoolOpen(false)}
            type="button"
          />
          <aside className="absolute bottom-0 left-0 right-0 rounded-t-lg border border-[#d9d2c3] bg-[#fbfaf7] p-4 shadow-xl">
            <TaskPool
              items={taskPoolItems}
              onAddTask={addTask}
              onDropToCalendar={async (title, type, slot) => {
                await createSchedule(title, type, slot);
                setIsPoolOpen(false);
              }}
              onUpdateTitle={updateTaskTitle}
              updateDropPreview={updateDropPreview}
            />
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function TaskPool({
  items,
  onAddTask,
  onDropToCalendar,
  onUpdateTitle,
  updateDropPreview,
}: {
  items: TaskPoolItem[];
  onAddTask: (title: string) => void;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
  ) => Promise<void>;
  onUpdateTitle: (id: string, title: string) => void;
  updateDropPreview: (slot: DropSlot | null) => void;
}) {
  const [newTitle, setNewTitle] = useState("");

  return (
    <>
      <h2 className="mb-3 text-sm font-semibold text-[#435047]">任务池</h2>
      {items.map((item) => (
        <PoolCard
          item={item}
          key={item.id}
          onDropToCalendar={onDropToCalendar}
          onUpdateTitle={onUpdateTitle}
          updateDropPreview={updateDropPreview}
        />
      ))}
      <form
        className="mt-3 flex items-stretch gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onAddTask(newTitle);
          setNewTitle("");
        }}
      >
        <input
          className="h-11 min-w-0 flex-1 rounded-md border border-[#cfc7b6] bg-white px-3 text-sm outline-none focus:border-[#23352d]"
          onChange={(event) => setNewTitle(event.currentTarget.value)}
          placeholder="新任务"
          value={newTitle}
        />
        <button
          aria-label="新增任务"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-[#23352d] text-white"
          type="submit"
        >
          <Plus size={16} />
        </button>
      </form>
    </>
  );
}

function ModeButton({
  active,
  icon,
  label,
  onClick,
  shortLabel,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
  shortLabel?: string;
}) {
  return (
    <button
      className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1 rounded px-2 py-1.5 text-sm sm:flex-none sm:px-3 ${
        active ? "bg-[#23352d] text-white" : "text-[#435047] hover:bg-[#eee8dc]"
      }`}
      onClick={onClick}
      type="button"
    >
      <span className="hidden sm:inline-flex">{icon}</span>
      <span className="truncate sm:hidden">{shortLabel ?? label}</span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function PoolCard({
  item,
  onDropToCalendar,
  onUpdateTitle,
  updateDropPreview,
}: {
  item: TaskPoolItem;
  onDropToCalendar: (
    title: string,
    type: ScheduleType,
    slot: DropSlot,
  ) => Promise<void>;
  onUpdateTitle: (id: string, title: string) => void;
  updateDropPreview: (slot: DropSlot | null) => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);

  useEffect(() => {
    setDraftTitle(item.title);
  }, [item.title]);

  const commitTitle = () => {
    const nextTitle = draftTitle.trim();
    if (nextTitle) {
      onUpdateTitle(item.id, nextTitle);
    } else {
      setDraftTitle(item.title);
    }
    setIsEditing(false);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    const element = cardRef.current;
    if (!element) return;

    const startX = event.clientX;
    const startY = event.clientY;
    let rafId = 0;
    let nextX = 0;
    let nextY = 0;
    element.setPointerCapture(event.pointerId);
    element.style.willChange = "transform";
    element.style.zIndex = "20";
    element.style.pointerEvents = "none";
    element.style.transition = "none";

    const applyTransform = () => {
      rafId = 0;
      element.style.transform = `translate3d(${nextX}px, ${nextY}px, 0px)`;
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      nextX = moveEvent.clientX - startX;
      nextY = moveEvent.clientY - startY;
      if (!rafId) rafId = requestAnimationFrame(applyTransform);
      updateDropPreview(getCalendarDrop(moveEvent));
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      element.releasePointerCapture(event.pointerId);
      element.style.transform = "translate3d(0, 0, 0)";
      element.style.willChange = "auto";
      element.style.zIndex = "auto";
      element.style.pointerEvents = "auto";
      element.style.transition = "";
      if (rafId) cancelAnimationFrame(rafId);
      updateDropPreview(null);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      const drop = getCalendarDrop(upEvent);
      if (!drop) return;
      await onDropToCalendar(`${item.title} (${item.count})`, item.type, drop);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  return (
    <div
      className="schedule-block mb-3 select-none rounded-lg border border-[#d9d2c3] bg-white p-3 shadow-sm"
      data-calendar-pool-card
      ref={cardRef}
    >
      <div className="flex items-center justify-between">
        <span className={`h-2.5 w-2.5 rounded-full ${item.accent}`} />
        <div className="flex items-center gap-1">
          <button
            aria-label="编辑任务"
            className="grid size-7 place-items-center rounded text-[#647067] hover:bg-[#eee8dc]"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (isEditing) {
                commitTitle();
              } else {
                setIsEditing(true);
              }
            }}
            type="button"
          >
            {isEditing ? <Check size={14} /> : <Edit2 size={14} />}
          </button>
          <button
            aria-label="拖动到日历"
            className="grid size-7 touch-none place-items-center rounded text-[#8a938c] hover:bg-[#eee8dc]"
            onPointerDown={onPointerDown}
            type="button"
          >
            <GripVertical size={16} />
          </button>
        </div>
      </div>
      {isEditing ? (
        <input
          autoFocus
          className="mt-3 w-full rounded-md border border-[#cfc7b6] px-2 py-1 text-sm font-semibold outline-none focus:border-[#23352d]"
          onBlur={commitTitle}
          onChange={(event) => setDraftTitle(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") commitTitle();
            if (event.key === "Escape") {
              setDraftTitle(item.title);
              setIsEditing(false);
            }
          }}
          value={draftTitle}
        />
      ) : (
        <div className="mt-3 text-sm font-semibold">{item.title}</div>
      )}
      <div className="mt-1 text-xs text-[#647067]">
        {item.count} items ready · 默认 60 分钟
      </div>
    </div>
  );
}

function ScheduleBlock({
  schedule,
  visibleDates,
  onMoveSchedule,
  onResizeSchedule,
  onStartFocus,
  updateDropPreview,
}: {
  schedule: Schedule;
  visibleDates: Date[];
  onMoveSchedule: (schedule: Schedule, slot: DropSlot) => Promise<void>;
  onResizeSchedule: (schedule: Schedule, durationMinutes: number) => Promise<void>;
  onStartFocus: (scheduleId: string) => void;
  updateDropPreview: (slot: DropSlot | null) => void;
}) {
  const blockRef = useRef<HTMLButtonElement | null>(null);
  const position = getSchedulePosition(schedule, visibleDates);
  if (!position) return null;

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.detail > 1) return;
    const element = blockRef.current;
    if (!element) return;

    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let rafId = 0;
    let nextX = 0;
    let nextY = 0;
    element.setPointerCapture(event.pointerId);
    element.style.willChange = "transform";
    element.style.zIndex = "30";
    element.style.pointerEvents = "none";
    element.style.transition = "none";

    const applyTransform = () => {
      rafId = 0;
      element.style.transform = `translate3d(${nextX}px, ${nextY}px, 0px)`;
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      nextX = moveEvent.clientX - startX;
      nextY = moveEvent.clientY - startY;
      moved = moved || Math.abs(nextX) > 3 || Math.abs(nextY) > 3;
      if (!rafId) rafId = requestAnimationFrame(applyTransform);
      updateDropPreview(getCalendarDrop(moveEvent));
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      element.releasePointerCapture(event.pointerId);
      element.style.transform = "translate3d(0, 0, 0)";
      element.style.willChange = "auto";
      element.style.zIndex = "auto";
      element.style.pointerEvents = "auto";
      element.style.transition = "";
      if (rafId) cancelAnimationFrame(rafId);
      updateDropPreview(null);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);

      if (!moved) return;
      const drop = getCalendarDrop(upEvent);
      if (!drop) return;
      await onMoveSchedule(schedule, drop);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  const onResizePointerDown = (event: React.PointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    const startY = event.clientY;
    const originalDuration = Math.max(
      minDurationMinutes,
      (schedule.end_time - schedule.start_time) / 60_000,
    );

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaMinutes = Math.round(
        ((moveEvent.clientY - startY) / hourHeight) * 60 / snapMinutes,
      ) * snapMinutes;
      const nextDuration = Math.max(minDurationMinutes, originalDuration + deltaMinutes);
      const element = blockRef.current;
      if (element) {
        element.style.height = `${(nextDuration / 60) * hourHeight}px`;
      }
    };

    const onPointerUp = async (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      const deltaMinutes = Math.round(
        ((upEvent.clientY - startY) / hourHeight) * 60 / snapMinutes,
      ) * snapMinutes;
      await onResizeSchedule(schedule, originalDuration + deltaMinutes);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
  };

  return (
    <button
      className={`pointer-events-auto absolute transform-gpu cursor-grab touch-none select-none overflow-hidden rounded-md px-2 py-1 text-left text-xs text-white hover:brightness-105 active:cursor-grabbing ${
        schedule.type === "srs_review" ? "bg-[#bc5f4d]" : "bg-[#2f6f73]"
      }`}
      onDoubleClick={() => onStartFocus(schedule.id)}
      onPointerDown={onPointerDown}
      ref={blockRef}
      style={{
        height: Math.max(position.height, 30),
        left: `${position.left}%`,
        top: position.top,
        width: `${position.width}%`,
      }}
      title="拖动改时间，拖底部调整时长，双击进入专注模式"
      type="button"
    >
      <div className="flex min-w-0 items-center gap-1 font-semibold">
        <AlarmClock size={13} />
        <span className="truncate">{schedule.title}</span>
      </div>
      <div className="truncate opacity-85">
        {formatTime(schedule.start_time)} - {formatTime(schedule.end_time)}
      </div>
      <span
        aria-label="调整时长"
        className="absolute bottom-0 left-0 right-0 h-2 cursor-ns-resize bg-white/20"
        onPointerDown={onResizePointerDown}
        role="separator"
      />
    </button>
  );
}

async function persistScheduleTime(
  schedule: Schedule,
  start: Date,
  end: Date,
  saveSchedule: (input: {
    id?: string | null;
    item_id?: string | null;
    title: string;
    start_time: number;
    end_time: number;
    type: ScheduleType;
    status?: ScheduleStatus;
  }) => Promise<Schedule>,
) {
  await saveSchedule({
    id: schedule.id,
    item_id: schedule.item_id,
    title: schedule.title,
    type: schedule.type,
    status: schedule.status,
    start_time: start.getTime(),
    end_time: end.getTime(),
  });
}

function getCalendarDrop(event: PointerEvent): DropSlot | null {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const calendar = target?.closest("[data-calendar-grid]");
  if (!calendar) return null;

  const rect = calendar.getBoundingClientRect();
  const x = event.clientX - rect.left - timeAxisWidth;
  const y = event.clientY - rect.top;
  if (x < 0 || y < 0) return null;

  const dayCount = Number(calendar.getAttribute("data-calendar-days-count") ?? 1);
  const dayWidth = (rect.width - timeAxisWidth) / dayCount;
  const rawMinutes = (y / hourHeight) * 60;
  return {
    dayIndex: Math.max(0, Math.min(dayCount - 1, Math.floor(x / dayWidth))),
    minutes: Math.max(
      0,
      Math.min(23 * 60 + 30, Math.round(rawMinutes / snapMinutes) * snapMinutes),
    ),
  };
}

function getSchedulePosition(schedule: Schedule, visibleDates: Date[]) {
  const start = new Date(schedule.start_time);
  const end = new Date(schedule.end_time);
  const dayIndex = visibleDates.findIndex(
    (date) => startOfDay(date).getTime() === startOfDay(start).getTime(),
  );
  if (dayIndex < 0) return null;

  const minutes = start.getHours() * 60 + start.getMinutes();
  const duration = Math.max(15, (end.getTime() - start.getTime()) / 60_000);
  return {
    height: (duration / 60) * hourHeight,
    left: (dayIndex / visibleDates.length) * 100,
    top: (minutes / 60) * hourHeight,
    width: 100 / visibleDates.length,
  };
}

function getVisibleDates(mode: CalendarMode, today: Date, weekStart: Date) {
  if (mode === "day") {
    return [today];
  }

  if (mode === "workweek") {
    return Array.from({ length: 5 }, (_, index) => addDays(weekStart, index));
  }

  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

function readTaskPoolItems(reviewTitle: string, reviewCount: number): TaskPoolItem[] {
  const defaults: TaskPoolItem[] = [
    {
      id: "fsrs-review",
      title: reviewTitle,
      type: "srs_review",
      count: reviewCount,
      accent: "bg-[#bc5f4d]",
    },
    {
      id: "todo-default",
      title: "未排程 Todo",
      type: "normal",
      count: 3,
      accent: "bg-[#2f6f73]",
    },
  ];

  const stored = window.localStorage.getItem(taskPoolStorageKey);
  if (!stored) return defaults;

  try {
    const parsed = JSON.parse(stored) as TaskPoolItem[];
    return parsed.length > 0
      ? parsed.map((item) =>
          item.id === "fsrs-review"
            ? { ...item, title: reviewTitle, count: reviewCount }
            : item,
        )
      : defaults;
  } catch {
    return defaults;
  }
}

function writeTaskPoolItems(items: TaskPoolItem[]) {
  window.localStorage.setItem(taskPoolStorageKey, JSON.stringify(items));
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

function dateAtMinutes(date: Date, minutes: number) {
  const result = startOfDay(date);
  result.setMinutes(minutes);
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
