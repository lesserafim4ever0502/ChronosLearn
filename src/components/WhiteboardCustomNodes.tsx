import { memo } from "react";
import { Handle, Position } from "@xyflow/react";
import { CalendarClock, ChevronDown, ChevronRight, StickyNote } from "lucide-react";
import { translate } from "../i18n";
import { useSettingsStore } from "../store/useSettingsStore";

interface WhiteboardNodeData {
  label: string;
  subtitle?: string;
  cardCount?: number;
  dueCount?: number;
  status?: string;
  scheduleType?: string;
  nodeKind?: "item" | "outline" | "task" | "schedule";
  progress?: number;
  completedSubtasks?: number;
  totalSubtasks?: number;
  canCollapse?: boolean;
  collapsed?: boolean;
  childCount?: number;
  onToggleCollapse?: (nodeId: string) => void;
}

export const CustomNoteNode = memo(function CustomNoteNode({ id, data }: { id: string; data: WhiteboardNodeData }) {
  const language = useSettingsStore((state) => state.language);
  const t = (key: string, params?: Record<string, string | number>) => translate(language, key, params);

  return (
    <div className="whiteboard-node-card w-[250px] rounded-lg border border-[#d9d2c3] bg-[#fffdf9] p-4 text-[#23352d] shadow-sm transition-colors hover:border-[#2f6f73]/40">
      <div className="flex items-center gap-2 mb-2 border-b border-[#eee8dc] pb-2">
        <div className="grid size-6 place-items-center rounded bg-[#eee8dc]/50 text-[#647067]">
          <StickyNote size={14} />
        </div>
        <div className="text-xs font-bold uppercase tracking-wider text-[#647067]">
          {data.nodeKind === "outline" ? t("whiteboard.node.outline") : t("whiteboard.node.note")}
        </div>
        {data.canCollapse ? (
          <button
            className="nodrag ml-auto grid size-6 place-items-center rounded border border-[#e5ded1] text-[#647067] transition hover:bg-[#f3f8f6] hover:text-[#2f6f73]"
            onClick={(event) => {
              event.stopPropagation();
              data.onToggleCollapse?.(id);
            }}
            title={data.collapsed ? t("whiteboard.expand") : t("whiteboard.collapse")}
            type="button"
          >
            {data.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        ) : null}
      </div>
      <div className="text-[13px] font-semibold leading-snug line-clamp-3">
        {data.label.replace("📝 [Note] ", "")}
      </div>
      {data.subtitle ? (
        <div className="mt-1 text-[10px] font-black uppercase tracking-wide text-[#8a938c]">{data.subtitle}</div>
      ) : null}
      <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] font-black text-[#647067]">
        <span className="rounded bg-[#f8f5ee] px-1.5 py-1">{t("common.cards", { count: data.cardCount ?? 0 })}</span>
        <span className="rounded bg-[#f8f5ee] px-1.5 py-1">{data.collapsed ? t("common.branches", { count: data.childCount ?? 0 }) : t("common.due", { count: data.dueCount ?? 0 })}</span>
      </div>
      <Handle type="source" position={Position.Right} className="whiteboard-handle" />
      <Handle type="target" position={Position.Left} className="whiteboard-handle" />
    </div>
  );
});

export const CustomScheduleNode = memo(function CustomScheduleNode({ id, data }: { id: string; data: WhiteboardNodeData }) {
  const isSrs = data.scheduleType === "srs_review";
  const isTask = data.nodeKind === "task";
  const title = data.label;
  const language = useSettingsStore((state) => state.language);
  const t = (key: string, params?: Record<string, string | number>) => translate(language, key, params);

  return (
    <div
      className={`whiteboard-node-card w-[260px] rounded-lg border p-4 shadow-sm transition-colors ${
        isTask
          ? "border-[#d9d2c3] bg-[#fffdf9] text-[#23352d]"
          : isSrs
          ? "border-[#bc5f4d]/30 bg-[#fdf5f3] text-[#5c2a1e]"
          : "border-[#2f6f73]/30 bg-[#f3f8f6] text-[#1f3730]"
      }`}
    >
      <div className="flex items-center gap-2 mb-2 border-b border-black/5 pb-2">
        <div
          className={`grid size-6 place-items-center rounded ${
            isTask ? "bg-[#f8f5ee] text-[#647067]" : isSrs ? "bg-[#bc5f4d]/10 text-[#bc5f4d]" : "bg-[#2f6f73]/10 text-[#2f6f73]"
          }`}
        >
          <CalendarClock size={14} />
        </div>
        <div className={`text-xs font-bold uppercase tracking-wider ${isTask ? "text-[#647067]" : isSrs ? "text-[#bc5f4d]" : "text-[#2f6f73]"}`}>
          {isTask ? t("whiteboard.node.task") : isSrs ? t("whiteboard.node.srs") : t("whiteboard.node.normal")}
        </div>
        {data.canCollapse ? (
          <button
            className="nodrag ml-auto grid size-6 place-items-center rounded border border-black/10 text-[#647067] transition hover:bg-white/70 hover:text-[#2f6f73]"
            onClick={(event) => {
              event.stopPropagation();
              data.onToggleCollapse?.(id);
            }}
            title={data.collapsed ? t("whiteboard.expand") : t("whiteboard.collapse")}
            type="button"
          >
            {data.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        ) : null}
      </div>
      <div className="text-[13px] font-semibold leading-snug line-clamp-3">
        {title}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-black text-[#647067]">
        <span className="truncate">{data.subtitle ?? t("whiteboard.unboundTime")}</span>
        <span className="rounded bg-white/60 px-1.5 py-0.5">{data.status === "completed" ? t("common.completed") : t("common.pending")}</span>
      </div>
      {isTask ? (
        <div className="mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-[#eee8dc]">
            <div className="h-full rounded-full bg-[#2f6f73]" style={{ width: `${data.progress ?? 0}%` }} />
          </div>
          <p className="mt-1 text-[10px] font-bold text-[#647067]">
            {data.totalSubtasks ? t("common.subtasks", { done: data.completedSubtasks ?? 0, total: data.totalSubtasks }) : t("common.progress", { count: data.progress ?? 0 })}
          </p>
        </div>
      ) : null}
      <Handle type="target" position={Position.Left} className={`whiteboard-handle ${isSrs ? "srs" : "task"}`} />
      <Handle type="source" position={Position.Right} className={`whiteboard-handle ${isSrs ? "srs" : "task"}`} />
    </div>
  );
});
