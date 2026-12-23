const { listActivities } = require("./activityService");
const { localizeCrop, localizeActivity } = require("./entityLabelService");
const { formatDate } = require("../utils/dateFormatter");

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function daysBetween(date, now) {
  return (now - date) / (1000 * 60 * 60 * 24);
}

// "today"/"yesterday" narrow to a calendar day; "this week"/"last week" widen
// to a rolling window. Any other/absent dateReference ("recent", "last",
// unset) leaves the set untouched — the sort+slice below already surfaces
// the most recent entries first.
function applyTemporalFilter(activities, dateReference) {
  if (!dateReference) return activities;
  const now = new Date();
  if (dateReference === "today") {
    return activities.filter((item) => isSameDay(new Date(item.date || item.createdAt), now));
  }
  if (dateReference === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return activities.filter((item) => isSameDay(new Date(item.date || item.createdAt), y));
  }
  if (dateReference === "this week") {
    return activities.filter((item) => daysBetween(new Date(item.date || item.createdAt), now) <= 7);
  }
  if (dateReference === "last week") {
    return activities.filter((item) => {
      const diff = daysBetween(new Date(item.date || item.createdAt), now);
      return diff > 7 && diff <= 14;
    });
  }
  return activities;
}

async function getHistory(entities) {
  const query = {};
  // Always scope when a userId was supplied, including "" (the anonymous
  // scope) — an empty id must not widen the lookup to every user's records.
  if (typeof entities.userId === "string") query.userId = entities.userId;
  if (entities.crop) query.crop = entities.crop;
  if (entities.fieldNumber) query.fieldNumber = entities.fieldNumber;
  const activities = await listActivities(query);
  let filtered = entities.activity ? activities.filter((item) => item.activity === entities.activity) : activities;
  filtered = applyTemporalFilter(filtered, entities.dateReference);
  return filtered.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt)).slice(0, 20);
}

// A record from today reads better as a time ("आज 11:49 am") than a date; an
// older record reads better as a date ("7 जुलाई 2026") — mirrors how a farmer
// would naturally describe "when".
function formatWhen(value, language) {
  const date = new Date(value);
  const now = new Date();
  if (isSameDay(date, now)) {
    const time = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", { hour: "numeric", minute: "2-digit" }).format(date);
    // English bakes its own preposition in ("today at ...") since the
    // templates use "at"/"on" differently for a time-of-day vs a full date;
    // Hindi/Hinglish templates add a uniform "को"/"ko" suffix themselves.
    if (language === "en") return `today at ${time}`;
    const todayWord = language === "hi" ? "आज" : "aaj";
    return `${todayWord} ${time}`;
  }
  const formatted = formatDate(date, language === "hi" ? "hi-IN" : "en-IN");
  return language === "en" ? `on ${formatted}` : formatted;
}

function describeLine(item, language, { showCrop = true, showActivity = true } = {}) {
  const parts = [];
  if (showCrop && item.crop) parts.push(localizeCrop(item.crop, language));
  if (showActivity && item.activity) parts.push(localizeActivity(item.activity, language));
  const field = item.fieldName || item.plot;
  if (field) parts.push(field);
  parts.push(formatWhen(item.date || item.createdAt, language));
  // "·" (not "—") on purpose: an em/en dash right before a day-of-month digit
  // (e.g. "Field 1 — 7 Jul") reads as a numeric range to the sanitizer's range
  // formatter and gets rewritten into "Field 1 to 7 Jul".
  return parts.join(" · ");
}

// Numbered, farmer-readable list ("1. Field One — 7 Jul 2026") — never dumps
// raw IDs/JSON. `showCrop`/`showActivity` are turned off when the field was
// already asked for in the query, so the line does not repeat it uselessly.
function formatHistoryList(records, language, options) {
  return records
    .slice(0, 5)
    .map((item, index) => `${index + 1}. ${describeLine(item, language, options)}`)
    .join("\n");
}

// Builds the "no record of X found" subject phrase from whatever the farmer
// actually asked about (crop and/or activity), correctly localized.
function buildHistorySubject({ crop, activity }, language) {
  const localizedCrop = crop ? localizeCrop(crop, language) : "";
  const localizedActivity = activity ? localizeActivity(activity, language) : "";
  if (localizedCrop && localizedActivity) {
    if (language === "hi") return `${localizedCrop} में ${localizedActivity}`;
    if (language === "hinglish") return `${localizedCrop} mein ${localizedActivity}`;
    return `${localizedCrop} ${localizedActivity}`;
  }
  if (localizedActivity) return localizedActivity;
  if (localizedCrop) {
    if (language === "hi") return `${localizedCrop} की गतिविधि`;
    if (language === "hinglish") return `${localizedCrop} ki activity`;
    return `${localizedCrop} activity`;
  }
  return language === "hi" ? "इस गतिविधि" : language === "hinglish" ? "is activity" : "this activity";
}

module.exports = { getHistory, formatHistoryList, formatWhen, buildHistorySubject };
