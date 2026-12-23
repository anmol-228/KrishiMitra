// Detects "when did I do X" / "show my past work" self-report queries so they
// route to history_query and never to knowledge_query, regardless of whether
// a crop was mentioned. Shared by intentFallbackService (top-level override,
// runs before any ML/keyword trust decision) and fallbackIntentService (the
// keyword classifier itself).
//
// A bare "कब"/"kab"/"when" is NOT enough on its own — "गेहूं कब बोयें" ("when
// should I sow wheat") is a genuine timing knowledge question, not a record
// lookup. Self-report is required: a history query either names a
// history/record keyword directly, or pairs कब/kab/when with a past-tense
// marker (था/थी/थे, tha/thi/the) or an explicit "did I" / "मैंने".

const HISTORY_KEYWORD_RE =
  /\b(history|diary|records?|previous|last)\b|इतिहास|रिकॉर्ड|पिछल|purane|pichle|आखिरी|\bdikhao\b|दिखाओ/i;

const SELF_PAST_TENSE_RE =
  /कब[^?]*(था|थी|थे)|(था|थी|थे)[^?]*कब|\bkab\b[^?]*\b(tha|thi|the)\b|\b(tha|thi|the)\b[^?]*\bkab\b|\bdid i\b|\bwhen did i\b|काम किया|क्या किया|kaam kiya|kya kiya/i;

function isHistoryQueryText(text = "") {
  const value = String(text || "");
  return HISTORY_KEYWORD_RE.test(value) || SELF_PAST_TENSE_RE.test(value);
}

module.exports = { isHistoryQueryText };
