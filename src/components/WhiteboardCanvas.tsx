import { useEffect, useRef, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from "@xyflow/react";

const initialNodes: Node[] = [
  {
    id: "capture",
    position: { x: 0, y: 0 },
    data: { label: "Drag2Note Capture" },
  },
  {
    id: "schedule",
    position: { x: 260, y: 40 },
    data: { label: "ChronosLearn Schedule" },
  },
  {
    id: "review",
    position: { x: 520, y: -20 },
    data: { label: "FSRS Active Recall" },
  },
  {
    id: "search",
    position: { x: 520, y: 180 },
    data: { label: "Odin Search" },
  },
];

const initialEdges: Edge[] = [
  { id: "capture-schedule", source: "capture", target: "schedule" },
  { id: "schedule-review", source: "schedule", target: "review" },
  { id: "schedule-search", source: "schedule", target: "search" },
];

export default function WhiteboardCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodeRefs = useRef<Map<string, Node>>(new Map());
  const [isCanvasModeSuggested, setIsCanvasModeSuggested] = useState(false);
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    nodes.forEach((node) => nodeRefs.current.set(node.id, node));
    setIsCanvasModeSuggested(nodes.length + edges.length > 300);
  }, [edges, nodes]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const observer = new ResizeObserver(() => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      const context = canvas.getContext("2d");
      context?.clearRect(0, 0, canvas.width, canvas.height);
      nodeRefs.current.clear();
    };
  }, []);

  return (
    <div className="relative min-h-0 flex-1" ref={containerRef}>
      {isCanvasModeSuggested ? (
        <div className="absolute left-4 top-4 z-10 rounded-md border border-[#bc5f4d] bg-[#fff7f3] px-3 py-2 text-sm text-[#8a2c1d]">
          节点规模较大，建议切换轻量 Canvas 模式。
        </div>
      ) : null}
      <ReactFlow
        edges={edges}
        fitView
        nodes={nodes}
        nodesDraggable
        onEdgesChange={onEdgesChange}
        onNodesChange={onNodesChange}
        onlyRenderVisibleElements
      >
        <Background color="#d9d2c3" gap={18} />
        <MiniMap pannable zoomable />
        <Controls />
      </ReactFlow>
      <canvas
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0"
        ref={canvasRef}
      />
    </div>
  );
}
