// Deterministic, safe intent inference from extracted entities.
//
// Used only as a recovery step: when the ML/keyword classifier returns "unknown"
// or a low-confidence result but the entity extractor found clear structure, we
// route the command to the obvious intent instead of dropping it. Order matters
// (most specific first). Returns null when nothing is confidently inferable.

const REMINDER_RE = /\b(remind|reminder|yaad|dena hai|deni hai|karna hai|lena hai)\b|याद|दिलाना/i;
const QUESTION_RE = /\b(why|what|how|which|kyu|kyun|kaise|kaisi|kaun|kaunsi|kya|batao|bataye|bata do)\b|क्यों|कैसे|कौन|क्या/i;
const HISTORY_RE = /\b(history|diary|show|dikhao|record|records|activities|last|pichhle|purane)\b|दिखाओ|इतिहास|रिकॉर्ड/i;

function hasCrop(entities) {
  return Boolean((entities.crops && entities.crops.length) || entities.crop);
}

function inferIntentFromEntities(entities = {}, text = "") {
  if (!hasCrop(entities)) return null;

  const activity = entities.activity;
  const symptom = entities.symptom || entities.disease || entities.pest;
  const hasReminder = REMINDER_RE.test(text) || Boolean(entities.reminderDate);
  const isQuestion = QUESTION_RE.test(text);
  const wantsHistory = HISTORY_RE.test(text);

  // Reminder phrasing wins over a bare activity ("kal tomato ko paani dena hai").
  if (hasReminder && (activity || entities.reminderDate)) return "reminder_create";
  // An explicit question about a crop seeks knowledge, even if a symptom word is
  // present ("patte peele kyu hain" = "why are the leaves yellow").
  if (isQuestion) return "knowledge_query";
  // Visible problem on a crop reported as a statement.
  if (symptom) return "crop_health_log";
  // Sowing/planting/transplanting is a crop-cycle event ("aalu ugae", "tamatar lagaya").
  if (activity === "Sowing" || activity === "Transplanting" || entities.growthStage) return "crop_cycle_log";
  // Asking to see past records.
  if (wantsHistory && !activity) return "history_query";
  // A crop plus a concrete farm activity = a logged activity.
  if (activity) return "activity_log";
  return null;
}

module.exports = { inferIntentFromEntities };
