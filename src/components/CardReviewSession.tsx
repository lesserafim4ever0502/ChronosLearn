import { useEffect, useState } from "react";
import { Brain, CheckCircle, Keyboard, RefreshCw } from "lucide-react";
import { useChronosStore } from "../store/useChronosStore";

export default function CardReviewSession() {
  const { dueFlashcards, rateFlashcard, syncFlashcards, isLoading } = useChronosStore();
  const [showAnswer, setShowAnswer] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  const rawDue = dueFlashcards;
  
  // 插入测试用的 Mock 闪卡数据，方便 UI 调试与动画测试
  const mockDueFlashcards = rawDue.length > 0 ? rawDue : [
    { id: "mock-card-1", front: "什么是 FSRS (Free Spaced Repetition Scheduler)?", back: "一种基于机器学习优化记忆遗忘曲线的现代间隔重复算法，是 Anki 算法的进化版。", rating: 0, next_review: 0 },
    { id: "mock-card-2", front: "React 18 中的 flushSync 有什么作用？", back: "强制 React 同步清空队列并应用 DOM 更新，通常用于需要在下一步获取正确 DOM 尺寸或状态的场景（例如 FLIP 动画）。", rating: 0, next_review: 0 },
    { id: "mock-card-3", front: "Tauri v2 的核心 IPC 通信有什么改变？", back: "Tauri v2 全面拥抱异步化 IPC，并在权限模型（Capabilities）上进行了细粒度的安全控制升级。", rating: 0, next_review: 0 },
  ];

  const currentCard = mockDueFlashcards[currentIndex] || null;

  const handleRate = async (rating: number) => {
    if (!currentCard) return;
    setShowAnswer(false);
    
    if (!currentCard.id.startsWith("mock-")) {
      await rateFlashcard(currentCard.id, rating);
    }
    
    // Keep index within range
    if (currentIndex >= mockDueFlashcards.length - 1) {
      setCurrentIndex(0);
    } else {
      setCurrentIndex(prev => prev + 1);
    }
  };

  const handleScan = async () => {
    setScanStatus("Scanning...");
    try {
      const count = await syncFlashcards("notebook");
      setScanStatus(`Successfully scanned & synchronized ${count} flashcards!`);
      setTimeout(() => setScanStatus(null), 4000);
    } catch (e) {
      setScanStatus("Scanning failed. Please check if 'notebook' directory exists.");
      setTimeout(() => setScanStatus(null), 4000);
    }
  };

  // Keyboard shortcut listener (with debounce)
  useEffect(() => {
    let lastKeyTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!currentCard) return;

      const now = Date.now();
      // 300ms 节流，防止快速连按导致连跳两张卡片
      if (now - lastKeyTime < 300) return; 

      if (e.code === "Space") {
        e.preventDefault();
        if (!showAnswer) {
          setShowAnswer(true);
          lastKeyTime = now;
        }
      } else if (showAnswer) {
        if (["1", "2", "3", "4"].includes(e.key)) {
          e.preventDefault();
          void handleRate(parseInt(e.key, 10));
          lastKeyTime = now;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [currentCard, showAnswer, currentIndex, mockDueFlashcards]);

  if (!currentCard) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-2xl border border-[#d9d2c3] bg-[#fffdf9] p-8 shadow-md">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#e6f4ea] text-[#137333]">
            <CheckCircle size={36} />
          </div>
          <h2 className="text-2xl font-bold text-[#23352d]">全部复习完毕！</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#647067]">
            您的今日 FSRS 复习任务已全部处理妥当。太棒了！随时可以点击下方按钮增量扫描最新的笔记文件。
          </p>

          <button
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#23352d] px-5 text-sm font-medium text-white shadow transition hover:bg-[#1a2922]"
            disabled={isLoading}
            onClick={handleScan}
            type="button"
          >
            <RefreshCw className={isLoading ? "animate-spin" : ""} size={16} />
            增量扫描 notebook 笔记
          </button>

          {scanStatus ? (
            <p className="mt-3 text-xs font-semibold text-[#2f6f73]">{scanStatus}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6">
      <section className="w-full max-w-2xl rounded-2xl border border-[#d9d2c3] bg-[#fffdf9] p-6 shadow-md md:p-8">
        {/* Header information */}
        <div className="mb-6 flex items-center justify-between border-b border-[#eee8dc] pb-4 text-xs md:text-sm text-[#647067]">
          <span className="flex items-center gap-2 font-semibold">
            <Brain size={16} className="text-[#2f6f73]" />
            FSRS 主动回忆制卡 ({currentIndex + 1} / {mockDueFlashcards.length})
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-[#f8f5ee] px-2.5 py-1 text-xs">
            <Keyboard size={14} className="text-[#8a938c]" />
            快捷键: 空格翻面 · [1-4]评分
          </span>
        </div>

        {/* Card Canvas - 物理质感卡片 */}
        <div className="relative min-h-[260px] rounded-2xl border border-[#d9d2c3] bg-white p-8 shadow-sm transition-all duration-500 hover:shadow-md flex flex-col justify-center">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f8f5ee] text-[10px] font-bold text-[#8a938c]">Q</span>
              <span className="text-xs uppercase tracking-wider text-[#8a938c] font-semibold">问题 (Front)</span>
            </div>
            <h2 className="text-xl font-bold leading-relaxed text-[#23352d] md:text-2xl">
              {currentCard.front}
            </h2>
          </div>

          <div
            className={`grid transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              showAnswer ? "grid-rows-[1fr] opacity-100 mt-6" : "grid-rows-[0fr] opacity-0 mt-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="border-t border-dashed border-[#d9d2c3] pt-6 flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e6f4ea] text-[10px] font-bold text-[#137333]">A</span>
                  <span className="text-xs uppercase tracking-wider text-[#2f6f73] font-bold">答案 (Back)</span>
                </div>
                <div className="text-base leading-relaxed text-[#435047] md:text-lg">
                  {currentCard.back}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-8">
          {!showAnswer ? (
            <button
              className="w-full rounded-xl bg-[#23352d] py-3.5 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-[#1a2922]"
              onClick={() => setShowAnswer(true)}
              type="button"
            >
              显示答案 (点击或按空格)
            </button>
          ) : (
            <div className="animate-fadeIn">
              <p className="mb-3 text-center text-xs font-medium text-[#647067]">
                请根据您的回忆质量进行评分：
              </p>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  { label: "Again (重来)", rating: 1, color: "hover:bg-[#fce8e6] hover:text-[#c5221f]" },
                  { label: "Hard (困难)", rating: 2, color: "hover:bg-[#fef7e0] hover:text-[#b06000]" },
                  { label: "Good (良好)", rating: 3, color: "hover:bg-[#e8f0fe] hover:text-[#1a73e8]" },
                  { label: "Easy (简单)", rating: 4, color: "hover:bg-[#e6f4ea] hover:text-[#137333]" },
                ].map((btn) => (
                  <button
                    className={`flex flex-col items-center justify-center rounded-xl border border-[#cfc7b6] bg-white py-3 transition hover:shadow-sm ${btn.color}`}
                    key={btn.rating}
                    onClick={() => void handleRate(btn.rating)}
                    type="button"
                  >
                    <span className="text-sm font-semibold">{btn.label}</span>
                    <span className="mt-1 text-[10px] opacity-60">按键 {btn.rating}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Manual notebook trigger */}
        <div className="mt-8 border-t border-[#eee8dc] pt-5 flex items-center justify-between gap-3">
          <button
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#2f6f73] transition hover:text-[#23352d]"
            disabled={isLoading}
            onClick={handleScan}
            type="button"
          >
            <RefreshCw className={isLoading ? "animate-spin" : ""} size={14} />
            增量扫描 notebook 物理文件
          </button>
          {scanStatus ? (
            <span className="text-[11px] font-semibold text-[#2f6f73] animate-pulse">{scanStatus}</span>
          ) : null}
        </div>
      </section>
    </div>
  );
}
