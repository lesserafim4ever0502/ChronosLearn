import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
} from "@xyflow/react";
import { BookOpen, CalendarClock, CheckCircle, Loader2, MousePointer2, RefreshCw, Sparkles, X } from "lucide-react";
import { listWhiteboardData } from "../utils/tauriBridge";
import type { Flashcard, WhiteboardData, WhiteboardItem, WhiteboardSchedule } from "../utils/tauriBridge";
import { useChronosStore } from "../store/useChronosStore";
import { CustomNoteNode, CustomScheduleNode } from "./WhiteboardCustomNodes";
import InlineMarkdown from "./InlineMarkdown";

const nodeTypes = {
  noteNode: CustomNoteNode,
  scheduleNode: CustomScheduleNode,
};

type WhiteboardNodeKind = "item" | "outline" | "task" | "schedule";

const nodeKindLabels: Record<WhiteboardNodeKind, string> = {
  item: "笔记",
  outline: "大纲",
  task: "任务",
  schedule: "日程",
};

export default function WhiteboardCanvas() {
  const shouldPersistEdgesRef = useRef(false);
  const selectedNodeIdRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ id: string; x: number; y: number; nodes: Node[] } | null>(null);
  const [rawData, setRawData] = useState<WhiteboardData | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [drilldownItem, setDrilldownItem] = useState<WhiteboardItem | null>(null);
  const [drilldownCards, setDrilldownCards] = useState<Flashcard[]>([]);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [collapsedNodeIds, setCollapsedNodeIds] = useState<Set<string>>(() => new Set());
  const [visibleKinds, setVisibleKinds] = useState<Record<WhiteboardNodeKind, boolean>>({
    item: true,
    outline: true,
    task: true,
    schedule: true,
  });
  const { saveNodePositions, getFlashcardsByItem, saveWhiteboardEdges, setWhiteboardSelection } = useChronosStore();

  const childIdsByNode = useMemo(() => {
    const grouped = new Map<string, Set<string>>();
    edges.forEach((edge) => {
      if (edge.data?.persisted === true) return;
      const children = grouped.get(edge.source) ?? new Set<string>();
      children.add(edge.target);
      grouped.set(edge.source, children);
    });
    return grouped;
  }, [edges]);

  const hiddenByCollapse = useMemo(() => {
    const hidden = new Set<string>();
    collapsedNodeIds.forEach((nodeId) => {
      collectDescendantIds(nodeId, childIdsByNode, hidden);
    });
    return hidden;
  }, [childIdsByNode, collapsedNodeIds]);

  const toggleNodeCollapse = useCallback((nodeId: string) => {
    setCollapsedNodeIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  const nodesWithCollapseState = useMemo<Node[]>(() => (
    nodes.map((node) => {
      const childCount = childIdsByNode.get(node.id)?.size ?? 0;
      return {
        ...node,
        data: {
          ...node.data,
          canCollapse: childCount > 0,
          childCount,
          collapsed: collapsedNodeIds.has(node.id),
          onToggleCollapse: toggleNodeCollapse,
        },
      };
    })
  ), [childIdsByNode, collapsedNodeIds, nodes, toggleNodeCollapse]);

  const visibleNodes = useMemo(() => (
    nodesWithCollapseState.filter((node) => {
      if (hiddenByCollapse.has(node.id)) return false;
      const kind = node.data?.nodeKind as WhiteboardNodeKind | undefined;
      return !kind || visibleKinds[kind] !== false;
    })
  ), [hiddenByCollapse, nodesWithCollapseState, visibleKinds]);

  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);

  const visibleEdges = useMemo(() => (
    edges.filter((edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target))
  ), [edges, visibleNodeIds]);

  useEffect(() => {
    if (selectedNodeId && !visibleNodeIds.has(selectedNodeId)) {
      setSelectedNodeId(null);
      setWhiteboardSelection(null);
    }
  }, [selectedNodeId, setWhiteboardSelection, visibleNodeIds]);

  useEffect(() => {
    selectedNodeIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  const selectedItem = useMemo(() => {
    if (!selectedNodeId?.startsWith("item-") || !rawData) return null;
    const itemId = selectedNodeId.replace("item-", "");
    return rawData.items.find((item) => item.id === itemId) ?? null;
  }, [rawData, selectedNodeId]);

  const selectedSchedules = useMemo(() => {
    if (!selectedItem || !rawData) return [];
    return rawData.schedules.filter((schedule) => schedule.item_id === selectedItem.id);
  }, [rawData, selectedItem]);

  const selectedSchedule = useMemo(() => {
    if (!selectedNodeId?.startsWith("schedule-") || !rawData) return null;
    const scheduleId = selectedNodeId.replace("schedule-", "");
    return rawData.schedules.find((schedule) => schedule.id === scheduleId) ?? null;
  }, [rawData, selectedNodeId]);

  const selectedBindingLabel = useMemo(() => {
    if (!selectedSchedule || !rawData) return null;
    if (selectedSchedule.knowledge_ref_type === "outline" && selectedSchedule.knowledge_ref_id) {
      const outline = rawData.outlines.find((candidate) => candidate.id === selectedSchedule.knowledge_ref_id);
      return outline ? `绑定大纲：H${outline.level} ${outline.title}` : "绑定大纲已失效";
    }
    if (selectedSchedule.knowledge_ref_type === "item" && selectedSchedule.knowledge_ref_id) {
      const item = rawData.items.find((candidate) => candidate.id === selectedSchedule.knowledge_ref_id);
      return item ? `绑定整本笔记：${item.title ?? item.id}` : "绑定笔记已失效";
    }
    if (selectedSchedule.task_id) {
      const task = rawData.tasks.find((candidate) => candidate.id === selectedSchedule.task_id);
      return task ? `绑定任务：${task.title}` : "绑定任务已失效";
    }
    return "未绑定知识或任务";
  }, [rawData, selectedSchedule]);

  const loadWhiteboardData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await listWhiteboardData();
      setRawData(data);
      const { nextNodes, nextEdges } = buildLearningPlanGraph(data);
      setNodes(nextNodes);
      setEdges(nextEdges);
      if (!selectedNodeIdRef.current && nextNodes.length) {
        setSelectedNodeId(nextNodes[0].id);
        setWhiteboardSelection(nextNodes[0].id);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [setEdges, setNodes, setWhiteboardSelection]);

  useEffect(() => {
    void loadWhiteboardData();
  }, [loadWhiteboardData]);

  const handleNodeDragStart = useCallback((_event: MouseEvent, node: Node) => {
    dragStartRef.current = {
      id: node.id,
      x: node.position.x,
      y: node.position.y,
      nodes,
    };
  }, [nodes]);

  const handleNodeDragStop = useCallback((_event: MouseEvent, node: Node) => {
    const dragStart = dragStartRef.current;
    dragStartRef.current = null;
    const descendants = new Set<string>();
    collectDescendantIds(node.id, childIdsByNode, descendants);
    const deltaX = dragStart && dragStart.id === node.id ? node.position.x - dragStart.x : 0;
    const deltaY = dragStart && dragStart.id === node.id ? node.position.y - dragStart.y : 0;
    const baseNodes = dragStart?.nodes ?? nodes;
    const nextNodes = baseNodes.map((candidate) => {
      if (candidate.id === node.id) {
        return { ...candidate, position: node.position };
      }
      if (!descendants.has(candidate.id) || (deltaX === 0 && deltaY === 0)) {
        return candidate;
      }
      return {
        ...candidate,
        position: {
          x: candidate.position.x + deltaX,
          y: candidate.position.y + deltaY,
        },
      };
    });
    setNodes(nextNodes);
    const positions = nextNodes
      .filter((candidate) => candidate.id !== "empty-whiteboard")
      .map((candidate) => ({
        id: candidate.id,
        x: candidate.position.x,
        y: candidate.position.y,
      }));
    void saveNodePositions(positions);
  }, [childIdsByNode, nodes, saveNodePositions, setNodes]);

  const onConnect = useCallback((connection: Connection) => {
    shouldPersistEdgesRef.current = true;
    setEdges((currentEdges) => addEdge({
      ...connection,
      id: `edge-${connection.source}-${connection.target}`,
      data: { persisted: true },
      style: { stroke: "#647067", strokeWidth: 2 },
    } as Edge, currentEdges));
  }, [setEdges]);

  const handleEdgesChange = useCallback((changes: EdgeChange[]) => {
    if (changes.some((change) => change.type !== "select")) {
      shouldPersistEdgesRef.current = true;
    }
    onEdgesChange(changes);
  }, [onEdgesChange]);

  useEffect(() => {
    if (!shouldPersistEdgesRef.current) return;
    shouldPersistEdgesRef.current = false;
    const customEdges = edges
      .filter((edge) => edge.data?.persisted === true)
      .map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
      }));
    void saveWhiteboardEdges(customEdges);
  }, [edges, saveWhiteboardEdges]);

  const openItemCards = useCallback(async (item: WhiteboardItem) => {
    setDrilldownItem(item);
    setIsLoadingCards(true);
    try {
      setDrilldownCards(await getFlashcardsByItem(item.id));
    } finally {
      setIsLoadingCards(false);
    }
  }, [getFlashcardsByItem]);

  const handleNodeClick = useCallback((_event: MouseEvent, node: Node) => {
    setSelectedNodeId(node.id);
    setWhiteboardSelection(node.id);
  }, [setWhiteboardSelection]);

  const handleNodeDoubleClick = useCallback((_event: MouseEvent, node: Node) => {
    if (!rawData || !node.id.startsWith("item-")) return;
    const itemId = node.id.replace("item-", "");
    const item = rawData.items.find((candidate) => candidate.id === itemId);
    if (item) void openItemCards(item);
  }, [openItemCards, rawData]);

  return (
    <div className="whiteboard-workspace relative h-full min-h-0 w-full bg-[#fbfaf7]">
      <div className="whiteboard-flow-shell absolute inset-0">
        <div className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-lg border border-[#d9d2c3] bg-[#fffdf9]/95 px-3 py-2 text-xs font-bold text-[#435047] shadow-sm backdrop-blur">
          <MousePointer2 size={14} className="text-[#2f6f73]" />
          单击查看详情 · 双击展开闪卡
          <button
            className="ml-2 grid size-6 place-items-center rounded border border-[#e5ded1] text-[#2f6f73] hover:bg-[#f3f8f6]"
            onClick={() => void loadWhiteboardData()}
            title="刷新白板"
            type="button"
          >
            <RefreshCw className={isRefreshing ? "animate-spin" : ""} size={13} />
          </button>
        </div>
        <div className="absolute bottom-5 left-4 z-10 rounded-lg border border-[#d9d2c3] bg-[#fffdf9]/95 p-3 text-[11px] font-bold text-[#647067] shadow-sm backdrop-blur">
          <div className="mb-2 text-xs font-black text-[#23352d]">关系图例</div>
          <div className="space-y-1.5">
            <LegendLine color="#8a938c" label="笔记 -> 大纲" />
            <LegendLine color="#bc5f4d" label="大纲/复习 -> 日程" />
            <LegendLine color="#2f6f73" label="任务 -> 日程 / 子任务" />
          </div>
        </div>
        <div className="absolute left-4 top-16 z-10 flex flex-wrap gap-1.5 rounded-lg border border-[#d9d2c3] bg-[#fffdf9]/95 p-2 text-[11px] font-black text-[#647067] shadow-sm backdrop-blur">
          {(Object.keys(nodeKindLabels) as WhiteboardNodeKind[]).map((kind) => (
            <button
              className={`rounded-md border px-2 py-1 transition ${
                visibleKinds[kind]
                  ? "border-[#2f6f73]/30 bg-[#f3f8f6] text-[#2f6f73]"
                  : "border-[#e5ded1] bg-white text-[#8a938c]"
              }`}
              key={kind}
              onClick={() => {
                setVisibleKinds((current) => ({
                  ...current,
                  [kind]: !current[kind],
                }));
              }}
              type="button"
            >
              {nodeKindLabels[kind]}
            </button>
          ))}
        </div>

        <ReactFlow
          edges={visibleEdges}
          fitView
          nodes={visibleNodes}
          nodeTypes={nodeTypes}
          nodesDraggable
          onConnect={onConnect}
          onEdgesChange={handleEdgesChange}
          onNodeClick={handleNodeClick}
          onNodeDoubleClick={handleNodeDoubleClick}
          onNodeDragStart={handleNodeDragStart}
          onNodeDragStop={handleNodeDragStop}
          onNodesChange={onNodesChange}
          onlyRenderVisibleElements
          elevateEdgesOnSelect={false}
          elevateNodesOnSelect={false}
          fitViewOptions={{ duration: 0, padding: 0.16 }}
        >
          <Background color="#d9d2c3" gap={18} />
          <Controls />
        </ReactFlow>
      </div>

      {(selectedItem || selectedSchedule) ? (
        <div className="pointer-events-none absolute right-5 top-5 z-20 w-[340px] max-w-[calc(100%-40px)]">
          <div className="whiteboard-detail-float pointer-events-auto max-h-[calc(100vh-150px)] overflow-y-auto rounded-xl border border-[#d9d2c3] bg-[#fffdf9]/95 p-4 text-[#23352d] shadow-2xl backdrop-blur">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-black">
                <BookOpen size={16} className="text-[#2f6f73]" />
                学习计划详情
              </h2>
              <button
                className="grid size-7 place-items-center rounded-md text-[#8a938c] hover:bg-[#f8f5ee] hover:text-[#435047]"
                onClick={() => {
                  setSelectedNodeId(null);
                  setWhiteboardSelection(null);
                }}
                type="button"
              >
                <X size={15} />
              </button>
            </div>
            {selectedItem ? (
              <div className="space-y-4">
                <section className="rounded-lg border border-[#e5ded1] bg-white p-3">
              <p className="text-xs font-black text-[#8a938c]">笔记源</p>
              <h3 className="mt-1 line-clamp-2 text-base font-black">{selectedItem.title ?? selectedItem.id}</h3>
              <p className="mt-2 text-sm font-semibold leading-relaxed text-[#647067]">
                <InlineMarkdown text={selectedItem.preview_text} />
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold">
                <span className="rounded bg-[#f8f5ee] px-2 py-1.5">卡片 {selectedItem.card_count ?? 0}</span>
                <span className="rounded bg-[#f8f5ee] px-2 py-1.5">待复习 {selectedItem.due_count ?? 0}</span>
              </div>
              <button
                className="mt-3 h-9 w-full rounded-md bg-[#23352d] text-xs font-black text-white hover:bg-[#1a2922]"
                onClick={() => void openItemCards(selectedItem)}
                type="button"
              >
                查看闪卡明细
              </button>
                </section>

                <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-black text-[#647067]">
                <CalendarClock size={14} />
                关联日程
              </h3>
              {selectedSchedules.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#cfc7b6] bg-[#fbfaf7] p-3 text-xs font-semibold text-[#8a938c]">
                  还没有排入日历。可从时间块页左侧知识库拖入日程，白板会自动生成连接。
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedSchedules.map((schedule) => (
                    <ScheduleSummary key={schedule.id} schedule={schedule} />
                  ))}
                </div>
              )}
                </section>
              </div>
            ) : selectedSchedule ? (
              <section className="rounded-lg border border-[#e5ded1] bg-white p-3">
            <p className="text-xs font-black text-[#8a938c]">时间块</p>
            <h3 className="mt-1 text-base font-black">{selectedSchedule.title}</h3>
            <p className="mt-2 text-xs font-semibold text-[#647067]">{formatScheduleTime(selectedSchedule)}</p>
            <p className="mt-2 text-xs font-semibold text-[#647067]">
              {selectedBindingLabel ?? "未绑定知识或任务"}
            </p>
              </section>
            ) : null}
          </div>
        </div>
      ) : null}

      {drilldownItem ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#101410]/55 px-4 backdrop-blur-sm">
          <div className="relative flex max-h-[80vh] w-full max-w-3xl flex-col rounded-xl border border-[#d9d2c3] bg-white p-5 text-[#23352d] shadow-2xl">
            <button
              className="absolute right-4 top-4 text-[#8a938c] hover:text-[#435047]"
              onClick={() => {
                setDrilldownItem(null);
                setDrilldownCards([]);
              }}
              type="button"
            >
              <X size={18} />
            </button>
            <h3 className="mb-4 flex shrink-0 items-center gap-2 border-b border-[#eee8dc] pb-2 text-base font-black">
              <Sparkles size={16} className="text-[#2f6f73]" />
              {drilldownItem.title ?? drilldownItem.id}
            </h3>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {isLoadingCards ? (
                <div className="grid place-items-center py-10 text-[#8a938c]">
                  <Loader2 className="animate-spin text-[#2f6f73]" size={24} />
                </div>
              ) : drilldownCards.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#cfc7b6] bg-[#fbfaf7] p-5 text-center text-sm font-semibold text-[#8a938c]">
                  该笔记下暂无闪卡
                </div>
              ) : (
                drilldownCards.map((card, index) => (
                  <div className="whiteboard-drilldown-card rounded-lg border border-[#e5ded1] bg-[#fcfbf9] p-3" key={card.id}>
                    <div className="mb-2 flex items-center justify-between text-[10px] font-black text-[#8a938c]">
                      <span>闪卡 #{index + 1}</span>
                      <span>{card.reps} 次复习</span>
                    </div>
                    <div className="grid gap-2 text-xs md:grid-cols-2">
                      <p className="rounded bg-white p-2 font-bold leading-relaxed">{card.front}</p>
                      <p className="rounded bg-[#fffaf5] p-2 font-semibold leading-relaxed text-[#5a483e]">{card.back}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function buildLearningPlanGraph(data: WhiteboardData) {
  const nextNodes: Node[] = [];
  const nextEdges: Edge[] = [];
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
            label: "暂无学习计划。请先同步 notebook，或从知识库拖入日历。",
            cardCount: 0,
            dueCount: 0,
          },
        },
      ],
      nextEdges,
    };
  }

  data.items.forEach((item, index) => {
    const isScheduled = data.schedules.some((schedule) =>
      schedule.item_id === item.id || (schedule.knowledge_ref_type === "item" && schedule.knowledge_ref_id === item.id),
    );
    nextNodes.push({
      id: `item-${item.id}`,
      type: "noteNode",
      position: {
        x: item.x ?? 80,
        y: item.y ?? index * 155 + (isScheduled ? 40 : 280),
      },
      data: {
        label: item.title ?? item.id,
        subtitle: isScheduled ? "已排入学习计划" : "未安排",
        nodeKind: "item",
        cardCount: item.card_count ?? 0,
        dueCount: item.due_count ?? 0,
        hasManualPosition: item.x !== undefined && item.y !== undefined,
      },
    });
  });

  data.outlines
    .filter((outline) => outline.level <= 2)
    .forEach((outline, index) => {
      nextNodes.push({
        id: `outline-${outline.id}`,
        type: "noteNode",
        position: {
          x: outline.x ?? 280,
          y: outline.y ?? index * 125 + 120,
        },
        data: {
          label: outline.title,
          subtitle: `H${outline.level} 大纲`,
          nodeKind: "outline",
          cardCount: outline.card_count ?? 0,
          dueCount: outline.due_count ?? 0,
          hasManualPosition: outline.x !== undefined && outline.y !== undefined,
        },
      });
      nextEdges.push({
        id: `system-item-${outline.item_id}-outline-${outline.id}`,
        source: `item-${outline.item_id}`,
        target: `outline-${outline.id}`,
        data: { persisted: false },
        style: { stroke: "#8a938c", strokeWidth: 1.5, opacity: 0.48 },
      });
    });

  data.tasks.forEach((task, index) => {
    nextNodes.push({
      id: `task-${task.id}`,
      type: "scheduleNode",
      position: {
        x: task.parent_id ? 1010 : 780,
        y: index * 120 + 80,
      },
      data: {
        label: task.title,
        subtitle: `任务进度 ${task.progress}%`,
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
        style: { stroke: "#2f6f73", strokeWidth: 1.5, opacity: 0.56 },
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
        x: schedule.x ?? (linkedItem || linkedOutline ? 520 : linkedTask ? 1040 : 720),
        y: schedule.y ?? index * 145 + 60,
      },
      data: {
        label: schedule.title,
        nodeKind: "schedule",
        scheduleType: schedule.type,
        subtitle: formatScheduleTime(schedule),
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
        style: { stroke: schedule.type === "srs_review" ? "#bc5f4d" : "#2f6f73", strokeWidth: 2, opacity: 0.72 },
      });
    }
    if (linkedOutline && schedule.knowledge_ref_id) {
      nextEdges.push({
        id: `system-outline-${schedule.knowledge_ref_id}-schedule-${schedule.id}`,
        source: `outline-${schedule.knowledge_ref_id}`,
        target: `schedule-${schedule.id}`,
        data: { persisted: false },
        style: { stroke: "#bc5f4d", strokeWidth: 2, opacity: 0.72 },
      });
    }
    if (linkedTask && schedule.task_id) {
      nextEdges.push({
        id: `system-task-${schedule.task_id}-schedule-${schedule.id}`,
        source: `task-${schedule.task_id}`,
        target: `schedule-${schedule.id}`,
        data: { persisted: false },
        style: { stroke: "#2f6f73", strokeWidth: 2, opacity: 0.72 },
      });
    }
  });

  data.edges.forEach((edge) => {
    nextEdges.push({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      data: { persisted: true },
      style: { stroke: "#647067", strokeWidth: 2 },
    });
  });

  return { nextNodes, nextEdges };
}

function ScheduleSummary({ schedule }: { schedule: WhiteboardSchedule }) {
  return (
    <div className="rounded-lg border border-[#e5ded1] bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="line-clamp-2 text-xs font-black">{schedule.title}</p>
        {schedule.status === "completed" ? (
          <CheckCircle size={14} className="shrink-0 text-[#137333]" />
        ) : null}
      </div>
      <p className="mt-2 text-[11px] font-semibold text-[#647067]">{formatScheduleTime(schedule)}</p>
    </div>
  );
}

function LegendLine({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="h-0.5 w-8 rounded-full" style={{ backgroundColor: color }} />
      <span>{label}</span>
    </div>
  );
}

function collectDescendantIds(
  nodeId: string,
  childIdsByNode: Map<string, Set<string>>,
  output: Set<string>,
) {
  const children = childIdsByNode.get(nodeId);
  if (!children) return;
  children.forEach((childId) => {
    if (output.has(childId)) return;
    output.add(childId);
    collectDescendantIds(childId, childIdsByNode, output);
  });
}

function formatScheduleTime(schedule: WhiteboardSchedule) {
  if (!schedule.start_time || !schedule.end_time) return "未安排时间";
  const start = new Date(schedule.start_time);
  const end = new Date(schedule.end_time);
  return `${start.getMonth() + 1}/${start.getDate()} ${pad(start.getHours())}:${pad(start.getMinutes())}-${pad(end.getHours())}:${pad(end.getMinutes())}`;
}

function pad(value: number) {
  return value.toString().padStart(2, "0");
}
