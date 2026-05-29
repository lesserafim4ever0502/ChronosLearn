import { Keyboard, RotateCcw } from "lucide-react";
import { calculateCardFsrs } from "../utils/tauriBridge";

const sampleCard = {
  front: "TCP 和 UDP 的核心区别是什么？",
  back: "TCP 是面向连接的可靠传输，UDP 是无连接的尽力而为传输。",
};

export default function CardReviewSession() {
  const rate = async (rating: number) => {
    await calculateCardFsrs({
      stability: 1,
      difficulty: 4,
      rating,
      reps: 0,
      lapses: 0,
      last_review: null,
    });
  };

  return (
    <div className="grid min-h-0 flex-1 place-items-center p-5">
      <section className="w-full max-w-2xl rounded-lg border border-[#d9d2c3] bg-[#fffdf9] p-6">
        <div className="mb-5 flex items-center justify-between text-sm text-[#647067]">
          <span>FSRS Review</span>
          <span className="inline-flex items-center gap-2">
            <Keyboard size={15} />
            1 / 2 / 3 / 4
          </span>
        </div>

        <h2 className="text-2xl font-semibold leading-tight">{sampleCard.front}</h2>
        <div className="mt-6 rounded-md border border-[#d9d2c3] bg-[#f8f5ee] p-4 text-[#435047]">
          {sampleCard.back}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-4">
          {[
            ["Again", 1],
            ["Hard", 2],
            ["Good", 3],
            ["Easy", 4],
          ].map(([label, rating]) => (
            <button
              className="rounded-md border border-[#cfc7b6] bg-white px-3 py-2 text-sm hover:bg-[#eee8dc]"
              key={label}
              onClick={() => void rate(Number(rating))}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        <button
          className="mt-5 inline-flex items-center gap-2 text-sm text-[#647067]"
          type="button"
        >
          <RotateCcw size={15} />
          下一张由 Rust FSRS 命令计算。
        </button>
      </section>
    </div>
  );
}
