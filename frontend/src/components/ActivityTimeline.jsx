import { useMemo, useState } from "react";
import { CheckCircle2, Clock3, Search } from "lucide-react";
import { localizeCrop, localizeActivity } from "../utils/entityLabels";

const FILTERS = [
  { key: "all", labelKey: "filterAll" },
  { key: "Irrigation", labelKey: "filterIrrigation" },
  { key: "Fertilizer Application", labelKey: "filterFertilizer" },
  { key: "Pesticide Spray", labelKey: "filterSpray" },
  { key: "Sowing", labelKey: "filterSowing" },
  { key: "Harvesting", labelKey: "filterHarvest" }
];

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// Groups rows under "Today" / "Yesterday" / a plain date heading — a farmer
// scanning their records cares about "when" at a glance more than a flat list.
function groupByDay(items, language, labels) {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const groups = [];
  const indexByKey = new Map();
  for (const item of items) {
    const date = item.rawDate ? new Date(item.rawDate) : null;
    let key = labels.recentActivity || "Recent";
    if (date && !Number.isNaN(date.getTime())) {
      if (isSameDay(date, now)) key = labels.today || "Today";
      else if (isSameDay(date, yesterday)) key = labels.yesterday || "Yesterday";
      else key = date.toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
    }
    if (!indexByKey.has(key)) {
      indexByKey.set(key, groups.length);
      groups.push({ key, items: [] });
    }
    groups[indexByKey.get(key)].items.push(item);
  }
  return groups;
}

export default function ActivityTimeline({ items = [], title = "Recent activity", labels = {}, language = "en" }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.activity !== filter) return false;
      if (!query) return true;
      const haystack = [item.crop, item.activity, localizeCrop(item.crop, language), localizeActivity(item.activity, language)]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [items, filter, search, language]);

  const groups = useMemo(() => groupByDay(filtered, language, labels), [filtered, language, labels]);

  return (
    <section className="rounded-lg border border-green-900/10 bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 font-bold text-green-950">
        <Clock3 className="h-5 w-5 text-leaf" aria-hidden="true" /> {title}
      </h2>

      <div className="mb-3 flex items-center gap-2 rounded-lg border border-green-900/15 bg-green-50/60 px-3 py-2">
        <Search className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={labels.searchRecordsPlaceholder || "Search crop or activity"}
          className="w-full bg-transparent text-sm text-green-950 outline-none placeholder:text-green-900/45"
        />
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {FILTERS.map(({ key, labelKey }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              filter === key ? "bg-green-700 text-white" : "border border-green-900/15 bg-white text-green-900"
            }`}
          >
            {labels[labelKey] || key}
          </button>
        ))}
      </div>

      {groups.length ? (
        <div className="grid gap-3">
          {groups.map((group) => (
            <div key={group.key}>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-green-700">{group.key}</p>
              <div className="grid gap-2">
                {group.items.map((item, index) => (
                  <div
                    key={`${item.activity}-${item.crop}-${index}`}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-lg border border-green-900/10 p-3"
                  >
                    <span className={`h-3 w-3 rounded-full ${index === 0 ? "bg-leaf" : "bg-green-900/30"}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-green-950">
                        {localizeCrop(item.crop, language)} {localizeActivity(item.activity, language)}
                      </p>
                      <p className="text-sm text-green-800">{[item.date, item.field].filter(Boolean).join(" · ")}</p>
                    </div>
                    {item.saved ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-green-100 px-2 py-1 text-xs font-bold text-green-800">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {labels.saved || "Saved"}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-green-900/10 bg-green-50 p-3 text-sm font-semibold text-green-800">
          {labels.noFarmWorkYet || "No matching farm work found."}
        </p>
      )}
    </section>
  );
}
