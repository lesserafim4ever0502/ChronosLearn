import { memo } from "react";
import { Handle, Position } from "@xyflow/react";
import { StickyNote, CalendarClock } from "lucide-react";

interface WhiteboardNodeData {
  label: string;
  subtitle?: string;
  cardCount?: number;
  dueCount?: number;
  status?: string;
  scheduleType?: string;
}

export const CustomNoteNode = memo(function CustomNoteNode({ data }: { data: WhiteboardNodeData }) {
  return (
    <div className="whiteboard-node-card w-[220px] rounded-lg border border-[#d9d2c3] bg-[#fffdf9] p-3 text-[#23352d] shadow-sm transition-colors hover:border-[#2f6f73]/40">
      <div className="flex items-center gap-2 mb-2 border-b border-[#eee8dc] pb-2">
        <div className="grid size-6 place-items-center rounded bg-[#eee8dc]/50 text-[#647067]">
          <StickyNote size={14} />
        </div>
        <div className="text-xs font-bold uppercase tracking-wider text-[#647067]">笔记源</div>
      </div>
      <div className="text-[13px] font-semibold leading-snug line-clamp-3">
        {data.label.replace("📝 [Note] ", "")}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] font-black text-[#647067]">
        <span className="rounded bg-[#f8f5ee] px-1.5 py-1">卡片 {data.cardCount ?? 0}</span>
        <span className="rounded bg-[#f8f5ee] px-1.5 py-1">待复习 {data.dueCount ?? 0}</span>
      </div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-[#8a938c] !border-2 !border-white" />
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-[#8a938c] !border-2 !border-white" />
    </div>
  );
});

export const CustomScheduleNode = memo(function CustomScheduleNode({ data }: { data: WhiteboardNodeData }) {
  const isSrs = data.scheduleType === "srs_review";
  const title = data.label;

  return (
    <div
      className={`whiteboard-node-card w-[230px] rounded-lg border p-3 shadow-sm transition-colors ${
        isSrs
          ? "border-[#bc5f4d]/30 bg-[#fdf5f3] text-[#5c2a1e]"
          : "border-[#2f6f73]/30 bg-[#f3f8f6] text-[#1f3730]"
      }`}
    >
      <div className="flex items-center gap-2 mb-2 border-b border-black/5 pb-2">
        <div
          className={`grid size-6 place-items-center rounded ${
            isSrs ? "bg-[#bc5f4d]/10 text-[#bc5f4d]" : "bg-[#2f6f73]/10 text-[#2f6f73]"
          }`}
        >
          <CalendarClock size={14} />
        </div>
        <div className={`text-xs font-bold uppercase tracking-wider ${isSrs ? "text-[#bc5f4d]" : "text-[#2f6f73]"}`}>
          {isSrs ? "SRS 复习时间块" : "普通时间块"}
        </div>
      </div>
      <div className="text-[13px] font-semibold leading-snug line-clamp-3">
        {title}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-black text-[#647067]">
        <span className="truncate">{data.subtitle ?? "未绑定时间"}</span>
        <span className="rounded bg-white/60 px-1.5 py-0.5">{data.status === "completed" ? "完成" : "待执行"}</span>
      </div>
      <Handle type="target" position={Position.Left} className={`!w-2 !h-2 !border-2 !border-white ${isSrs ? "!bg-[#bc5f4d]" : "!bg-[#2f6f73]"}`} />
      <Handle type="source" position={Position.Right} className={`!w-2 !h-2 !border-2 !border-white ${isSrs ? "!bg-[#bc5f4d]" : "!bg-[#2f6f73]"}`} />
    </div>
  );
});
