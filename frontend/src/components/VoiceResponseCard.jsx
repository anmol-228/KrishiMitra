import { CheckCircle2, MessageCircleQuestion, BookOpen, HelpCircle } from "lucide-react";

// Card style/icon changes with the backend's actionType so a query or
// knowledge answer never looks like a "Saved" success card:
//   save    -> green, checkmark  (a record was actually written)
//   query   -> blue, list icon   (reminders/history — nothing new saved)
//   answer  -> amber, book icon  (knowledge answer — nothing saved)
//   unknown -> neutral, "?" icon (not understood / out of scope)
const VARIANT_STYLES = {
  save: { section: "border-green-200 bg-green-50", badge: "bg-green-700", Icon: CheckCircle2, title: "text-green-950" },
  query: { section: "border-blue-200 bg-blue-50", badge: "bg-blue-700", Icon: MessageCircleQuestion, title: "text-blue-950" },
  answer: { section: "border-amber-200 bg-amber-50", badge: "bg-amber-700", Icon: BookOpen, title: "text-amber-950" },
  unknown: { section: "border-gray-300 bg-gray-50", badge: "bg-gray-600", Icon: HelpCircle, title: "text-gray-900" }
};

export default function VoiceResponseCard({ response, title = "Save status", meta = "", actionLabel = "", onAction, variant = "save" }) {
  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.save;
  const { Icon } = style;
  return (
    <section className={`rounded-lg border p-4 shadow-sm ${style.section}`} role="status" aria-live="polite">
      <div className="flex items-start gap-3">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-white ${style.badge}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`font-bold ${style.title}`}>{title}</h2>
          <p className={`mt-1 whitespace-pre-line text-lg font-bold leading-7 ${style.title}`}>{response || "..."}</p>
          {meta ? <p className="mt-1 text-sm text-green-800">{meta}</p> : null}
          {actionLabel && onAction ? (
            <button
              type="button"
              onClick={onAction}
              className="mt-3 min-h-11 rounded-md border border-green-700 bg-white px-4 py-2 text-sm font-bold text-green-800 hover:bg-green-100 focus:outline-none focus:ring-4 focus:ring-green-200"
            >
              {actionLabel}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
