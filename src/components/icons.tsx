import React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * TaskIcon - 日程任务图标（极简日历折角待办挂牌）
 * 用于日常待办任务池和日常排程，替换 📅 emoji
 */
export function TaskIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M16 2v4" />
      <path d="M8 2v4" />
      <path d="M3 10h18" />
      <path d="M9 14l2 2 4-4" />
    </svg>
  );
}

/**
 * PomodoroIcon - 极简番茄圆弧计时器图标
 * 用于专注会话和专注统计，替换 🍅 emoji
 */
export function PomodoroIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* 番茄主体扁平轮廓 */}
      <path d="M12 21c-4.14 0-7.5-3.13-7.5-7s3.36-7 7.5-7 7.5 3.13 7.5 7-3.36 7-7.5 7z" />
      {/* 顶部番茄蒂与小叶子 */}
      <path d="M12 7V4" />
      <path d="M12 4c-1.2-1.5-2.5-.8-2.8-.5" />
      <path d="M12 4c1.2-1.5 2.5-.8 2.8-.5" />
      <path d="M10 7c-.5-1.5-1.5-1.5-1.8-1.5" />
      <path d="M14 7c.5-1.5 1.5-1.5 1.8-1.5" />
      {/* 内部极简计时器弧线 */}
      <path d="M12 11c1.1 0 2 .9 2 2" strokeWidth={1.5} />
    </svg>
  );
}

/**
 * SrsIcon - 闪卡复习图标（双层层叠闪卡叠加星光）
 * 用于主动回忆卡片和 FSRS 复习，替换 💡 emoji
 */
export function SrsIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* 底层旋转折角卡片（降噪半透明） */}
      <rect
        x="3"
        y="6"
        width="13"
        height="13"
        rx="2"
        transform="rotate(-6 3 6)"
        strokeOpacity={0.4}
      />
      {/* 顶层主操作卡片 */}
      <rect x="7" y="5" width="13" height="13" rx="2" />
      {/* 卡片内部的极简卡线 */}
      <path d="M11 10.5h5" strokeWidth={1.5} strokeOpacity={0.7} />
      <path d="M11 13.5h3" strokeWidth={1.5} strokeOpacity={0.7} />
      {/* 卡片右上角的主动回忆思维火星（纯色小闪星） */}
      <path
        d="M18.5 1.5l.45 1.35 1.35.45-1.35.45-.45 1.35-.45-1.35-1.35-.45 1.35-.45z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}
