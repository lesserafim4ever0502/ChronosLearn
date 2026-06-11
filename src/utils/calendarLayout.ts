import type { Schedule } from "./tauriBridge";

export interface SchedulePosition {
  height: number;
  left: number;
  top: number;
  width: number;
}

export function computeSchedulePositions(
  schedules: Schedule[],
  visibleDates: Date[],
  hourHeight: number,
): Record<string, SchedulePosition> {
  const positions: Record<string, SchedulePosition> = {};
  if (visibleDates.length === 0) return positions;

  const schedulesByDay = groupSchedulesByVisibleDay(schedules, visibleDates);

  visibleDates.forEach((_, dayIndex) => {
    const daySchedules = schedulesByDay.get(dayIndex) ?? [];
    if (daySchedules.length === 0) return;

    const sortedSchedules = [...daySchedules].sort((a, b) => {
      if (a.start_time !== b.start_time) {
        return a.start_time - b.start_time;
      }
      return b.end_time - a.end_time;
    });

    const overlapGroups = findOverlapGroups(sortedSchedules);
    overlapGroups.forEach((group) => {
      const columns = assignOverlapColumns(sortedSchedules, group);
      const totalCols = columns.length;

      group.forEach((scheduleIndex) => {
        const schedule = sortedSchedules[scheduleIndex];
        const colIndex = columns.findIndex((column) => column.includes(scheduleIndex));
        const start = new Date(schedule.start_time);
        const end = new Date(schedule.end_time);
        const minutes = start.getHours() * 60 + start.getMinutes();
        const duration = Math.max(15, (end.getTime() - start.getTime()) / 60_000);
        const singleDayWidthPct = 100 / visibleDates.length;
        const colWidthPct = singleDayWidthPct / totalCols;

        positions[schedule.id] = {
          height: (duration / 60) * hourHeight,
          left: (dayIndex / visibleDates.length * 100) + colIndex * colWidthPct,
          top: (minutes / 60) * hourHeight,
          width: colWidthPct,
        };
      });
    });
  });

  return positions;
}

function groupSchedulesByVisibleDay(schedules: Schedule[], visibleDates: Date[]) {
  const groups = new Map<number, Schedule[]>();
  const dayRanges = visibleDates.map((date) => {
    const start = startOfDay(date).getTime();
    return {
      start,
      end: start + 24 * 60 * 60 * 1000,
    };
  });

  schedules.forEach((schedule) => {
    const dayIndex = dayRanges.findIndex(
      (range) => schedule.start_time >= range.start && schedule.start_time < range.end,
    );
    if (dayIndex === -1) return;
    const daySchedules = groups.get(dayIndex) ?? [];
    daySchedules.push(schedule);
    groups.set(dayIndex, daySchedules);
  });

  return groups;
}

function findOverlapGroups(schedules: Schedule[]) {
  const adjacent: number[][] = Array.from({ length: schedules.length }, () => []);

  for (let i = 0; i < schedules.length; i += 1) {
    for (let j = i + 1; j < schedules.length; j += 1) {
      if (schedulesOverlap(schedules[i], schedules[j])) {
        adjacent[i].push(j);
        adjacent[j].push(i);
      }
    }
  }

  const visited = new Set<number>();
  const groups: number[][] = [];

  for (let i = 0; i < schedules.length; i += 1) {
    if (visited.has(i)) continue;
    const group: number[] = [];
    const queue = [i];
    visited.add(i);

    while (queue.length > 0) {
      const current = queue.shift()!;
      group.push(current);
      adjacent[current].forEach((neighbor) => {
        if (visited.has(neighbor)) return;
        visited.add(neighbor);
        queue.push(neighbor);
      });
    }

    group.sort((a, b) => schedules[a].start_time - schedules[b].start_time);
    groups.push(group);
  }

  return groups;
}

function assignOverlapColumns(schedules: Schedule[], group: number[]) {
  const columns: number[][] = [];

  group.forEach((scheduleIndex) => {
    let assignedColumn = -1;
    for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
      const hasConflict = columns[columnIndex].some((placedIndex) =>
        schedulesOverlap(schedules[scheduleIndex], schedules[placedIndex]),
      );
      if (!hasConflict) {
        assignedColumn = columnIndex;
        break;
      }
    }

    if (assignedColumn === -1) {
      columns.push([scheduleIndex]);
    } else {
      columns[assignedColumn].push(scheduleIndex);
    }
  });

  return columns;
}

function schedulesOverlap(first: Schedule, second: Schedule) {
  return first.start_time < second.end_time && second.start_time < first.end_time;
}

function startOfDay(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}
