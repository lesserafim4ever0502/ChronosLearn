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
import { X, Sparkles, Loader2, BookOpen } from "lucide-react";
import { listWhiteboardData, Flashcard } from "../utils/tauriBridge";
import { useChronosStore } from "../store/useChronosStore";

export default function WhiteboardCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodeRefs = useRef<Map<string, Node>>(new Map());
  const [isCanvasModeSuggested, setIsCanvasModeSuggested] = useState(false);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const { saveNodePositions, getFlashcardsByItem } = useChronosStore();

  // 卡片大纲双击穿透状态
  const [drilldownItem, setDrilldownItem] = useState<{ id: string; title: string } | null>(null);
  const [drilldownCards, setDrilldownCards] = useState<Flashcard[]>([]);
  const [isLoadingCards, setIsLoadingCards] = useState(false);

  useEffect(() => {
    const loadWhiteboardData = async () => {
      try {
        const rawData = await listWhiteboardData();
        
        // Construct dynamic ReactFlow nodes
        const dynamicNodes: Node[] = [];
        const dynamicEdges: Edge[] = [];

        // Render notes (items) in first column (if no x, y)
        rawData.items.forEach((item, index) => {
          const defaultX = 40;
          const defaultY = index * 130;
          dynamicNodes.push({
            id: `item-${item.id}`,
            position: { x: item.x ?? defaultX, y: item.y ?? defaultY },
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

        // Render schedules in second column (if no x, y)
        rawData.schedules.forEach((sch, index) => {
          const isSrs = sch.type === "srs_review";
          const defaultX = 300;
          const defaultY = index * 120;
          dynamicNodes.push({
            id: `schedule-${sch.id}`,
            position: { x: sch.x ?? defaultX, y: sch.y ?? defaultY },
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

  const handleNodeDragStop = (_event: React.MouseEvent, _node: Node) => {
    // Collect all node positions and write them to SQLite
    const positions = nodes.map((n) => ({
      id: n.id,
      x: n.position.x,
      y: n.position.y
    }));
    void saveNodePositions(positions);
  };

  // 双击大纲卡片节点：穿透展示内部包含的所有 flashcards 闪卡条目
  const handleNodeDoubleClick = async (_event: React.MouseEvent, node: Node) => {
    if (!node.id.startsWith("item-")) return;

    const itemId = node.id.replace("item-", "");
    const rawLabel = node.data.label as string;
    const cleanTitle = rawLabel.replace("📝 [Note] ", "");

    setDrilldownItem({ id: itemId, title: cleanTitle });
    setIsLoadingCards(true);

    try {
      const cards = await getFlashcardsByItem(itemId);
      setDrilldownCards(cards);
    } catch (e) {
      console.error("failed to fetch flashcards for whiteboard node", e);
    } finally {
      setIsLoadingCards(false);
    }
  };

  return (
    <div className="relative min-h-0 flex-1 flex flex-col" ref={containerRef}>
      {isCanvasModeSuggested ? (
        <div className="absolute left-4 top-4 z-10 rounded-md border border-[#bc5f4d] bg-[#fff7f3] px-3 py-2 text-sm text-[#8a2c1d]">
          节点规模较大，建议切换轻量 Canvas 模式。
        </div>
      ) : null}
      
      <div className="flex-1 min-h-0 relative">
        <ReactFlow
          edges={edges}
          fitView
          nodes={nodes}
          nodesDraggable
          onEdgesChange={onEdgesChange}
          onNodesChange={onNodesChange}
          onNodeDragStop={handleNodeDragStop}
          onNodeDoubleClick={handleNodeDoubleClick}
          onlyRenderVisibleElements
        >
          <Background color="#d9d2c3" gap={18} />
          <MiniMap pannable zoomable />
          <Controls />
        </ReactFlow>
      </div>

      <canvas
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0"
        ref={canvasRef}
      />

      {/* 白板卡片双击穿透细化 Modal 面板 */}
      {drilldownItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#101410]/55 backdrop-blur-sm px-4">
          <div className="relative w-full max-w-lg bg-white rounded-xl border border-[#d9d2c3] p-5 shadow-2xl animate-scaleUp text-[#23352d] max-h-[80vh] flex flex-col">
            {/* 关闭按钮 */}
            <button
              className="absolute right-4 top-4 text-[#8a938c] hover:text-[#435047] transition-colors"
              onClick={() => {
                setDrilldownItem(null);
                setDrilldownCards([]);
              }}
              type="button"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-bold mb-4 pb-2 border-b border-[#eee8dc] flex items-center gap-1.5 text-[#23352d] shrink-0">
              <BookOpen size={16} className="text-[#2f6f73]" /> 
              <span>卡片关联明细：{drilldownItem.title}</span>
            </h3>

            {/* 闪卡明细主干滚动区 */}
            <div className="flex-1 overflow-y-auto min-h-0 space-y-3 pr-1 text-xs">
              {isLoadingCards ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2 text-[#8a938c]">
                  <Loader2 size={24} className="animate-spin text-[#2f6f73]" />
                  <span>正在获取卡片内部的 FSRS 闪卡条目...</span>
                </div>
              ) : drilldownCards.length === 0 ? (
                <div className="text-center py-10 bg-[#fbfaf7] border border-dashed border-[#cfc7b6] rounded-lg text-[#8a938c] space-y-2">
                  <p>📂 该大纲卡片下暂无关联的 FSRS 闪卡</p>
                  <p className="text-[10px] text-[#b3b3b3]">
                    提示：您可以在本地笔记本中使用 <code className="bg-[#eee8dc] px-1 py-0.5 rounded">::</code> 语法（如：正面 :: 反面）来建立增量闪卡。
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-[#647067] font-semibold mb-2">
                    共找到 {drilldownCards.length} 个关联 FSRS 闪卡条目：
                  </p>
                  <div className="space-y-3">
                    {drilldownCards.map((card, index) => (
                      <div
                        key={card.id}
                        className="bg-[#fcfbf9] border border-[#e5ded1] rounded-lg p-3 space-y-2 hover:border-[#cfc7b6] transition-all"
                      >
                        <div className="flex items-center gap-1 text-[10px] font-bold text-[#bc5f4d]">
                          <Sparkles size={11} />
                          <span>闪卡 #{index + 1}</span>
                        </div>
                        {/* 正反面 */}
                        <div className="grid grid-cols-2 gap-3 text-[11px]">
                          <div className="bg-white border border-[#eee8dc] rounded p-2">
                            <span className="block text-[9px] font-bold text-[#8a938c] uppercase mb-1">正面 (Front)</span>
                            <p className="font-semibold break-words leading-relaxed">{card.front}</p>
                          </div>
                          <div className="bg-[#fffdfb] border border-[#f5ebe1] rounded p-2">
                            <span className="block text-[9px] font-bold text-[#bc5f4d] uppercase mb-1">背面 (Back)</span>
                            <p className="font-semibold break-words leading-relaxed text-[#5a483e]">{card.back}</p>
                          </div>
                        </div>
                        {/* 记忆遗忘曲线参数 */}
                        <div className="flex gap-4 pt-1.5 border-t border-[#f0eae1] text-[10px] text-[#647067]">
                          <div>
                            难度系数: <span className="font-bold text-[#23352d]">{card.difficulty.toFixed(1)}</span>
                          </div>
                          <div>
                            记忆稳定性: <span className="font-bold text-[#2f6f73]">{card.stability.toFixed(1)} 天</span>
                          </div>
                          <div>
                            复习次数: <span className="font-bold text-[#23352d]">{card.reps} 次</span>
                          </div>
                          <div>
                            遗忘次数: <span className="font-bold text-[#8a2c1d]">{card.lapses} 次</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* 底部关闭栏 */}
            <div className="mt-4 pt-3 border-t border-[#eee8dc] flex justify-end shrink-0">
              <button
                className="h-9 px-4 bg-[#23352d] text-white rounded-md font-semibold hover:bg-[#1a2922] transition-colors text-xs"
                onClick={() => {
                  setDrilldownItem(null);
                  setDrilldownCards([]);
                }}
                type="button"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
