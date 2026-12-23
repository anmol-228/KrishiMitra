const { isHistoryQueryText } = require("./historyQueryDetector");

// Generic greetings/chit-chat ("hello how are you") must stay unknown, not
// knowledge_query — a bare "how"/"what" with no farm content is not a crop
// question just because it is phrased as a question.
const CHITCHAT_RE =
  /^\s*(hi|hello|hey|hola)\b|how are you|what'?s up|good (morning|afternoon|evening|night)|thank(s| you)?\b|namaste|kaise ho\b|kaisa hai\b|kya haal/i;

const patterns = [
  // Word-boundary on "remind" so "reminders" (a query, not a command to
  // create one) isn't swallowed by this pattern first.
  ["reminder_create", [/\bremind\b/i, /yaad/i, /याद/i, /tomorrow/i, /after \d+ days/i, /दिन बाद/i, /\bdena hai\b/i, /\bdeni hai\b/i, /\bkarna hai\b/i, /\blena hai\b/i, /दिलाना/i]],
  ["reminder_query", [/reminders/i, /रिमाइंडर/i]],
  // History / previous-record self-report queries ("मैंने सिंचाई कब किया था",
  // "show my previous work") must be caught before the knowledge_query
  // patterns below, since both can contain "कब"/"when"/"kab". A bare timing
  // question with no self-report marker ("गेहूं कब बोयें") is NOT history —
  // see historyQueryDetector.js for the exact distinction.
  ["history_query", [(text) => isHistoryQueryText(text)]],
  // Explicit questions seek knowledge even when a symptom word is present
  // (e.g. "tomato leaves peele kyu hain" = "why are they yellow"). A bare
  // "ugae"/"ugaye" is NOT a question — that is sowing (handled below).
  // Strong interrogatives only — soft advice words (control/manage/fix) are
  // resolved later with activity-awareness so logged actions are not misrouted.
  // Note: "कब"/"when"/"kab" are intentionally NOT here — they are history
  // markers, handled by the history_query pattern above.
  ["knowledge_query", [/\bwhy\b/i, /\bhow\b/i, /recommend/i, /\bsuggest/i, /kyu/i, /kyun/i, /kaise/i, /kaisi/i, /kya kare/i, /क्यों/i, /कैसे/i, /क्या करें/i, /इलाज/i, /उपाय/i, /समाधान/i, /सलाह/i, /सुझाव/i]],
  ["crop_cycle_log", [/\bsowed\b/i, /\bsowing\b/i, /\bplanted\b/i, /\btransplanted\b/i, /ugae/i, /ugaye/i, /ugaya/i, /ugana/i, /boya/i, /lagaya/i, /बोया/i, /लगाया/i, /उगाया/i, /बुवाई/i, /रोपाई/i]],
  ["crop_health_log", [/yellow/i, /peele/i, /पीले/i, /insect/i, /keede/i, /कीड़े/i, /wilting/i, /spots/i, /धब्बे/i]],
  ["knowledge_query", [/why/i, /what/i, /how/i, /kyu/i, /kyun/i, /kaise/i, /kaisi/i, /kaunsi/i, /ugaye/i, /ugana/i, /ugaane/i, /kheti/i, /kya kare/i, /क्यों/i, /कौन/i, /कैसे/i, /उगा/i, /खेती/i, /क्या करें/i]],
  ["crop_cycle_query", [/active crops/i, /growing/i, /stage/i, /kaunsi crop/i, /चालू/i, /अवस्था/i]],
  ["crop_cycle_log", [/sowed/i, /started/i, /planted/i, /flowering/i, /boya/i, /बोया/i, /फूल/i, /start/i]],
  ["activity_log", [/irrigat/i, /watered/i, /applied/i, /spray/i, /weed/i, /harvest/i, /paani/i, /khaad/i, /पानी/i, /खाद/i, /छिड़क/i, /कटाई/i]]
];

function classifyFallback(text = "") {
  if (CHITCHAT_RE.test(text)) {
    return { intent: "unknown", confidence: 0.4, modelName: "keyword_baseline", fallbackUsed: true };
  }
  for (const [intent, regexes] of patterns) {
    if (regexes.some((regex) => (typeof regex === "function" ? regex(text) : regex.test(text)))) {
      return { intent, confidence: 0.55, modelName: "keyword_baseline", fallbackUsed: true };
    }
  }
  return { intent: "unknown", confidence: 0.4, modelName: "keyword_baseline", fallbackUsed: true };
}

module.exports = { classifyFallback };
