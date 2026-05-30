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
import { listWhiteboardData } from "../utils/tauriBridge";

export default function WhiteboardCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodeRefs = useRef<Map<string, Node>>(new Map());
  const [isCanvasModeSuggested, setIsCanvasModeSuggested] = useState(false);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  useEffect(() => {
    const loadWhiteboardData = async () => {
      try {
        const rawData = await listWhiteboardData();
        
        // Construct dynamic ReactFlow nodes
        const dynamicNodes: Node[] = [];
        const dynamicEdges: Edge[] = [];

        // Render notes (items) in first column
        rawData.items.forEach((item, index) => {
          dynamicNodes.push({
            id: `item-${item.id}`,
            position: { x: 40, y: index * 130 },
            data: { label: `📝 [Note] ${item.title || "Untitled"}` },
            style: {
              background: "#fffdf9",
              border: "1px solid #cfc7b6",
              borderRadius: "10px",
              padding: "12px",
              fontWeight: "600",
              color: "#23352d",
              boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
              width: 180
            }
          });
        });

        // Render schedules in second column
        rawData.schedules.forEach((sch, index) => {
          const isSrs = sch.type === "srs_review";
          dynamicNodes.push({
            id: `schedule-${sch.id}`,
            position: { x: 300, y: index * 120 },
            data: { label: `${isSrs ? "💡 SRS" : "📅 Task"} - ${sch.title}` },
            style: {
              background: isSrs ? "#bc5f4d" : "#2f6f73",
              border: "1px solid rgba(0,0,0,0.15)",
              borderRadius: "10px",
              padding: "12px",
              fontWeight: "600",
              color: "#ffffff",
              boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
              width: 220
            }
          });

          // Link schedule to notes if relevant titles match
          rawData.items.forEach((item) => {
            const itemTitle = (item.title || "").toLowerCase();
            const schTitle = sch.title.toLowerCase();
            if (itemTitle && (schTitle.includes(itemTitle) || itemTitle.includes(schTitle))) {
              dynamicEdges.push({
                id: `edge-${item.id}-${sch.id}`,
                source: `item-${item.id}`,
                target: `schedule-${sch.id}`,
                animated: isSrs,
                style: { stroke: isSrs ? "#bc5f4d" : "#2f6f73", strokeWidth: 2 }
              });
            }
          });
        });

        // Add a default connector node if empty
        if (dynamicNodes.length === 0) {
          dynamicNodes.push(
            { id: "1", position: { x: 100, y: 100 }, data: { label: "No cards yet. Start dragging notes!" } }
          );
        }

        setNodes(dynamicNodes);
        setEdges(dynamicEdges);
      } catch (e) {
        console.error("failed to load whiteboard dynamic data", e);
      }
    };

    void loadWhiteboardData();
  }, [setNodes, setEdges]);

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
