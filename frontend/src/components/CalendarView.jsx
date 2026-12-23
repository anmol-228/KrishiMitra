import { CalendarDays, RefreshCw, Sprout, Bell, Leaf } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getCalendarEvents } from "../services/api";

const typeStyles = {
  activity: { icon: Leaf, badge: "bg-green-100 text-green-800" },
  reminder: { icon: Bell, badge: "bg-amber-100 text-amber-800" },
  crop_cycle: { icon: Sprout, badge: "bg-emerald-100 text-emerald-800" }
};

function formatDate(value, language) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  return date.toLocaleDateString(locale, { day: "numeric", month: "short" });
}

export default function CalendarView({ labels = {}, language = "en", refreshSignal = 0 }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getCalendarEvents();
      setEvents(Array.isArray(result.events) ? result.events : []);
    } catch (apiError) {
      setError(labels.calendarLoadError || "Couldn't load crop calendar.");
    } finally {
      setLoading(false);
    }
  }, [labels]);

  useEffect(() => {
    load();
  }, [load]);

  // Reload when the parent signals a new save so the calendar stays in sync.
  useEffect(() => {
    if (refreshSignal > 0) load();
  }, [refreshSignal, load]);

  return (
    <section className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-green-950">
            <CalendarDays className="h-5 w-5 text-leaf" aria-hidden="true" /> {labels.cropCalendar || "Crop calendar"}
          </h2>
          <p className="mt-1 text-sm text-green-800">{labels.calendarPreviewHelper || "Upcoming farm work"}</p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-md border border-green-900/15 px-3 py-2 text-xs font-bold text-green-800 hover:bg-green-50 focus:outline-none focus:ring-4 focus:ring-green-100 disabled:opacity-60"
          title={labels.refresh || "Refresh"}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /> {labels.refresh || "Refresh"}
        </button>
      </div>
      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800" role="alert">
          <p className="font-bold">{error}</p>
          <p className="mt-1 text-sm">{labels.calendarRetryHelper || "Check your connection and try again."}</p>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 focus:outline-none focus:ring-4 focus:ring-red-200 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /> {labels.tryAgain || "Try again"}
          </button>
        </div>
      ) : null}
      {!error && events.length === 0 && !loading ? (
        <p className="rounded-lg border border-green-900/10 bg-green-50 p-3 text-sm font-semibold text-green-800">
          {labels.noEventsFound || "No calendar events found for this period."}
        </p>
      ) : null}
      {loading && !events.length ? (
        <p className="rounded-lg border border-green-900/10 bg-green-50 p-3 text-sm font-semibold text-green-800">
          {labels.loadingCalendar || "Loading crop calendar..."}
        </p>
      ) : null}
      <ul className="grid gap-2">
        {!error &&
          events.slice(0, 5).map((event) => {
            const style = typeStyles[event.eventType] || typeStyles.activity;
            const Icon = style.icon;
            const typeLabel = labels.eventTypes?.[event.eventType] || String(event.eventType || "").replace("_", " ");
            return (
              <li key={event.id} className="flex items-center gap-3 rounded-lg border border-green-900/10 p-3">
                <Icon className="h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-green-950">
                    {event.title}
                    {event.crop ? ` · ${event.crop}` : ""}
                  </p>
                  <p className="text-xs font-semibold text-green-700">{formatDate(event.date, language)}</p>
                </div>
                <span className={`rounded-full px-2 py-1 text-xs font-bold ${style.badge}`}>
                  {typeLabel}
                </span>
              </li>
            );
          })}
      </ul>
    </section>
  );
}
