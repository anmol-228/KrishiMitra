const { inferIntentFromEntities } = require("./intentRouter");
const { isHistoryQueryText } = require("./historyQueryDetector");

// Centralized intent resolution with a deterministic priority order applied AFTER
// ML prediction + entity extraction:
//   1. History / previous-record question override (beats knowledge and beats
//      a confident ML/keyword result) — "मैंने सिंचाई कब किया था" must never
//      reach the knowledge base just because it contains "कब"/"when".
//   2. Knowledge question override (question word + crop) — beats health logging
//   3..7. Entity-based routing (reminder / activity / crop-cycle / health / history)
//   8. ML/keyword result   9. unknown
// Returns { intent, intentSource, confidence, reason }.

// Strong interrogatives always indicate a question.
const STRONG_QUESTION_RE =
  /\b(how|why|what should|what to do|which|when|recommend|recommendation|suggest|suggestion|kaise|kyu|kyun|kya kare|kya karu)\b|कैसे|क्यों|क्या करें|क्या करूँ|कब|इलाज|उपाय|समाधान|सलाह|सुझाव/i;
// Soft advice words ("management", "control", "fix") indicate a question only when
// the user did NOT also log a concrete activity ("sprayed to control pests" stays
// an activity; "pest control in wheat" is a question).
const SOFT_QUESTION_RE = /control|manage|treat|cure|remedy|solution|\bfix\b|प्रबंधन|नियंत्रण/i;

function isQuestionText(text, entities) {
  if (STRONG_QUESTION_RE.test(text)) return true;
  return SOFT_QUESTION_RE.test(text) && !entities.activity;
}

// Out-of-scope topics the project deliberately does NOT support (finance, market
// price, loans). These must be rejected (unknown), never answered as knowledge.
const OUT_OF_SCOPE_RE =
  /\b(price|prices|mandi|bhav|bhaav|market price|market rate|msp|loan|loans|credit|subsidy|profit|income|kamai|sell|selling|buy price|daam|keemat|kimat)\b|मंडी|भाव|कीमत|दाम|लोन|कर्ज|कर्ज़|बाज़ार|बाजार|सब्सिडी|एमएसपी|मुनाफ़ा|मुनाफा/i;

const GENERIC_CHITCHAT_RE =
  /\b(hello|hi|hey|how are you|who are you|what are you|good morning|good evening|thanks|thank you)\b|नमस्ते|हैलो|कैसे हो|कैसी हो/i;

function hasCrop(entities) {
  return Boolean((entities.crops && entities.crops.length) || entities.crop);
}

function hasFarmAnchor(entities) {
  return Boolean(
    hasCrop(entities) ||
      entities.activity ||
      entities.inputUsed ||
      entities.growthStage ||
      entities.symptom ||
      entities.disease ||
      entities.pest ||
      entities.fieldName ||
      entities.plot
  );
}

function resolveIntentWithFallback({ text = "", mlIntent = "unknown", confidence = 0, entities = {} }) {
  const isQuestion = isQuestionText(text, entities);

  // 0. Out-of-scope guard: finance/market/loan topics are not supported and must
  // never be answered (even if a crop is mentioned, e.g. "mandi price of tomato").
  if (OUT_OF_SCOPE_RE.test(text)) {
    return { intent: "unknown", intentSource: "out_of_scope", confidence: 0.4, reason: "finance_or_market_out_of_scope" };
  }

  if (!hasFarmAnchor(entities) && GENERIC_CHITCHAT_RE.test(text)) {
    return { intent: "unknown", intentSource: "generic_chitchat", confidence: 0.4, reason: "no_farm_anchor" };
  }

  // 1. History / previous-record question override (beats knowledge and beats
  // a confident ML/keyword result). "मैंने सिंचाई कब किया था" contains "कब"
  // ("when") and must never be answered from the knowledge base just because
  // "कब"/"when" also appears in question phrasing — it is a memory lookup.
  // Reminder text ("रिमाइंडर दिखाओ") is excluded here since "दिखाओ" ("show")
  // would otherwise hijack a reminder query; reminders already route
  // correctly via the ML/keyword path below and keep that priority (#1 in the
  // product priority order, history is #2).
  const isReminderText = /\breminder|remind\b/i.test(text) || /रिमाइंडर|याद दिला/.test(text);
  if (!isReminderText && isHistoryQueryText(text)) {
    return {
      intent: "history_query",
      intentSource: "history_query_override",
      confidence: Math.max(confidence, 0.6),
      reason: "history_self_report_or_keyword"
    };
  }

  // 2. Knowledge question override.
  if (hasCrop(entities) && isQuestion) {
    return {
      intent: "knowledge_query",
      intentSource: "question_entity_fallback",
      confidence: Math.max(confidence, 0.6),
      reason: "question_word_with_crop"
    };
  }

  // Sowing/transplanting is always a crop-cycle event, regardless of
  // classifier confidence, so the same real-world action routes the same way
  // in every language ("I planted potato today" and "Aaj Aalu ugae" must both
  // land on crop_cycle_log, not one going to activity_log because the English
  // classifier happened to be confident about the more generic "activity_log").
  if (hasCrop(entities) && (entities.activity === "Sowing" || entities.activity === "Transplanting")) {
    return {
      intent: "crop_cycle_log",
      intentSource: "entity_rule_priority",
      confidence: Math.max(confidence, 0.6),
      reason: "sowing_or_transplanting_activity"
    };
  }

  const lowConfidence = mlIntent === "unknown" || (typeof confidence === "number" && confidence < 0.5);

  // Trust a confident, non-unknown ML/keyword result.
  if (!lowConfidence) {
    return { intent: mlIntent, intentSource: "ml_model", confidence, reason: "ml_confident" };
  }

  // 2-6. Entity-based deterministic routing.
  const inferred = inferIntentFromEntities(entities, text);
  if (inferred) {
    return {
      intent: inferred,
      intentSource: "entity_rule_fallback",
      confidence: Math.max(confidence, 0.55),
      reason: "entity_rule"
    };
  }

  // 7. Keep a keyword result if it found something.
  if (mlIntent && mlIntent !== "unknown") {
    return { intent: mlIntent, intentSource: "keyword_fallback", confidence, reason: "keyword_match" };
  }

  // 8. Nothing confident.
  return { intent: "unknown", intentSource: "none", confidence, reason: "no_signal" };
}

module.exports = { resolveIntentWithFallback, isQuestionText, OUT_OF_SCOPE_RE };
