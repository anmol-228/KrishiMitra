const { formatNumericRanges } = require("./numberFormatService");

// Strips internal/technical wording from farmer-facing answer text (Ollama
// output and the synthetic KB dataset's own generic boilerplate both leak
// this) and normalizes numeric ranges. Must run on every farmer-facing field
// (userMessage/mainAnswer/extraInfo/caution) before a response leaves the
// backend. Never applied to developer-only fields (raw payload, retrieval
// internals) — those are allowed to say "record"/"database"/etc.

// Ordered so longer/more specific phrases are replaced before shorter ones
// that could match inside them.
const EN_REPLACEMENTS = [
  // Longer, more specific phrases must be replaced before the generic
  // "record"/"records" catch-alls below, or the catch-alls fire first and
  // leave a grammatically broken sentence fragment behind.
  [/\bfollow(ed)?\s+the\s+recommendations?\s+provided\s+in\s+Record\s*\d+\s+and\s+other\s+relevant\s+records?\b/gi, "here is what you can do"],
  [/\bfollow the preventive measures mentioned in the records?\b/gi, "use these preventive steps"],
  [/\bpreventive measures mentioned in the records?\b/gi, "these preventive steps"],
  [/\bmentioned in the records?\b/gi, ""],
  [/\bas mentioned in (the )?records?\b/gi, ""],
  [/\baccording to the records?\b/gi, "based on local crop knowledge"],
  [/\bas per (the )?records?\b/gi, "based on local crop knowledge"],
  [/\brecords? suggests?\b/gi, "guidance suggests"],
  [/\brecords? says?\b/gi, "guidance says"],
  [/\bretrieved records?\b/gi, "local crop knowledge"],
  [/\bsource records?\b/gi, "local guidance"],
  [/\bknowledge[- ]base records?\b/gi, "local crop knowledge"],
  [/\bKB records?\b/g, "local crop knowledge"],
  [/\bdatabase records?\b/gi, "local guidance"],
  [/\bdatabase rows?\b/gi, "local guidance"],
  [/\buse this as a field note,? not as a final diagnosis\.?/gi, "confirm with a local expert before treating it as final."],
  [/\brecord crop, plot, date,? and visible severity for review\.?/gi, "note down the crop, date, and how bad it looks."],
  [/\bkeep (detailed |plot-wise )?records?( of[^.]*)?\.?/gi, "keep simple notes of what you see."],
  [/\bprovided in Record \d+ and other relevant records\b/gi, "for this situation"],
  [/\b(in|from|of|for) (the )?given data\b/gi, ""],
  [/\s*\(record\s*\d+\)/gi, ""],
  [/\brecord (number|no\.?|id)\s*\d*/gi, ""],
  [/\brecord\s*\d+/gi, ""],
  [/\bvector score\b/gi, ""],
  [/\bsemantic score\b/gi, ""],
  [/\bretrieval score\b/gi, ""],
  [/\btop-?k\b/gi, ""],
  [/\bembedding(s)?\b/gi, ""],
  [/\bretrieved\b/gi, ""],
  [/\bmodel confidence\b/gi, ""],
  [/\bconfidence\s*[:=]\s*\d+(\.\d+)?\b/gi, ""],
  [/\bJSON\b/g, ""],
  [/\bdatabase\b/gi, "local guidance"],
  [/\brecords?\b/gi, "guidance"]
];

const HI_REPLACEMENTS = [
  [/रिकॉर्ड (नंबर|संख्या)\s*\d*/g, ""],
  [/स्रोत रिकॉर्ड/g, "स्थानीय जानकारी"],
  [/रिकॉर्ड में दिए गए/g, ""],
  [/रिकॉर्ड के अनुसार/g, "स्थानीय कृषि जानकारी के अनुसार"],
  [/डेटाबेस रिकॉर्ड/g, "स्थानीय जानकारी"],
  [/नॉलेज ?बेस रिकॉर्ड/g, "स्थानीय कृषि जानकारी"],
  [/केबी रिकॉर्ड/g, "स्थानीय कृषि जानकारी"],
  [/रिकॉर्ड देखें/g, "स्थानीय जानकारी देखें"],
  [/रिकॉर्ड का पालन करें/g, "इन उपायों का पालन करें"],
  [/डेटाबेस/g, "स्थानीय जानकारी"],
  [/नॉलेज ?बेस/g, "स्थानीय कृषि जानकारी"],
  [/रिकॉर्ड/g, "जानकारी"]
];

const HINGLISH_REPLACEMENTS = [
  [/\bTomato\b/g, "Tamatar"],
  [/\bPotato\b/g, "Aalu"],
  [/\bMango\b/g, "Aam"],
  [/\brecords? mein\b/gi, "guidance mein"],
  [/\bsource record\b/gi, "local guidance"],
  [/\brecord number\b/gi, ""],
  [/\bdatabase record\b/gi, "local guidance"],
  [/\bKB record\b/g, "local guidance"],
  [/\btop-?k\b/gi, ""],
  [/\bembedding(s)?\b/gi, ""],
  [/\bretrieved\b/gi, ""],
  [/\bmentioned in records?\b/gi, ""],
  [/\bkeep (plot-wise )?records?( of[^.]*)?\.?/gi, "simple notes rakhein"],
  [/\bdatabase\b/gi, "local guidance"],
  [/\brecords?\b/gi, "guidance"]
];

function applyReplacements(text, replacements) {
  let out = text;
  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

function collapseWhitespace(text) {
  return text
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([.,।])/g, "$1")
    // Any run of 2+ sentence-ending/comma punctuation (".,", ",.", "..", etc.,
    // left behind when a clause is stripped out) collapses to the last mark.
    .replace(/[.,।]{2,}/g, (match) => match.slice(-1))
    .replace(/\n{2,}/g, "\n")
    .trim();
}

// Some replacements delete a leading clause, leaving a sentence that starts
// mid-lowercase after a period (e.g. "...severe. keep simple notes..."). Only
// touches Latin-script text (Devanagari has no case) so it's safe for hi too.
function fixSentenceCasing(text) {
  return text.replace(/(^|[.!?]\s+)([a-z])/g, (_, lead, letter) => lead + letter.toUpperCase());
}

// Cleans one farmer-facing string. `language` picks the replacement set;
// numeric ranges are always normalized regardless of language since digits
// read the same everywhere.
function sanitizeFarmerText(text, language = "en") {
  const value = String(text || "");
  if (!value.trim()) return value;
  let out = value;
  if (language === "hi") out = applyReplacements(out, HI_REPLACEMENTS);
  else if (language === "hinglish") out = applyReplacements(out, HINGLISH_REPLACEMENTS);
  else out = applyReplacements(out, EN_REPLACEMENTS);
  out = formatNumericRanges(out, language);
  out = collapseWhitespace(out);
  out = fixSentenceCasing(out);
  return out;
}

// Applies sanitizeFarmerText to every known farmer-facing field on an answer
// object (mainAnswer/extraInfo/caution) and returns a new object — never
// mutates developer-only fields like sourcesUsed/retrieval/answerMode.
function sanitizeFarmerAnswer(answer, language = "en") {
  if (!answer || typeof answer !== "object") return answer;
  const next = { ...answer };
  if (typeof next.mainAnswer === "string") next.mainAnswer = sanitizeFarmerText(next.mainAnswer, language);
  if (typeof next.extraInfo === "string") next.extraInfo = sanitizeFarmerText(next.extraInfo, language);
  if (typeof next.caution === "string") next.caution = sanitizeFarmerText(next.caution, language);
  return next;
}

// Quick check used by tests/validators: does this text still contain
// forbidden internal wording after sanitization (a bug, not expected)?
const FORBIDDEN_PATTERNS = [
  /\brecords?\b/i,
  /\bsource record\b/i,
  /\brecord number\b/i,
  /\bdatabase\b/i,
  /\bretrieved\b/i,
  /\btop-?k\b/i,
  /\bembedding(s)?\b/i,
  /\bsemantic score\b/i,
  /\bconfidence\s*[:=]\s*\d/i,
  /\bknowledge[- ]base record\b/i,
  /\bKB record\b/,
  /\bJSON\b/,
  /रिकॉर्ड/,
  /डेटाबेस/,
  /नॉलेज ?बेस/
];

function containsForbiddenWording(text) {
  const value = String(text || "");
  return FORBIDDEN_PATTERNS.some((re) => re.test(value));
}

module.exports = {
  sanitizeFarmerText,
  sanitizeFarmerAnswer,
  containsForbiddenWording,
  FORBIDDEN_PATTERNS
};
