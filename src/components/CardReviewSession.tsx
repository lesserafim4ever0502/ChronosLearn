import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle,
  Clock3,
  Keyboard,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import { useChronosStore } from "../store/useChronosStore";
import InlineMarkdown from "./InlineMarkdown";

type ReviewFilter = "due" | "all" | "reviewed";

const ratingLabels = [
  { label: "Again", rating: 1, tone: "text-[#b04b4b] border-[#f0c9c1] hover:bg-[#fce8e6]" },
  { label: "Hard", rating: 2, tone: "text-[#9a5b11] border-[#eed9a8] hover:bg-[#fef7e0]" },
  { label: "Good", rating: 3, tone: "text-[#2f5f99] border-[#c6d8ef] hover:bg-[#e8f0fe]" },
  { label: "Easy", rating: 4, tone: "text-[#137333] border-[#bfe3c9] hover:bg-[#e6f4ea]" },
];

export default function CardReviewSession() {
  const {
    dueFlashcards,
    allFlashcards,
    items,
    rateFlashcard,
    syncFlashcards,
    isLoading,
    syncSummary,
    selectedReviewItemId,
    setSelectedReviewItemId,
    outlines,
  } = useChronosStore();
  const [showAnswer, setShowAnswer] = useState(false);
  const [currentCardId, setCurrentCardId] = useState<string | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReviewFilter>("due");
  const [ratingStats, setRatingStats] = useState<Record<number, number>>({ 1: 0, 2: 0, 3: 0, 4: 0 });

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const outlineById = useMemo(() => new Map(outlines.map((outline) => [outline.id, outline])), [outlines]);
  const outlinesByItem = useMemo(() => {
    const groups = new Map<string, typeof outlines>();
    outlines.forEach((outline) => {
      const group = groups.get(outline.item_id) ?? [];
      group.push(outline);
      groups.set(outline.item_id, group);
    });
    return groups;
  }, [outlines]);
  const dueIds = useMemo(() => new Set(dueFlashcards.map((card) => card.id)), [dueFlashcards]);

  const filteredCards = useMemo(() => (
    filter === "due"
      ? dueFlashcards
      : filter === "reviewed"
        ? allFlashcards.filter((card) => !dueIds.has(card.id) && card.reps > 0)
        : allFlashcards
  ), [allFlashcards, dueFlashcards, dueIds, filter]);

  const visibleCards = useMemo(() => {
    return selectedReviewItemId
      ? filteredCards.filter((card) => card.item_id === selectedReviewItemId)
      : filteredCards;
  }, [filteredCards, selectedReviewItemId]);

  const filteredCardsByItem = useMemo(() => {
    const groups = new Map<string, typeof filteredCards>();
    filteredCards.forEach((card) => {
      const cards = groups.get(card.item_id) ?? [];
      cards.push(card);
      groups.set(card.item_id, cards);
    });
    return groups;
  }, [filteredCards]);

  const currentCard = useMemo(() => {
    if (!visibleCards.length) return null;
    return visibleCards.find((card) => card.id === currentCardId) ?? visibleCards[0];
  }, [currentCardId, visibleCards]);

  const currentItem = currentCard ? itemById.get(currentCard.item_id) : null;
  const currentItemCards = useMemo(
    () => (currentCard ? allFlashcards.filter((card) => card.item_id === currentCard.item_id) : []),
    [allFlashcards, currentCard],
  );
  const currentItemDueCount = currentItem?.due_count ?? currentItemCards.filter((card) => dueIds.has(card.id)).length;
  const currentItemOutlines = currentCard ? outlinesByItem.get(currentCard.item_id) ?? [] : [];
  const todayReviewed = useMemo(
    () => allFlashcards.filter((card) => isToday(card.last_review)).length,
    [allFlashcards],
  );
  const dueCount = dueFlashcards.length;
  const progress = useMemo(() => {
    const progressTotal = todayReviewed + dueCount;
    return progressTotal ? Math.round((todayReviewed / progressTotal) * 100) : 100;
  }, [dueCount, todayReviewed]);

  useEffect(() => {
    if (!currentCard && visibleCards.length) {
      setCurrentCardId(visibleCards[0].id);
      return;
    }
    if (currentCard && !visibleCards.some((card) => card.id === currentCard.id)) {
      setCurrentCardId(visibleCards[0]?.id ?? null);
    }
  }, [currentCard, visibleCards]);

  const handleRate = useCallback(async (rating: number) => {
    if (!currentCard || !dueIds.has(currentCard.id)) return;
    setShowAnswer(false);
    setRatingStats((stats) => ({ ...stats, [rating]: (stats[rating] ?? 0) + 1 }));

    const currentIndex = visibleCards.findIndex((card) => card.id === currentCard.id);
    await rateFlashcard(currentCard.id, rating);
    const nextCard = visibleCards[currentIndex + 1] ?? visibleCards[currentIndex - 1] ?? null;
    setCurrentCardId(nextCard?.id ?? null);
  }, [currentCard, dueIds, rateFlashcard, visibleCards]);

  const handleScan = async () => {
    setScanStatus("正在镜像同步 notebook...");
    try {
      const summary = await syncFlashcards("notebook");
      setScanStatus(`同步完成：${summary.scanned} 张，新增 ${summary.created}，移除 ${summary.removed}`);
      setTimeout(() => setScanStatus(null), 5000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setScanStatus(`同步失败：${message}`);
      setTimeout(() => setScanStatus(null), 5000);
    }
  };

  useEffect(() => {
    let lastKeyTime = 0;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!currentCard || !dueIds.has(currentCard.id)) return;
      const now = Date.now();
      if (now - lastKeyTime < 300) return;

      if (event.code === "Space") {
        event.preventDefault();
        if (!showAnswer) {
          setShowAnswer(true);
          lastKeyTime = now;
        }
      } else if (showAnswer && ["1", "2", "3", "4"].includes(event.key)) {
        event.preventDefault();
        void handleRate(parseInt(event.key, 10));
        lastKeyTime = now;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentCard, dueIds, handleRate, showAnswer]);

  return (
    <div className="review-workspace grid h-full min-h-0 w-full grid-cols-1 bg-[#fbfaf7] text-[#23352d] lg:grid-cols-[280px_minmax(360px,1fr)_minmax(240px,320px)] xl:grid-cols-[320px_minmax(480px,1fr)_340px]">
      <aside className="review-sidebar flex min-h-0 flex-col border-b border-[#d9d2c3] bg-[#f8f5ee]/60 p-4 lg:border-b-0 lg:border-r">
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <div>
            <h2 className="text-base font-black">复习队列</h2>
            <p className="text-xs font-semibold text-[#647067]">{dueCount} 张待复习</p>
          </div>
          <button
            className="grid size-8 place-items-center rounded-md border border-[#cfc7b6] bg-white text-[#2f6f73] hover:bg-[#f3f8f6]"
            disabled={isLoading}
            onClick={handleScan}
            title="镜像同步 notebook"
            type="button"
          >
            <RefreshCw className={isLoading ? "animate-spin" : ""} size={15} />
          </button>
        </div>

        <div className="mb-3 grid shrink-0 grid-cols-3 gap-1 rounded-md border border-[#d9d2c3] bg-white p-1 text-sm font-bold">
          {(["due", "all", "reviewed"] as ReviewFilter[]).map((value) => (
            <button
              className={`rounded px-2 py-1.5 ${filter === value ? "bg-[#23352d] text-white" : "text-[#647067] hover:bg-[#f8f5ee]"}`}
              key={value}
              onClick={() => setFilter(value)}
              type="button"
            >
              {value === "due" ? "待复习" : value === "all" ? "全部" : "已复习"}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          <button
            className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-bold ${selectedReviewItemId === null ? "bg-[#23352d] text-white" : "bg-white text-[#435047] hover:bg-[#f8f5ee]"}`}
            onClick={() => {
              setSelectedReviewItemId(null);
              setExpandedItemId(null);
              setShowAnswer(false);
            }}
            type="button"
          >
            <span>全部笔记</span>
            <span>{allFlashcards.length}</span>
          </button>
          {items.map((item) => {
            const itemCards = filteredCardsByItem.get(item.id) ?? [];
            const isExpanded = expandedItemId === item.id;
            return (
              <div className="review-queue-row rounded-md border border-transparent bg-white transition-colors hover:border-[#2f6f73]/35 hover:bg-[#edf6f3]" key={item.id}>
                <button
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left text-sm font-bold ${selectedReviewItemId === item.id ? "bg-[#23352d] text-white" : "text-[#435047]"}`}
                  onClick={() => {
                    const nextExpanded = isExpanded ? null : item.id;
                    setExpandedItemId(nextExpanded);
                    setSelectedReviewItemId(nextExpanded);
                    setCurrentCardId(nextExpanded ? itemCards[0]?.id ?? null : filteredCards[0]?.id ?? null);
                    setShowAnswer(false);
                  }}
                  type="button"
                >
                  <span className="min-w-0 truncate">{item.title ?? item.id}</span>
                  <span className="shrink-0">{itemCards.length}/{item.card_count ?? 0}</span>
                </button>
                {isExpanded ? (
                  <div className="space-y-1 border-l border-[#d9d2c3] py-1 pl-2">
                    {itemCards.length === 0 ? (
                      <div className="rounded-md border border-dashed border-[#cfc7b6] bg-white/70 p-3 text-center text-sm font-semibold text-[#8a938c]">
                        当前筛选下没有卡片
                      </div>
                    ) : (
                      itemCards.map((card, index) => (
                        <button
                          className={`review-card-button w-full rounded-md border px-2 py-2 text-left transition ${currentCard?.id === card.id ? "border-[#2f6f73] bg-[#edf6f3]" : "border-[#e5ded1] bg-white hover:border-[#cfc7b6]"}`}
                          key={card.id}
                          onClick={() => {
                            setSelectedReviewItemId(item.id);
                            setCurrentCardId(card.id);
                            setShowAnswer(false);
                          }}
                          type="button"
                        >
                          <div className="flex items-center gap-2 text-xs font-black text-[#8a938c]">
                            <span>#{index + 1}</span>
                            {dueIds.has(card.id) ? <span className="text-[#bc5f4d]">DUE</span> : <span>DONE</span>}
                            {card.outline_id && outlineById.get(card.outline_id) ? (
                              <span className="min-w-0 truncate rounded bg-[#fffaf5] px-1.5 py-0.5 text-[#bc5f4d]">
                                {outlineById.get(card.outline_id)?.title}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug">{card.front}</p>
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </aside>

      <main className="review-main flex min-h-0 flex-col p-5 lg:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-[#eee8dc] pb-3">
          <div className="flex items-center gap-2 text-base font-black">
            <Brain size={17} className="text-[#2f6f73]" />
            FSRS 主动回忆
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#f8f5ee] px-3 py-1 text-sm font-semibold text-[#647067]">
            <Keyboard size={14} />
            空格翻面 · 1-4 评分
          </div>
        </div>

        {!currentCard ? (
          <div className="grid flex-1 place-items-center rounded-lg border border-dashed border-[#cfc7b6] bg-white/60 p-8 text-center">
            <div>
              <CheckCircle className="mx-auto text-[#137333]" size={42} />
              <h2 className="mt-3 text-xl font-black">当前没有可复习卡片</h2>
              <p className="mt-2 text-sm font-semibold text-[#647067]">可以切换筛选查看全部卡片，或重新同步 notebook。</p>
              {scanStatus ? <p className="mt-3 text-xs font-bold text-[#2f6f73]">{scanStatus}</p> : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            <section className="flex min-h-[260px] flex-none flex-col justify-center rounded-lg border border-[#d9d2c3] bg-white p-6 shadow-sm lg:min-h-[46vh] lg:p-7">
              <div className="mb-4 flex items-center gap-2 text-sm font-black uppercase text-[#8a938c]">
                <span className="grid size-6 place-items-center rounded bg-[#f8f5ee]">Q</span>
                问题
              </div>
              <h1 className="text-2xl font-black leading-relaxed md:text-[28px]">{currentCard.front}</h1>
              <div className={`grid transition-all duration-300 ${showAnswer ? "mt-8 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                <div className="overflow-hidden border-t border-dashed border-[#d9d2c3] pt-6">
                  <div className="mb-3 flex items-center gap-2 text-sm font-black uppercase text-[#2f6f73]">
                    <span className="grid size-6 place-items-center rounded bg-[#e6f4ea]">A</span>
                    答案
                  </div>
                  <p className="text-lg font-semibold leading-relaxed text-[#435047]">{currentCard.back}</p>
                </div>
              </div>
            </section>

            {!showAnswer ? (
              <button
                className="mt-4 h-12 rounded-lg bg-[#23352d] text-sm font-black text-white hover:bg-[#1a2922]"
                onClick={() => setShowAnswer(true)}
                type="button"
              >
                显示答案
              </button>
            ) : dueIds.has(currentCard.id) ? (
              <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
                {ratingLabels.map((item) => (
                  <button
                    className={`rounded-lg border bg-white py-3 text-sm font-black transition ${item.tone}`}
                    key={item.rating}
                    onClick={() => void handleRate(item.rating)}
                    type="button"
                  >
                    {item.label}
                    <span className="ml-1 text-[10px] opacity-60">{item.rating}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-[#d9d2c3] bg-[#f8f5ee] px-4 py-3 text-center text-sm font-bold text-[#647067]">
                这张卡当前不在待复习队列中
              </div>
            )}
          </div>
        )}
      </main>

      <aside className="review-detail min-h-0 min-w-0 overflow-y-auto border-t border-[#d9d2c3] bg-[#fffdf9] p-4 lg:border-l lg:border-t-0">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-base font-black">
            <BarChart3 size={16} className="text-[#2f6f73]" />
            今日进度
          </h2>
          <div className="mt-3 h-2 rounded-full bg-[#eee8dc]">
            <div className="h-full rounded-full bg-[#2f6f73]" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs font-bold text-[#647067]">
            <span>已复习 {todayReviewed}</span>
            <span>剩余 {dueCount}</span>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2 2xl:grid-cols-4">
          {ratingLabels.map((item) => (
            <div className="rounded-md border border-[#e5ded1] bg-white p-2 text-center" key={item.rating}>
              <p className="text-[10px] font-black text-[#8a938c]">{item.label}</p>
              <p className="text-lg font-black">{ratingStats[item.rating] ?? 0}</p>
            </div>
          ))}
        </div>

        <section className="mb-4 rounded-lg border border-[#d9d2c3] bg-white p-3 shadow-sm">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-black text-[#647067]">
            <BookOpen size={14} />
            当前笔记
          </h3>
          <p className="line-clamp-2 break-words text-base font-black">{currentItem?.title ?? "未选择卡片"}</p>
          <p className="mt-2 break-words text-sm font-semibold leading-relaxed text-[#647067]">
            <InlineMarkdown text={currentItem?.preview_text} />
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold">
            <div className="rounded-md border border-[#d9d2c3] bg-[#fbfaf7] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-[#8a938c]">Cards</p>
              <p className="mt-0.5 text-base font-black text-[#23352d]">{currentItem?.card_count ?? currentItemCards.length}</p>
            </div>
            <div className="rounded-md border border-[#f0c9c1] bg-[#fffaf5] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-[#bc5f4d]">Due</p>
              <p className="mt-0.5 text-base font-black text-[#bc5f4d]">{currentItemDueCount}</p>
            </div>
          </div>
          {currentItemOutlines.length > 0 ? (
            <div className="mt-3 rounded-md border border-[#eee8dc] bg-[#fbfaf7] p-2">
              <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-[#8a938c]">大纲进度</p>
              <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
                {currentItemOutlines.slice(0, 6).map((outline) => (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded bg-white px-2 py-1.5 text-[11px] font-bold" key={outline.id}>
                    <span className="truncate text-[#435047]">H{outline.level} {outline.title}</span>
                    <span className="shrink-0 text-[#bc5f4d]">待 {outline.due_count ?? 0}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className={`rounded-lg border p-3 shadow-sm ${scanStatus?.startsWith("同步失败") ? "border-[#f0c9c1] bg-[#fffaf5]" : "border-[#d9d2c3] bg-white"}`}>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-black text-[#647067]">
            <ListChecks size={14} />
            同步状态
          </h3>
          {syncSummary ? (
            <div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-md border border-[#d9d2c3] bg-[#fbfaf7] px-2 py-2 text-center">
                  <p className="text-[10px] font-black text-[#8a938c]">扫描</p>
                  <p className="text-base font-black text-[#23352d]">{syncSummary.scanned}</p>
                </div>
                <div className="rounded-md border border-[#cfe1d8] bg-[#f3f8f6] px-2 py-2 text-center">
                  <p className="text-[10px] font-black text-[#2f6f73]">新增</p>
                  <p className="text-base font-black text-[#2f6f73]">{syncSummary.created}</p>
                </div>
                <div className="rounded-md border border-[#f0c9c1] bg-[#fffaf5] px-2 py-2 text-center">
                  <p className="text-[10px] font-black text-[#bc5f4d]">移除</p>
                  <p className="text-base font-black text-[#bc5f4d]">{syncSummary.removed}</p>
                </div>
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[#647067]">更新 {syncSummary.updated} · 镜像同步以 notebook 物理目录为准</p>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[#8a938c]">尚未产生同步摘要</p>
          )}
          {scanStatus ? (
            <p className={`mt-2 rounded-md px-2 py-1.5 text-xs font-bold ${scanStatus.startsWith("同步失败") ? "bg-[#fce8e6] text-[#b04b4b]" : "bg-[#f3f8f6] text-[#2f6f73]"}`}>
              {scanStatus}
            </p>
          ) : null}
          <div className="mt-3 flex items-center gap-2 border-t border-[#eee8dc] pt-2 text-[11px] font-semibold text-[#8a938c]">
            <Clock3 size={13} />
            镜像同步会移除已删除的 md 来源
          </div>
        </section>
      </aside>
    </div>
  );
}

function isToday(timestamp: number | null) {
  if (!timestamp) return false;
  const date = new Date(timestamp);
  const today = new Date();
  return date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate();
}
