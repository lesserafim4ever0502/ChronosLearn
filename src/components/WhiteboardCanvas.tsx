import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  SelectionMode,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
} from "@xyflow/react";
import { BookOpen, CalendarClock, CheckCircle, Loader2, MousePointer2, RefreshCw, Sparkles, X, Hand, BoxSelect } from "lucide-react";
import { listWhiteboardData } from "../utils/tauriBridge";
import type { Flashcard, WhiteboardData, WhiteboardItem, WhiteboardSchedule } from "../utils/tauriBridge";
import { useChronosStore } from "../store/useChronosStore";
import { CustomNoteNode, CustomScheduleNode } from "./WhiteboardCustomNodes";
import InlineMarkdown from "./InlineMarkdown";
import { translate } from "../i18n";
import { useSettingsStore } from "../store/useSettingsStore";
import { buildLearningPlanGraph, formatScheduleTime } from "../utils/whiteboardGraph";

const nodeTypes = {
  noteNode: CustomNoteNode,
  scheduleNode: CustomScheduleNode,
};

type WhiteboardNodeKind = "item" | "outline" | "task" | "schedule";

const nodeKindLabelKeys: Record<WhiteboardNodeKind, string> = {
  item: "whiteboard.kind.item",
  outline: "whiteboard.kind.outline",
  task: "whiteboard.kind.task",
  schedule: "whiteboard.kind.schedule",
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
  const saveNodePositions = useChronosStore((state) => state.saveNodePositions);
  const getFlashcardsByItem = useChronosStore((state) => state.getFlashcardsByItem);
  const saveWhiteboardEdges = useChronosStore((state) => state.saveWhiteboardEdges);
  const setWhiteboardSelection = useChronosStore((state) => state.setWhiteboardSelection);
  const setSelectedReviewItemId = useChronosStore((state) => state.setSelectedReviewItemId);
  const setSelectedReviewOutlineId = useChronosStore((state) => state.setSelectedReviewOutlineId);
  const language = useSettingsStore((state) => state.language);
  const setCurrentViewMode = useSettingsStore((state) => state.setCurrentViewMode);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const t = useCallback((key: string, params?: Record<string, string | number>) => translate(language, key, params), [language]);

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
      return outline ? t("whiteboard.boundOutline", { level: outline.level, title: outline.title }) : t("whiteboard.boundOutlineMissing");
    }
    if (selectedSchedule.knowledge_ref_type === "item" && selectedSchedule.knowledge_ref_id) {
      const item = rawData.items.find((candidate) => candidate.id === selectedSchedule.knowledge_ref_id);
      return item ? t("whiteboard.boundItem", { title: item.title ?? item.id }) : t("whiteboard.boundItemMissing");
    }
    if (selectedSchedule.task_id) {
      const task = rawData.tasks.find((candidate) => candidate.id === selectedSchedule.task_id);
      return task ? t("whiteboard.boundTask", { title: task.title }) : t("whiteboard.boundTaskMissing");
    }
    return t("whiteboard.unbound");
  }, [rawData, selectedSchedule, t]);

  const loadWhiteboardData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await listWhiteboardData();
      setRawData(data);
      const { nextNodes, nextEdges } = buildLearningPlanGraph(data, t);
      setNodes(nextNodes);
      setEdges(nextEdges);
      if (!selectedNodeIdRef.current && nextNodes.length) {
        setSelectedNodeId(nextNodes[0].id);
        setWhiteboardSelection(nextNodes[0].id);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [setEdges, setNodes, setWhiteboardSelection, t]);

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
    const deltaX = dragStart && dragStart.id === node.id ? node.position.x - dragStart.x : 0;
    const deltaY = dragStart && dragStart.id === node.id ? node.position.y - dragStart.y : 0;
    if (deltaX === 0 && deltaY === 0) return;

    const baseNodes = dragStart?.nodes ?? nodes;
    
    // Check if the dragged node is part of the current selection
    const isNodeSelected = baseNodes.find((n) => n.id === node.id)?.selected;
    const draggedNodes = new Set<string>();
    
    if (isNodeSelected) {
      // Move all selected nodes and their descendants together
      baseNodes.forEach((n) => {
        if (n.selected) {
          draggedNodes.add(n.id);
          collectDescendantIds(n.id, childIdsByNode, draggedNodes);
        }
      });
    } else {
      // Move only the dragged node and its descendants
      draggedNodes.add(node.id);
      collectDescendantIds(node.id, childIdsByNode, draggedNodes);
    }

    const nextNodes = baseNodes.map((candidate) => {
      if (!draggedNodes.has(candidate.id)) {
        return candidate;
      }
      if (candidate.id === node.id) {
        return { ...candidate, position: node.position };
      }
      const initialNode = baseNodes.find((n) => n.id === candidate.id);
      if (!initialNode) return candidate;
      return {
        ...candidate,
        position: {
          x: initialNode.position.x + deltaX,
          y: initialNode.position.y + deltaY,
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
      type: "smoothstep",
      pathOptions: { borderRadius: 12 },
      style: { stroke: "var(--chronos-muted)", strokeWidth: 2 },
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
    if (!rawData) return;
    if (node.id.startsWith("item-")) {
      const itemId = node.id.replace("item-", "");
      const item = rawData.items.find((candidate) => candidate.id === itemId);
      if (item) void openItemCards(item);
    } else if (node.id.startsWith("outline-")) {
      const outlineId = node.id.replace("outline-", "");
      const outline = rawData.outlines.find((candidate) => candidate.id === outlineId);
      if (outline) {
        setSelectedReviewItemId(outline.item_id);
        setSelectedReviewOutlineId(outline.id);
        setCurrentViewMode("review");
      }
    }
  }, [openItemCards, rawData, setSelectedReviewItemId, setSelectedReviewOutlineId, setCurrentViewMode]);

  return (
    <div className="whiteboard-workspace relative h-full min-h-0 w-full bg-[#fbfaf7]">
      <div className="whiteboard-flow-shell absolute inset-0">
        <div className="absolute left-4 top-4 z-10 flex items-center gap-3 rounded-lg border border-[#d9d2c3] bg-[#fffdf9]/95 px-3 py-2 text-xs font-bold text-[#435047] shadow-sm backdrop-blur">
          <div className="flex items-center gap-1.5 border-r border-[#d9d2c3] pr-2.5">
            <MousePointer2 size={14} className="text-[#2f6f73]" />
            <span>{t("whiteboard.hint")}</span>
          </div>
          
          {/* Mode Switcher */}
          <div className="flex items-center gap-0.5 rounded-md border border-[#d9d2c3] bg-white p-0.5 shadow-sm">
            <button
              className={`p-1 rounded transition-colors ${!isSelectionMode ? "bg-[#f3f8f6] text-[#2f6f73]" : "text-[#8a938c] hover:bg-[#f8f5ee]"}`}
              onClick={() => setIsSelectionMode(false)}
              title={t("whiteboard.panMode")}
              type="button"
            >
              <Hand size={13} />
            </button>
            <button
              className={`p-1 rounded transition-colors ${isSelectionMode ? "bg-[#f3f8f6] text-[#2f6f73]" : "text-[#8a938c] hover:bg-[#f8f5ee]"}`}
              onClick={() => setIsSelectionMode(true)}
              title={t("whiteboard.selectMode")}
              type="button"
            >
              <BoxSelect size={13} />
            </button>
          </div>

          <button
            className="grid size-6 place-items-center rounded border border-[#e5ded1] text-[#2f6f73] hover:bg-[#f3f8f6]"
            onClick={() => void loadWhiteboardData()}
            title={t("whiteboard.refresh")}
            type="button"
          >
            <RefreshCw className={isRefreshing ? "animate-spin" : ""} size={13} />
          </button>
        </div>
        <div className="absolute bottom-5 left-4 z-10 rounded-lg border border-[#d9d2c3] bg-[#fffdf9]/95 p-3 text-[11px] font-bold text-[#647067] shadow-sm backdrop-blur">
          <div className="mb-2 text-xs font-black text-[#23352d]">{t("whiteboard.legend")}</div>
          <div className="space-y-1.5">
            <LegendLine color="#8a938c" label={t("whiteboard.legend.noteOutline")} />
            <LegendLine color="#bc5f4d" label={t("whiteboard.legend.reviewSchedule")} />
            <LegendLine color="#2f6f73" label={t("whiteboard.legend.taskSchedule")} />
          </div>
        </div>
        <div className="absolute left-4 top-16 z-10 flex flex-wrap gap-1.5 rounded-lg border border-[#d9d2c3] bg-[#fffdf9]/95 p-2 text-[11px] font-black text-[#647067] shadow-sm backdrop-blur">
          {(Object.keys(nodeKindLabelKeys) as WhiteboardNodeKind[]).map((kind) => (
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
              {t(nodeKindLabelKeys[kind])}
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
          minZoom={0.05}
          maxZoom={8}
          panOnDrag={isSelectionMode ? [1, 2] : true}
          selectionOnDrag={isSelectionMode}
          selectionMode={SelectionMode.Partial}
        >
          <Background color="var(--chronos-border)" gap={18} />
          <Controls position="bottom-right" />
        </ReactFlow>
      </div>

      {(selectedItem || selectedSchedule) ? (
        <div className="pointer-events-none absolute right-5 top-5 z-20 w-[340px] max-w-[calc(100%-40px)]">
          <div className="whiteboard-detail-float pointer-events-auto max-h-[calc(100vh-150px)] overflow-y-auto rounded-xl border border-[#d9d2c3] bg-[#fffdf9]/95 p-4 text-[#23352d] shadow-2xl backdrop-blur">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-black">
                <BookOpen size={16} className="text-[#2f6f73]" />
                {t("whiteboard.detail")}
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
              <p className="text-xs font-black text-[#8a938c]">{t("whiteboard.noteSource")}</p>
              <h3 className="mt-1 line-clamp-2 text-base font-black">{selectedItem.title ?? selectedItem.id}</h3>
              <p className="mt-2 text-sm font-semibold leading-relaxed text-[#647067]">
                <InlineMarkdown text={selectedItem.preview_text} />
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold">
                <span className="rounded bg-[#f8f5ee] px-2 py-1.5">{t("common.cards", { count: selectedItem.card_count ?? 0 })}</span>
                <span className="rounded bg-[#f8f5ee] px-2 py-1.5">{t("common.due", { count: selectedItem.due_count ?? 0 })}</span>
              </div>
              <button
                className="mt-3 h-9 w-full rounded-md bg-[#23352d] text-xs font-black text-white hover:bg-[#1a2922]"
                onClick={() => void openItemCards(selectedItem)}
                type="button"
              >
                {t("whiteboard.viewCards")}
              </button>
                </section>

                <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-black text-[#647067]">
                <CalendarClock size={14} />
                {t("whiteboard.relatedSchedules")}
              </h3>
              {selectedSchedules.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#cfc7b6] bg-[#fbfaf7] p-3 text-xs font-semibold text-[#8a938c]">
                  {t("whiteboard.noSchedules")}
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedSchedules.map((schedule) => (
                    <ScheduleSummary key={schedule.id} schedule={schedule} t={t} />
                  ))}
                </div>
              )}
                </section>
              </div>
            ) : selectedSchedule ? (
              <section className="rounded-lg border border-[#e5ded1] bg-white p-3">
            <p className="text-xs font-black text-[#8a938c]">{t("whiteboard.timeBlock")}</p>
            <h3 className="mt-1 text-base font-black">{selectedSchedule.title}</h3>
            <p className="mt-2 text-xs font-semibold text-[#647067]">{formatScheduleTime(selectedSchedule, t)}</p>
            <p className="mt-2 text-xs font-semibold text-[#647067]">
              {selectedBindingLabel ?? t("whiteboard.unbound")}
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
                  {t("whiteboard.noCards")}
                </div>
              ) : (
                drilldownCards.map((card, index) => (
                  <div className="whiteboard-drilldown-card rounded-lg border border-[#e5ded1] bg-[#fcfbf9] p-3" key={card.id}>
                    <div className="mb-2 flex items-center justify-between text-[10px] font-black text-[#8a938c]">
                      <span>{t("whiteboard.flashcardIndex", { index: index + 1 })}</span>
                      <span>{t("whiteboard.reviewReps", { count: card.reps })}</span>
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

function ScheduleSummary({ schedule, t }: { schedule: WhiteboardSchedule; t: (key: string, params?: Record<string, string | number>) => string }) {
  return (
    <div className="rounded-lg border border-[#e5ded1] bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="line-clamp-2 text-xs font-black">{schedule.title}</p>
        {schedule.status === "completed" ? (
          <CheckCircle size={14} className="shrink-0 text-[#137333]" />
        ) : null}
      </div>
      <p className="mt-2 text-[11px] font-semibold text-[#647067]">{formatScheduleTime(schedule, t)}</p>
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
