import type { Edge, Node } from "@xyflow/react";
import { translate } from "../i18n";
import type { NotebookOutlineNode, WhiteboardData, WhiteboardSchedule } from "./tauriBridge";

export function buildLearningPlanGraph(
  data: WhiteboardData,
  t: (key: string, params?: Record<string, string | number>) => string,
) {
  const nextNodes: Node[] = [];
  const nextEdges: any[] = [];
  const itemIds = new Set(data.items.map((item) => item.id));
  const outlineIds = new Set(data.outlines.map((outline) => outline.id));
  const taskIds = new Set(data.tasks.map((task) => task.id));

  if (data.items.length === 0 && data.schedules.length === 0 && data.tasks.length === 0) {
    return {
      nextNodes: [
        {
          id: "empty-whiteboard",
          type: "noteNode",
          position: { x: 120, y: 120 },
          data: {
            label: t("whiteboard.empty"),
            cardCount: 0,
            dueCount: 0,
          },
        },
      ],
      nextEdges,
    };
  }

  const outlinesByItem = new Map<string, NotebookOutlineNode[]>();
  data.outlines
    .filter((outline) => outline.level <= 2)
    .forEach((outline) => {
      const list = outlinesByItem.get(outline.item_id) ?? [];
      list.push(outline);
      outlinesByItem.set(outline.item_id, list);
    });

  outlinesByItem.forEach((list) => {
    list.sort((a, b) => a.sort_order - b.sort_order);
  });

  let currentY = 120;

  data.items.forEach((item) => {
    const itemOutlines = outlinesByItem.get(item.id) ?? [];
    const itemX = item.x ?? 80;
    const itemY = item.y ?? currentY;
    const isScheduled = data.schedules.some((schedule) =>
      schedule.item_id === item.id ||
      (schedule.knowledge_ref_type === "item" && schedule.knowledge_ref_id === item.id),
    );

    nextNodes.push({
      id: `item-${item.id}`,
      type: "noteNode",
      position: { x: itemX, y: itemY },
      data: {
        label: item.title ?? item.id,
        subtitle: isScheduled ? t("whiteboard.scheduled") : t("whiteboard.unscheduled"),
        nodeKind: "item",
        cardCount: item.card_count ?? 0,
        dueCount: item.due_count ?? 0,
        hasManualPosition: item.x !== undefined && item.y !== undefined,
      },
    });

    const useAutolayoutForOutlines = shouldAutolayoutOutlines(itemOutlines);
    itemOutlines.forEach((outline, outlineIndex) => {
      const outlineX = useAutolayoutForOutlines || outline.x === null || outline.x === undefined
        ? itemX + 320
        : outline.x;
      const outlineY = useAutolayoutForOutlines || outline.y === null || outline.y === undefined
        ? itemY + outlineIndex * 260
        : outline.y;

      nextNodes.push({
        id: `outline-${outline.id}`,
        type: "noteNode",
        position: { x: outlineX, y: outlineY },
        data: {
          label: outline.title,
          subtitle: t("whiteboard.outlineSubtitle", { level: outline.level }),
          nodeKind: "outline",
          cardCount: outline.card_count ?? 0,
          dueCount: outline.due_count ?? 0,
          hasManualPosition: !useAutolayoutForOutlines && outline.x !== undefined && outline.y !== undefined,
        },
      });

      nextEdges.push({
        id: `system-item-${outline.item_id}-outline-${outline.id}`,
        source: `item-${outline.item_id}`,
        target: `outline-${outline.id}`,
        data: { persisted: false },
        type: "smoothstep",
        pathOptions: { borderRadius: 12 },
        style: { stroke: "#8a938c", strokeWidth: 1.5, opacity: 0.48 },
      });
    });

    currentY = itemY + Math.max(1, itemOutlines.length) * 260 + 80;
  });

  data.tasks.forEach((task, index) => {
    nextNodes.push({
      id: `task-${task.id}`,
      type: "scheduleNode",
      position: {
        x: task.parent_id ? 1280 : 980,
        y: index * 200 + 80,
      },
      data: {
        label: task.title,
        subtitle: t("whiteboard.taskProgress", { progress: task.progress }),
        nodeKind: "task",
        progress: task.progress,
        completedSubtasks: task.completed_subtasks,
        totalSubtasks: task.total_subtasks,
        status: task.status,
        hasManualPosition: false,
      },
    });

    if (task.parent_id && taskIds.has(task.parent_id)) {
      nextEdges.push({
        id: `system-task-${task.parent_id}-${task.id}`,
        source: `task-${task.parent_id}`,
        target: `task-${task.id}`,
        data: { persisted: false },
        type: "smoothstep",
        pathOptions: { borderRadius: 12 },
        animated: task.status !== "completed",
        style: { stroke: "var(--chronos-accent)", strokeWidth: 1.5, opacity: 0.56 },
      });
    }
  });

  data.schedules.forEach((schedule, index) => {
    const linkedItem = schedule.item_id && itemIds.has(schedule.item_id);
    const linkedOutline = schedule.knowledge_ref_type === "outline" && schedule.knowledge_ref_id && outlineIds.has(schedule.knowledge_ref_id);
    const linkedTask = schedule.task_id && taskIds.has(schedule.task_id);

    nextNodes.push({
      id: `schedule-${schedule.id}`,
      type: "scheduleNode",
      position: {
        x: schedule.x ?? (linkedItem || linkedOutline ? 680 : linkedTask ? 1280 : 980),
        y: schedule.y ?? index * 200 + 60,
      },
      data: {
        label: schedule.title,
        nodeKind: "schedule",
        scheduleType: schedule.type,
        subtitle: formatScheduleTime(schedule, t),
        status: schedule.status,
        hasManualPosition: schedule.x !== undefined && schedule.y !== undefined,
      },
    });

    if (linkedItem && schedule.item_id) {
      nextEdges.push({
        id: `system-item-${schedule.item_id}-schedule-${schedule.id}`,
        source: `item-${schedule.item_id}`,
        target: `schedule-${schedule.id}`,
        data: { persisted: false },
        type: "smoothstep",
        pathOptions: { borderRadius: 12 },
        animated: schedule.status !== "completed",
        style: { stroke: schedule.type === "srs_review" ? "var(--chronos-warn)" : "var(--chronos-accent)", strokeWidth: 2, opacity: 0.72 },
      });
    }

    if (linkedOutline && schedule.knowledge_ref_id) {
      nextEdges.push({
        id: `system-outline-${schedule.knowledge_ref_id}-schedule-${schedule.id}`,
        source: `outline-${schedule.knowledge_ref_id}`,
        target: `schedule-${schedule.id}`,
        data: { persisted: false },
        type: "smoothstep",
        pathOptions: { borderRadius: 12 },
        animated: schedule.status !== "completed",
        style: { stroke: "var(--chronos-warn)", strokeWidth: 2, opacity: 0.72 },
      });
    }

    if (linkedTask && schedule.task_id) {
      nextEdges.push({
        id: `system-task-${schedule.task_id}-schedule-${schedule.id}`,
        source: `task-${schedule.task_id}`,
        target: `schedule-${schedule.id}`,
        data: { persisted: false },
        type: "smoothstep",
        pathOptions: { borderRadius: 12 },
        animated: schedule.status !== "completed",
        style: { stroke: "var(--chronos-accent)", strokeWidth: 2, opacity: 0.72 },
      });
    }
  });

  data.edges.forEach((edge) => {
    nextEdges.push({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      data: { persisted: true },
      type: "smoothstep",
      pathOptions: { borderRadius: 12 },
      style: { stroke: "var(--chronos-muted)", strokeWidth: 2 },
    });
  });

  return { nextNodes, nextEdges: nextEdges as Edge[] };
}

export function formatScheduleTime(
  schedule: WhiteboardSchedule,
  t?: (key: string, params?: Record<string, string | number>) => string,
) {
  if (!schedule.start_time || !schedule.end_time) {
    return t ? t("whiteboard.unscheduledTime") : translate("zh-CN", "whiteboard.unscheduledTime");
  }
  const start = new Date(schedule.start_time);
  const end = new Date(schedule.end_time);
  return `${start.getMonth() + 1}/${start.getDate()} ${pad(start.getHours())}:${pad(start.getMinutes())}-${pad(end.getHours())}:${pad(end.getMinutes())}`;
}

function shouldAutolayoutOutlines(outlines: NotebookOutlineNode[]) {
  let previousY = -99999;
  for (const outline of outlines) {
    if (outline.y === null || outline.y === undefined) return true;
    if (outline.y - previousY < 240) return true;
    previousY = outline.y;
  }
  return false;
}

function pad(value: number) {
  return value.toString().padStart(2, "0");
}
