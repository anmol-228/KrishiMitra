import { Loader2, Mic2, Pencil, Save, Send } from "lucide-react";

export default function TranscriptCard({
  text,
  title = "What we heard",
  helper = "Check once before saving.",
  saveLabel = "Save activity",
  savedLabel = "Saved",
  editLabel = "Edit",
  tryAgainLabel = "",
  disabled = false,
  status = "review",
  onChange,
  onSave,
  onTryAgain
}) {
  const processing = status === "processing";
  const saved = status === "done";

  return (
    <section className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-green-950">
            <Mic2 className="h-5 w-5 text-leaf" aria-hidden="true" /> {title}
          </h2>
          <p className="mt-1 text-sm text-green-800">{helper}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md bg-green-50 px-2.5 py-1 text-xs font-bold text-green-800">
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> {saved ? savedLabel : editLabel}
        </span>
      </div>
      <textarea
        value={text}
        onChange={(event) => onChange?.(event.target.value)}
        rows={4}
        disabled={processing || saved}
        className="min-h-28 w-full resize-y rounded-lg border border-green-900/15 bg-white px-3 py-3 text-base leading-7 text-green-950 outline-none focus:border-leaf focus:ring-4 focus:ring-green-100 disabled:bg-green-50 disabled:text-green-900"
      />
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
        <button
          type="button"
          onClick={() => onSave?.(text)}
          disabled={disabled || processing || saved || !String(text || "").trim()}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--km-primary)] px-4 py-3 font-bold text-white hover:bg-green-800 focus:outline-none focus:ring-4 focus:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {processing ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : saved ? <Save className="h-5 w-5" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
          {saved ? savedLabel : saveLabel}
        </button>
        {onTryAgain && !saved ? (
          <button
            type="button"
            onClick={onTryAgain}
            disabled={disabled || processing}
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-green-700 bg-white px-4 py-3 font-bold text-green-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {tryAgainLabel}
          </button>
        ) : null}
      </div>
    </section>
  );
}
