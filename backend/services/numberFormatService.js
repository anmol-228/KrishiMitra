// Normalizes awkward hyphenated numeric ranges ("50-60", "2-3") into natural
// spoken-language ranges for farmer-facing text: "50 se 60"-style Hindi/
// Hinglish/English words. Farmer-facing text should never contain dates/IDs/
// URLs/file paths/version numbers, but this stays careful not to touch them
// anyway so it is safe to reuse on any text.

const RANGE_WORD = { en: "to", hi: "से", hinglish: "se" };

// ISO dates (2026-07-01), DD-MM-YYYY / D-M-YYYY, URLs, and file paths are
// protected from range formatting by temporarily swapping them for an ASCII
// marker token that would never plausibly occur in generated farmer text
// (unlike a bare " 3 " marker, which could collide with an unrelated number
// already present in the string).
const PROTECT_PATTERNS = [
  /\b\d{4}-\d{1,2}-\d{1,2}\b/g, // 2026-07-01
  /\b\d{1,2}-\d{1,2}-\d{4}\b/g, // 01-07-2026
  /https?:\/\/\S+/gi,
  /\b[\w.-]+\/[\w./-]+\b/g, // file paths containing a slash
  /\bv?\d+\.\d+(\.\d+)?(-\d+)?\b/gi // version numbers like 1.2.3 or v2.1-3
];

// Matches a bare numeric range: two integers (optionally decimal) joined by
// a hyphen/en dash/em dash, with optional surrounding spaces. Word-boundary
// on both ends so it never partially matches inside a protected token.
const RANGE_RE = /\b(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)\b/g;

const MARKER_PREFIX = "KMRANGEPLACEHOLDER";
const markerFor = (index) => `${MARKER_PREFIX}${index}ENDPLACEHOLDER`;
const MARKER_RE = new RegExp(`${MARKER_PREFIX}(\\d+)ENDPLACEHOLDER`, "g");

function formatNumericRanges(text, language = "en") {
  const value = String(text || "");
  if (!value) return value;
  const word = RANGE_WORD[language] || RANGE_WORD.en;

  const placeholders = [];
  let protectedText = value;
  for (const pattern of PROTECT_PATTERNS) {
    protectedText = protectedText.replace(pattern, (match) => {
      const token = markerFor(placeholders.length);
      placeholders.push(match);
      return token;
    });
  }

  const rangedText = protectedText.replace(RANGE_RE, (_, a, b) => `${a} ${word} ${b}`);

  return rangedText.replace(MARKER_RE, (_, index) => placeholders[Number(index)]);
}

module.exports = { formatNumericRanges };
