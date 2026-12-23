import { ThumbsDown, ThumbsUp } from "lucide-react";

export default function FeedbackButtons({ onFeedback, disabled, labels = {} }) {
  return (
    <section className="rounded-lg border border-green-900/10 bg-white p-4">
      <p className="mb-3 font-bold text-green-950">{labels.wasThisHelpful || "Was this helpful?"}</p>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onFeedback("helpful")}
          className="flex items-center justify-center gap-2 rounded-lg border border-green-700 px-4 py-3 font-bold text-green-800 hover:bg-green-50 disabled:opacity-60"
        >
          <ThumbsUp className="h-5 w-5" /> {labels.yes || "Yes"}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onFeedback("not_helpful")}
          className="flex items-center justify-center gap-2 rounded-lg border border-red-400 px-4 py-3 font-bold text-red-600 hover:bg-red-50 disabled:opacity-60"
        >
          <ThumbsDown className="h-5 w-5" /> {labels.no || "No"}
        </button>
      </div>
    </section>
  );
}
