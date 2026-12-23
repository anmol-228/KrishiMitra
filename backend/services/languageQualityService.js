const { containsForbiddenWording } = require("./farmerAnswerSanitizer");

const DEVANAGARI_RE = /[ऀ-ॿ]/;
const HYPHEN_RANGE_RE = /\b\d+(?:\.\d+)?\s*[-–—]\s*\d+(?:\.\d+)?\b/;

// English words that must appear rarely in a Hindi answer — a handful of
// crop/product names or connector slips are fine, but whole English
// sentences mean the answer isn't natural Hindi.
const LATIN_WORD_RE = /[a-zA-Z]{3,}/g;

// A crude but effective incoherence signal for small local LLMs: the same
// long word/phrase repeated back to back, or a wildly high ratio of unique
// words to total words (near-total repetition), both of which showed up in
// real garbled Hindi output during manual testing.
function looksIncoherent(text) {
  const value = String(text || "").trim();
  if (!value) return true;
  if (/(\b[ऀ-ॿa-zA-Z]{3,}\b)(\s+\1){2,}/i.test(value)) return true;
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length >= 12) {
    const unique = new Set(words.map((w) => w.toLowerCase()));
    if (unique.size / words.length < 0.4) return true;
  }
  // Small local models sometimes loop and repeat an entire sentence back to
  // back — word-level repetition checks above don't catch a full-sentence
  // repeat, so compare each sentence/clause to its neighbor directly.
  const sentences = value.split(/(?<=[.।!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 6);
  for (let i = 1; i < sentences.length; i += 1) {
    if (sentences[i] === sentences[i - 1]) return true;
  }
  return false;
}

// Checks one farmer-facing string against the responseLanguage's quality
// rules. Returns { ok, issues } — `issues` is a list of short machine-
// readable codes so tests/logs can pinpoint the failure without parsing text.
function checkAnswerQuality(text, language = "en") {
  const value = String(text || "").trim();
  const issues = [];
  if (!value) {
    issues.push("empty");
    return { ok: false, issues };
  }

  const hasDevanagari = DEVANAGARI_RE.test(value);
  if (language === "en" && hasDevanagari) issues.push("devanagari_in_english");
  if (language === "hi" && !hasDevanagari) issues.push("no_devanagari_in_hindi");
  if (language === "hinglish" && hasDevanagari) issues.push("devanagari_in_hinglish");

  if (language === "hi") {
    const latinWords = value.match(LATIN_WORD_RE) || [];
    const totalWords = value.split(/\s+/).filter(Boolean).length;
    if (totalWords > 0 && latinWords.length / totalWords > 0.35) {
      issues.push("too_much_english_in_hindi");
    }
  }

  if (HYPHEN_RANGE_RE.test(value)) issues.push("unformatted_numeric_range");
  if (containsForbiddenWording(value)) issues.push("forbidden_wording");
  if (looksIncoherent(value)) issues.push("incoherent");

  return { ok: issues.length === 0, issues };
}

module.exports = { checkAnswerQuality, looksIncoherent, DEVANAGARI_RE, HYPHEN_RANGE_RE };
